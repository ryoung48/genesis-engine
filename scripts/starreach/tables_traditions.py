from __future__ import annotations

from pathlib import Path
from typing import Any

import clausewitz as cw
import modifiers
import output
import renames
import report
import source
import triggers
import weights

CATEGORY_FILES = tuple(f"common/tradition_categories/00_{name}.txt" for name in (
    "adaptability", "aptitude", "archivism", "commerce", "diplomacy", "discovery", "domestication", "domination",
    "enmity", "expansion", "fortification", "harmony", "logistics", "politics", "prosperity", "statecraft",
    "subterfuge", "supremacy", "synchronicity", "versatility",
)) + tuple(f"common/tradition_categories/01_{name}.txt" for name in (
    "genetics", "psionics", "psionics_shroud", "cybernetics", "cybernetics_assimilator", "synthetics", "cloning", "mutation",
    "purity", "virtuality", "modularity", "nanotech",
))
TRADITION_DIRECTORY = "common/traditions"
PERK_FILES = ("common/ascension_perks/00_ascension_paths.txt", "common/ascension_perks/00_ascension_perks.txt")
PATH_PERKS = (
    "ap_engineered_evolution", "ap_mind_over_matter", "ap_the_flesh_is_weak", "ap_organo_machine_interfacing",
    "ap_organo_machine_interfacing_assimilator", "ap_synthetic_evolution", "ap_synthetic_age",
)
FLAG_PERKS = ("ap_nihilistic_acquisition", "ap_xeno_compatibility", "ap_arcology_project", "ap_machine_worlds", "ap_hive_worlds", "ap_world_shaper", "ap_galactic_wonders", "ap_cosmogenesis", "ap_become_the_crisis")  # M41 the two crisis perks (modifier refugee_attraction is unmapped; the path state is CRISIS_PATH)
DEFINES = ("TRADITION_COST_TRADITION", "TRADITION_COST_TRADITION_EXP", "EMPIRE_SIZE_TRADITION_COST_PENALTY", "ASCENSION_PERKS_SLOTS",
    "PLANET_ASCENSION_STARTING_POINT", "PLANET_ASCENSION_MIN", "PLANET_ASCENSION_COMPLETION_BONUS", "PLANET_ASCENSION_HARD_CAP", "PLANET_ASCENSION_SPRAWL_SCALE",
    "PLANET_ASCENSION_SUM_SCALE", "PLANET_ASCENSION_SPRAWL_MODIFIER", "PLANET_ASCENSION_MODIFIER_SCALE", "PLANETARY_ASCENSION_COST_REDUCTION_MIN", "PLANETARY_ASCENSION_ALLOWED_SPENDING")
STATIC_MODIFIER_FILE = "common/static_modifiers/00_static_modifiers.txt"
CAPITAL_BUILDING_FILE = "common/inline_scripts/buildings/on_all_capital_buildings.txt"
DOCUMENTED_CONSTANTS = {"traditionBaseCost": 100, "geneticTraitPoints": 2}
GENETIC_TRAIT_POINTS = 2

CONSTANT_TRIGGERS = {
    "has_grand_archive_dlc": True,  # M35
    "has_genetic_dlc": False,
    "has_paragon_dlc": True,
    "has_nomads_dlc": False,
    "has_first_contact_dlc": False,
    "has_astral_planes_dlc": False,
    "has_cosmic_storms_dlc": False,
    "is_entropy_drinkers_empire": False,
    "is_void_dweller_empire": False,
    "has_aquatic_trait": False,
    "is_individual_machine": False,
    "is_cyborg_empire": False,
    "is_synthetic_empire": False,
    "is_chosen_empire": False,
    "is_wilderness_empire": False,
    "has_country_flag": False,
    "has_ap_pending": False,
    "is_homicidal": False,
    "is_criminal_syndicate": False,
    "is_lithoid_devouring_swarm": False,
    "is_warmongers_empire": False,
    "federation": False,
    "has_event_chain": False,
    "is_primitive": False,
    "has_menace_perk": False,
}
CRISIS_PERK_CONSTANTS = {  # M41: the crisis perks' gates; 4.6.2 has no galactic emperor, ambitions or Willpower here, a Nemesis/Machine Age DLC is owned
    "has_ambition": False,
    "has_nemesis": True,
    "has_machine_age_dlc": True,
    "blocks_disruptive_gameplay": False,
    "any_playable_country": False,
}
CRISIS_PERKS = ("ap_cosmogenesis", "ap_become_the_crisis", "ap_galactic_hyperthermia")  # M43: the hyperthermia perk (ascension_perks/00_ascension_perks.txt:721)
CRISIS_HELD_ELSEWHERE = "crisis_perk_held_elsewhere"
PERK_HELD_ELSEWHERE = {"ap_galactic_hyperthermia": "hyperthermia_perk_held_elsewhere"}  # M43: the perk's own `count_playable_country` term (00_ascension_perks.txt:814-819); raised on every other empire by CRISIS_PATH when one holds the perk
ACTIVE_CRISIS_PERK: list[str] = []
ALWAYS_TRUE_BLOCKS = ("any_owned_pop_group", "any_situation")
ALWAYS_TRUE_KEYS = ()
ADOPTED_ASCENSIONS = {
    "has_purity_ascension": "tr_purity_adopt",
    "has_cloning_ascension": "tr_cloning_adopt",
    "has_mutation_ascension": "tr_mutation_adopt",
}
TRIGGER_ALIASES = {"is_mechanical_empire": "is_machine_empire"}


def is_block(value: Any) -> bool:
    return isinstance(value, list)


def entry(key: Any, value: Any, op: str = "=") -> cw.Entry:
    return cw.Entry(key, value, op)


def constant(value: bool) -> cw.Entry:
    return entry("always", "yes" if value else "no")


def xenophile(raw: Any) -> cw.Entry:
    present = entry("OR", [entry("has_ethic", "ethic_xenophile"), entry("has_ethic", "ethic_fanatic_xenophile")])
    return present if triggers.truthy(raw) else entry("NOT", [present])


def crisis_leaf(key: str, raw: Any) -> cw.Entry | None:
    if key == "is_player_crisis":
        present = entry("OR", [entry("has_ascension_perk", perk) for perk in CRISIS_PERKS])
        return present if triggers.truthy(raw) else entry("NOT", [present])
    if key == "count_playable_country":
        return entry("has_modelled_flag", PERK_HELD_ELSEWHERE.get(ACTIVE_CRISIS_PERK[-1], CRISIS_HELD_ELSEWHERE))
    if key == "is_infernal_empire":  # M43: scripted_triggers/00_scripted_triggers.txt:1873 (owner species has trait_infernal, the infernal species class)
        present = entry("is_species_class", "INF")
        return present if triggers.truthy(raw) else entry("NOT", [present])
    if key in CRISIS_PERK_CONSTANTS:
        return constant(triggers.truthy(raw) == CRISIS_PERK_CONSTANTS[key] if raw in ("yes", "no") else CRISIS_PERK_CONSTANTS[key])
    return None


def rewrite_leaf(key: str, raw: Any) -> cw.Entry | None:
    if ACTIVE_CRISIS_PERK:
        replaced = crisis_leaf(key, raw)
        if replaced is not None:
            return replaced
    if key == "has_menace_perk" and isinstance(raw, str) and raw.startswith("menp_hyperthermia_"):  # M43c: CRISIS_PATH raises menace_perk:<id> for every perk of an unlocked hyperthermia level
        return entry("has_modelled_flag", f"menace_perk:{raw}")
    if key == "has_country_flag" and raw == triggers.BUILT_MEGASTRUCTURE_FLAG:
        return entry("has_built_or_repaired_megastructure", "yes")
    if key == "has_country_flag" and raw in triggers.MODELLED_FLAGS:  # M29b
        return entry("has_modelled_flag", raw)
    if key == "has_country_flag" and raw in triggers.PERK_FLAGS:
        perks = [entry("has_ascension_perk", perk) for perk in triggers.PERK_FLAGS[raw]]
        return perks[0] if len(perks) == 1 else entry("OR", perks)
    if key in ADOPTED_ASCENSIONS and isinstance(raw, str):
        present = entry("has_tradition", ADOPTED_ASCENSIONS[key])
        return present if triggers.truthy(raw) else entry("NOT", [present])
    if key == "is_natural_design_empire" and isinstance(raw, str):
        present = entry("has_civic", "civic_natural_design")
        return present if triggers.truthy(raw) else entry("NOT", [present])
    if key in CONSTANT_TRIGGERS:
        return constant(triggers.truthy(raw) == CONSTANT_TRIGGERS[key] if raw in ("yes", "no") else CONSTANT_TRIGGERS[key])
    if key in ALWAYS_TRUE_KEYS or key in ALWAYS_TRUE_BLOCKS:
        return constant(True)
    if key == "is_xenophile":
        return xenophile(raw)
    if key == "has_trait" and raw == "trait_mechanical":
        return entry("is_machine_empire", "yes")
    if key in TRIGGER_ALIASES:
        return entry(TRIGGER_ALIASES[key], raw)
    return None


def chain(items: list[Any]) -> list[cw.Entry]:
    result: list[cw.Entry] = []
    earlier: list[Any] = []
    index = 0
    while index < len(items):
        key, raw = items[index]
        if key not in ("if", "else_if", "else"):
            result.append(entry(key, raw, cw.op_of(items[index])))
            index += 1
            continue
        fields = [item for item in raw if item[0] != "limit"]
        limit = next((item[1] for item in raw if item[0] == "limit"), [])
        body = entry("AND", normalize(fields))
        guard = normalize(limit)
        if key == "if":
            earlier = []
        previous = [entry("NOT", [entry("OR", earlier)])] if earlier else []
        condition = entry("AND", previous + guard)
        result.append(entry("OR", [entry("NOT", [condition]), body]))
        earlier = earlier + [entry("AND", guard)] if guard else earlier + [constant(True)]
        index += 1
    return result


def normalize(block: Any) -> Any:
    if not is_block(block):
        return block
    if not all(isinstance(item, tuple) for item in block):
        return block
    flat: list[Any] = []
    for item in block:
        key, raw = item
        if key == "custom_tooltip" and is_block(raw):
            inner = [child for child in raw if child[0] not in ("fail_text", "text")]
            flat.append(entry("AND", normalize(inner)))
            continue
        replaced = rewrite_leaf(key, raw) if isinstance(key, str) else None
        flat.append(replaced if replaced is not None else item)
    flat = chain(flat)
    return [entry(item[0], normalize(item[1]), cw.op_of(item)) for item in flat]


def condition(block: Any, row: str, field: str) -> dict[str, Any] | None:
    return weights.compile_row_condition(normalize(block), "traditions", row, field)


def weight_of(block: Any, row: str | None = None, table: str = "traditions") -> dict[str, Any]:
    if not is_block(block):
        return {"base": 0, "modifiers": []}
    compiled = [entry("base" if item[0] == "factor" else item[0], item[1], cw.op_of(item)) for item in normalize(block)]
    return weights.compile_weight(compiled, table, guarded_row=row)


def tradition_blocks() -> dict[str, Any]:
    blocks: dict[str, Any] = {}
    for path in sorted((source.INSTALL / TRADITION_DIRECTORY).glob("*.txt")):
        for key, block in source.parse(str(path.relative_to(source.INSTALL))):
            if isinstance(key, str) and key.startswith("tr_") and is_block(block):
                blocks[key] = block
    return blocks


def variant_rows(block: Any, row_id: str, table: str = "traditions") -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for item in block:
        key, raw = item
        if key == "tradition_swap" and is_block(raw):
            fields = source.named(raw)
            when = condition(fields.get("trigger", []), row_id, "swap")
            mods = modifiers.map_modifiers(fields.get("modifier", []), table, row_id)
            if when is not None and mods and not triggers.is_const(when, False):
                rows.append({"when": when, "mode": "add" if fields.get("inherit_effects") == "yes" else "replace", "modifiers": mods})
        elif key == "triggered_modifier" and is_block(raw):
            fields = source.named(raw)
            when = condition(fields.get("potential", []), row_id, "triggered_modifier")
            mods = modifiers.map_modifiers([item for item in raw if item[0] not in ("potential", "mult")], table, row_id)
            if when is not None and mods and not triggers.is_const(when, False):
                rows.append({"when": when, "mode": "add", "modifiers": mods})
    return rows


def tradition_row(key: str, tree: str, block: Any) -> dict[str, Any] | None:
    row_id = renames.generic(key)
    fields = source.named(block)
    possible = condition(fields.get("possible", []), row_id, "possible")
    if possible is None:
        return None
    return {
        "id": row_id,
        "tree": tree,
        "possible": possible,
        "modifiers": modifiers.map_modifiers(fields.get("modifier", []), "traditions", row_id),
        "variants": variant_rows(block, row_id),
    }


def bonus(blocks: dict[str, Any], name: str, row_id: str) -> tuple[Any, Any, Any]:
    block = blocks[name]
    fields = source.named(block)
    possible = condition(fields.get("possible", []), row_id, "adoption")
    return possible, modifiers.map_modifiers(fields.get("modifier", []), "traditions", row_id), variant_rows(block, row_id)


def tree_rows(path: str, blocks: dict[str, Any]) -> tuple[dict[str, Any] | None, list[dict[str, Any]]]:
    for key, block in source.parse(path):
        if not (isinstance(key, str) and key.startswith("tradition_") and is_block(block)):
            continue
        fields = source.named(block)
        tree_id = renames.generic(key)
        potential = condition(fields.get("potential", []), tree_id, "potential")
        adopt_possible, adopt_mods, adopt_variants = bonus(blocks, fields["adoption_bonus"], tree_id)
        _, finish_mods, finish_variants = bonus(blocks, fields["finish_bonus"], tree_id)
        if potential is None or adopt_possible is None:
            return None, []
        rows = [tradition_row(name, tree_id, blocks[name]) for name in fields["traditions"]]
        if any(row is None for row in rows):
            report.exclude_row("traditions", tree_id, "a tradition's possible has an unknown trigger")
            return None, []
        tree = {
            "id": tree_id,
            "adoptId": renames.generic(fields["adoption_bonus"]),
            "finishId": renames.generic(fields["finish_bonus"]),
            "potential": potential,
            "adoptPossible": adopt_possible,
            "weight": weight_of(fields.get("ai_weight"), tree_id),
            "adopt": adopt_mods,
            "finish": finish_mods,
            "adoptVariants": adopt_variants,
            "finishVariants": finish_variants,
            "traditions": [row["id"] for row in rows if row],
        }
        return tree, [row for row in rows if row]
    return None, []


def perk_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = renames.generic(key)
    mapped = modifiers.map_modifiers(fields.get("modifier", []), "ascension-perks", row_id)
    if key == "ap_engineered_evolution":
        mapped = mapped + [{"key": "trait-points", "value": GENETIC_TRAIT_POINTS}]
    variants = variant_rows(block, row_id, "ascension-perks")
    if not mapped and not variants and key not in PATH_PERKS + FLAG_PERKS:
        report.exclude_row("ascension-perks", row_id, "no mapped modifier")
        return None
    if key in CRISIS_PERKS:
        ACTIVE_CRISIS_PERK.append(key)
    try:
        potential = weights.compile_row_condition(normalize(fields.get("potential", [])), "ascension-perks", row_id, "potential")
        possible = weights.compile_row_condition(normalize(fields.get("possible", [])), "ascension-perks", row_id, "possible")
        if potential is None or possible is None:
            return None
        return {
            "id": row_id,
            "possible": triggers.conjunction([potential, possible]),
            "weight": weight_of(fields.get("ai_weight"), row_id),
            "modifiers": mapped,
            "variants": variants,
        }
    finally:
        ACTIVE_CRISIS_PERK.clear()


def ascension_constants() -> dict[str, Any]:
    static = source.named(source.named(source.parse(STATIC_MODIFIER_FILE))["planetary_ascension"])
    tiers = []
    for key, block in source.parse(CAPITAL_BUILDING_FILE):
        potential = source.named(block).get("potential") if key == "triggered_planet_modifier" else None
        tier = source.named(source.pairs(potential)).get("has_planetary_ascension_tier")
        if tier is not None:
            tiers.append(source.scalar(tier[1] if isinstance(tier, tuple) else tier))
    return {"ascensionMigrationPull": source.scalar(static["planet_resettlement_unemployed_destination_mult"]), "virtualityDistrictTiers": tiers}


def extract_traditions() -> dict[str, Any]:
    with triggers.variant_mode(normalize):
        return build_traditions()


def build_traditions() -> dict[str, Any]:
    blocks = tradition_blocks()
    trees: list[dict[str, Any]] = []
    traditions: list[dict[str, Any]] = []
    for path in CATEGORY_FILES:
        tree, rows = tree_rows(path, blocks)
        if tree is None:
            report.exclude_row("traditions", Path(path).stem, "unusable tree")
            continue
        trees.append(tree)
        traditions += rows
    perks = []
    for path in PERK_FILES:
        for key, block in source.parse(path):
            if isinstance(key, str) and key.startswith("ap_") and is_block(block):
                row = perk_row(key, block)
                if row is not None:
                    perks.append(row)
    constants = {output.camel(name): source.define(name) for name in DEFINES}
    constants.update(DOCUMENTED_CONSTANTS)
    constants.update(ascension_constants())
    return {
        "trees": output.sorted_rows(trees),
        "traditions": output.sorted_rows(traditions),
        "perks": output.sorted_rows(perks),
        "constants": [constants],
    }
