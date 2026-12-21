from __future__ import annotations

from contextlib import contextmanager
from typing import Any, Callable, Iterator

import inline
import modifiers
import output
import renames
import report
import source
import tables_leaders_blocks as blocks
import triggers
import weights

TABLE = "leader-traits"
CLASS_IDS = ("commander", "official", "scientist")
KEPT_TYPES = ("basic", "veteran", "negative", "subclass", "destiny")
OUT_OF_SCOPE_FILES = {
    "12_astral_planes_traits.txt": "Astral Planes is out of scope",
    "13_cosmic_storms_traits.txt": "Cosmic Storms is out of scope",
    "19_forceofwill_leader_traits.txt": "Willpower is out of scope",
}
LEADER_FILE_CLASSES = {"envoy": "M50 diplomacy (envoys have no leader class yet)", "delegate": "M50 diplomacy (delegates have no leader class yet)", "ambassador": "M50 diplomacy"}
SCOPE = {"owner": False, "species": False, "leaders": False}
DEFAULT_BASE = 100
ASSIGNMENTS = {"fleet": "fleet", "planet": "sector", "solar_system": "any"}
TRUE_DLC_TRIGGERS = (
    "has_paragon_dlc", "has_overlord_dlc", "has_shroud_dlc", "has_grand_archive_dlc", "has_first_contact_dlc",
    "has_biogenesis_dlc", "has_machine_age_dlc", "has_nomads_dlc", "has_infernals_dlc", "has_megacorp_dlc",
    "has_utopia_dlc", "has_federations_dlc", "has_distant_stars_dlc", "has_apocalypse_dlc", "has_necroids_dlc",
    "has_leviathans_dlc", "has_ancient_relics_dlc", "has_synthetic_dawn_dlc", "has_toxoids_dlc", "has_aquatics_dlc",
    "has_plantoids_dlc", "has_lithoids_dlc", "has_humanoids_dlc", "has_nemesis_dlc", "has_extreme_frontiers_dlc",
)
FALSE_DLC_TRIGGERS = ("has_forceofwill_dlc", "has_force_of_will_dlc", "has_astral_planes_dlc", "has_cosmic_storms_dlc")


def trait_id(raw: Any) -> str:
    return renames.generic(str(raw).strip(chr(34)))


def leader_trait_leaf(raw: Any, entry_op: str) -> triggers.Predicate:
    if SCOPE["species"]:
        return {"op": "has-trait", "value": trait_id(raw)}
    return {"op": "empire-leader-trait" if SCOPE["leaders"] else "leader-trait", "value": trait_id(raw)}


def exists_leaf(raw: Any, entry_op: str) -> triggers.Predicate:
    if raw in ASSIGNMENTS:
        return {"op": "leader-assigned", "value": ASSIGNMENTS[raw]}
    return triggers.TRUE


def class_leaf(raw: Any, entry_op: str) -> triggers.Predicate:
    return {"op": "leader-class", "value": str(raw)}


def ethic_leaf(raw: Any, entry_op: str) -> triggers.Predicate:
    mapped = renames.ethic_id(str(raw))
    if mapped is None:
        return triggers.FALSE
    return {"op": "has-ethic" if SCOPE["owner"] else "leader-ethic", "value": mapped}


def level_leaf(raw: Any, entry_op: str) -> triggers.Predicate:
    return triggers.comparison("leader-level", entry_op, raw)


def flag_leaf(op: str) -> Callable[[Any, str], triggers.Predicate]:
    return lambda raw, entry_op: triggers.boolean_leaf(op, raw)


def absent_leaf(raw: Any, entry_op: str) -> triggers.Predicate:
    return triggers.literal(not triggers.truthy(raw))


def present_leaf(raw: Any, entry_op: str) -> triggers.Predicate:
    return triggers.literal(triggers.truthy(raw))


def scoped(owner: bool, species: bool) -> Callable[[Any], triggers.Predicate]:
    def build(block: Any) -> triggers.Predicate:
        saved = dict(SCOPE)
        SCOPE.update(owner=owner or saved["owner"], species=species)
        try:
            return triggers.compile_block(block)
        finally:
            SCOPE.update(saved)

    return build


def leader_scalars() -> dict[str, Callable[[Any, str], triggers.Predicate]]:
    scalars: dict[str, Callable[[Any, str], triggers.Predicate]] = {
        "has_trait": leader_trait_leaf,
        "has_ethic": ethic_leaf,
        "has_base_skill": level_leaf,
        "has_total_skill": level_leaf,
        "is_ruler": flag_leaf("leader-ruler"),
        "is_councilor": flag_leaf("leader-councilor"),
        "is_heir": flag_leaf("leader-heir"),
        "has_leader_flag": absent_leaf,
        "is_pool_leader": flag_leaf("leader-pool"),
        "is_immortal": absent_leaf,
        "is_scope_type": present_leaf,
        "is_crisis_faction": absent_leaf,
        "is_wilderness_empire": absent_leaf,
        "is_nomadic": absent_leaf,
        "exists": exists_leaf,
        "leader_class": class_leaf,
        "has_menace_perk": absent_leaf,
        "has_country_flag": absent_leaf,
        "has_global_flag": absent_leaf,
        "is_ship_class": lambda raw, entry_op: triggers.literal(raw != "shipclass_transport"),
        "is_councilor_type": absent_leaf,
        "is_robotic_species": lambda raw, entry_op: triggers.archetype_leaf("robot", raw),
    }
    scalars.update({name: present_leaf for name in TRUE_DLC_TRIGGERS})
    scalars.update({name: absent_leaf for name in FALSE_DLC_TRIGGERS})
    return scalars


def assigned(kind: str) -> Callable[[Any], triggers.Predicate]:
    def build(block: Any) -> triggers.Predicate:
        return triggers.conjunction([{"op": "leader-assigned", "value": kind}, triggers.compile_block(block)])

    return build


def any_leader(block: Any) -> triggers.Predicate:
    saved = dict(SCOPE)
    SCOPE.update(leaders=True)
    try:
        return triggers.compile_block(block)
    finally:
        SCOPE.update(saved)


def leader_blocks() -> dict[str, Callable[[Any], triggers.Predicate]]:
    owner = scoped(True, False)
    return {
        "fleet": assigned("fleet"),
        "planet": assigned("sector"),
        "any_owned_leader": any_leader,
        "any_owned_army": lambda block: triggers.FALSE,
        "owner.advocate?": lambda block: triggers.FALSE,
        "creator": lambda block: triggers.FALSE,
        "has_envoy_task": lambda block: triggers.FALSE,
        "any_owned_planet": lambda block: triggers.FALSE,
        "any_system_within_border": lambda block: triggers.FALSE,
        "any_owned_nonprimary_starbase": lambda block: triggers.FALSE,
        "owner": owner,
        "owner?": owner,
        "from": owner,
        "from?": owner,
        "FROM": owner,
        "FROM?": owner,
        "species": scoped(False, True),
    }


@contextmanager
def leader_mode() -> Iterator[None]:
    moved = {"owner", "owner?"} & triggers.SPECIES_SCOPES
    triggers.SPECIES_SCOPES.difference_update(moved)
    triggers.BUILDING_MODE["chains"] = True
    try:
        with triggers.government_dlcs(), triggers.leaf_mode(leader_scalars(), leader_blocks()):
            yield
    finally:
        triggers.BUILDING_MODE["chains"] = False
        triggers.SPECIES_SCOPES.update(moved)


def flatten(block: Any) -> list[Any]:
    entries: list[Any] = []
    for item in source.pairs(block):
        if item[0] == "inline_script":
            call = inline.inline_call(item[1])
            if call:
                entries.extend(flatten(inline.expand(call[0], call[1])))
        else:
            entries.append(item)
    return entries


def compile_leader_weight(block: Any, row_id: str) -> dict[str, Any]:
    if isinstance(block, str):
        return {"base": source.scalar(block), "modifiers": []}
    return weights.compile_weight(flatten(block), TABLE, default_base=DEFAULT_BASE)


def compile_potential(fields: dict[str, Any], row_id: str) -> triggers.Predicate | None:
    if "leader_potential_add" not in fields:
        return triggers.TRUE
    predicate, unknown = triggers.compile_condition(flatten(fields["leader_potential_add"]))
    if predicate is None:
        report.exclude_row(TABLE, row_id, f"unknown trigger {unknown} in leader_potential_add")
    return predicate


def tokens(raw: Any) -> list[str]:
    items = raw if isinstance(raw, list) else [] if raw is None else [raw]
    return [item if isinstance(item, str) else item[1] if item[0] is None else item[0] for item in items]


def prerequisite_predicate(raw: Any) -> triggers.Predicate:
    parts = []
    for item in raw:
        if isinstance(item, str):
            parts.append(triggers.tech_gate(item))
        elif item[0] is None:
            parts.append(triggers.tech_gate(item[1]))
        elif item[0] == "OR":
            parts.append(triggers.disjunction([prerequisite_predicate([entry]) for entry in item[1]]))
        elif item[0] == "AND":
            parts.append(prerequisite_predicate(item[1]))
    return triggers.conjunction(parts)


def listed(fields: dict[str, Any], key: str) -> list[str]:
    return [trait_id(item) for item in tokens(fields.get(key))]


def trait_classes(fields: dict[str, Any]) -> list[str]:
    names = tokens(fields.get("leader_class"))
    if "all" in names:
        return list(CLASS_IDS)
    return [name for name in CLASS_IDS if name in names]


def skip_reason(file_name: str, fields: dict[str, Any], kind: str, classes: list[str]) -> str | None:
    if file_name in OUT_OF_SCOPE_FILES:
        return OUT_OF_SCOPE_FILES[file_name]
    if kind not in KEPT_TYPES:
        return f"type {kind}"
    if not classes:
        names = tokens(fields.get("leader_class"))
        return next((reason for name, reason in LEADER_FILE_CLASSES.items() if name in names), "no commander, official or scientist class")
    return None


def tier_rank(row_id: str, rows: dict[str, dict[str, Any]]) -> int:
    parents = rows[row_id]["replaces"]
    return 1 + max((tier_rank(parent, rows) for parent in parents if parent in rows), default=0)


EVENT_GRANTED = {"leader_trait_unplugged_cybernetic_positives_1", "leader_trait_unplugged_cybernetic_positives_2", "leader_trait_unplugged_cybernetic_positives_3", "leader_trait_shroud_warped", "leader_trait_shroud_age"}  # M46d: shroud.3063 and shroud.3250 grant them (shroud_events.txt 6373-6390, 7995-8015); M45b: given by leader_events_2.txt:261-296 and unplugged.199, never rolled (randomized = no)
NEVER_ROLLED = {"base": 0, "modifiers": []}


def trait_row(file_name: str, key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = renames.generic(key)
    kind = fields.get("leader_trait_type", "basic")
    classes = trait_classes(fields)
    reason = skip_reason(file_name, fields, kind, classes)
    if reason is not None:
        report.exclude_row(TABLE, row_id, reason)
        return None
    replaces = listed(fields, "replace_traits")
    granted = key in EVENT_GRANTED
    if kind != "subclass" and not replaces and "selectable_weight" not in fields and not granted:
        report.exclude_row(TABLE, row_id, "no selectable_weight (granted by an event, origin or civic)")
        return None
    if fields.get("randomized") == "no" and not replaces and not granted:
        report.exclude_row(TABLE, row_id, "randomized = no (granted by an event, origin or civic)")
        return None
    with leader_mode():
        potential = compile_potential(fields, row_id)
        if potential is None:
            return None
        potential = triggers.conjunction([potential, prerequisite_predicate(fields.get("prerequisites", []))])
        weight = compile_leader_weight(fields["selectable_weight"], row_id) if "selectable_weight" in fields else (NEVER_ROLLED if granted else None)
        if kind == "subclass":
            weight = weights.compile_weight(flatten(fields.get("ai_weight", [])), TABLE, default_base=1)
        effects = blocks.trait_effects(block, classes, row_id)
    if potential is not None and triggers.is_const(potential, False):
        report.exclude_row(TABLE, row_id, "leader_potential_add is never true here (a blocked DLC or an absent system)")
        return None
    if kind != "subclass" and not (effects["self"]["fixed"] or effects["self"]["triggered"] or effects["council"]["fixed"] or effects["council"]["triggered"] or effects["effects"]):
        report.exclude_row(TABLE, row_id, "no mapped modifier")
        return None
    return {
        "id": row_id,
        "tier": kind,
        "weight": weight,
        "classes": classes,
        "ethicDestiny": fields.get("ethic_destiny_trait") == "yes",  # M42
        "potential": potential,
        "opposites": listed(fields, "opposites"),
        "replaces": replaces,
        **effects,
    }


def inherit_weights(rows: dict[str, dict[str, Any]]) -> None:
    for row in list(rows.values()):
        if row["weight"] is not None:
            continue
        root = row
        while root["weight"] is None and root["replaces"] and root["replaces"][0] in rows:
            root = rows[root["replaces"][0]]
        if root["weight"] is None:
            report.exclude_row(TABLE, row["id"], "upgrade of a trait that is not kept")
            del rows[row["id"]]
        else:
            row["weight"] = root["weight"]


def prune_missing_parents(rows: dict[str, dict[str, Any]]) -> None:
    changed = True
    while changed:
        changed = False
        for row in list(rows.values()):
            missing = [parent for parent in row["replaces"] if parent not in rows]
            if missing:
                report.exclude_row(TABLE, row["id"], "upgrade of a trait that is not kept")
                del rows[row["id"]]
                changed = True


def extract() -> dict[str, Any]:
    rows: dict[str, dict[str, Any]] = {}
    for path in sorted((source.COMMON / "traits").glob("*.txt")):
        if "species_traits" in path.name or path.name.startswith("000_"):
            continue
        for key, block in source.parse(str(path.relative_to(source.INSTALL))):
            if isinstance(key, str) and isinstance(block, list) and "leader_class" in source.named(block) and key.startswith(("leader_trait_", "trait_ruler_", "subclass_")):
                row = trait_row(path.name, key, block)
                if row is not None:
                    rows.setdefault(row["id"], row)
    prune_missing_parents(rows)
    inherit_weights(rows)
    for row in rows.values():
        row["rank"] = tier_rank(row["id"], rows)
        row["opposites"] = sorted(opposite for opposite in row["opposites"] if opposite in rows)
    return {"traits": output.sorted_rows(list(rows.values()))}
