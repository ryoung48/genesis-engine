from __future__ import annotations

import re
from functools import lru_cache
from typing import Any

import modifiers
import output
import renames
import report
import source
import tables_buildings
import tables_infernals
import tables_traditions
import triggers
import weights

TRAIT_FILES = (
    "common/traits/02_species_traits_basic_characteristics.txt",
    "common/traits/04_species_traits.txt",
    "common/traits/05_species_traits_robotic.txt",
    "common/traits/09_ascension_traits.txt",
    "common/traits/10_species_traits_cyborg.txt",
    "common/traits/13_machine_age_traits.txt",  # M40: trait_pathogenic_genes (the other traits of the file are leader or event-only)
    "common/traits/09_tox_traits.txt",
    "common/traits/15_biogenesis_species_traits.txt",
    "common/traits/16_infernals_traits.txt",
    "common/traits/17_shroud_species_traits.txt",
    "common/traits/18_nomads_species_traits.txt",
    "common/traits/15_unplugged_traits.txt",  # M45: the founder traits and their lost-benefit steps
)
CLASS_FILES = ("common/species_classes/00_species_classes.txt", "common/species_classes/01_base_species_classes.txt")
UNIMPLEMENTED_PLANET_CLASSES = {"pc_ark": "ark worlds belong to nomadic empires (not built)"}
HABITABILITY_FILE = "common/traits/01_species_traits_habitability.txt"
ARCHETYPE_FILE = "common/species_archetypes/00_species_archetypes.txt"
HABITABILITY_DEFINES = (
    "HABITABILITY_IDEAL_PLANET", "HOMEWORLD_HABITABILITY", "HABITABILITY_FLOOR", "HABITABILITY_CEIL",
    "MIN_HABITABILITY", "AI_MIN_HABITABILITY_TO_COLONIZE",
)
PREFERENCE_VARIABLES = ("primary", "secondary", "tertiary", "machine_primary", "machine_secondary", "machine_tertiary")
PREFERENCE_ROWS = {
    f"trait_pc_{name}_preference": key
    for key, name in (
        ("pc_desert", "desert"), ("pc_arid", "arid"), ("pc_savannah", "savannah"),
        ("pc_tropical", "tropical"), ("pc_continental", "continental"), ("pc_ocean", "ocean"),
        ("pc_tundra", "tundra"), ("pc_arctic", "arctic"), ("pc_alpine", "alpine"),
    )
}
SPECIAL_PREFERENCES = {
    "trait_pc_volcanic_preference": "pc_volcanic",
    "trait_pc_nuked_preference": "pc_nuked",
    "trait_pc_gaia_preference": "pc_gaia",
    "trait_pc_hive_preference": "pc_hive",
    "trait_pc_machine_preference": "pc_machine",
    "trait_pc_city_preference": "pc_city",
    "trait_machine_pc_nuked_preference": "pc_nuked",
    "trait_machine_pc_gaia_preference": "pc_gaia",
    "trait_machine_pc_machine_preference": "pc_machine",
}
ORIGIN_PREFERENCES = {"trait_auto_pc_ringworld_habitable_preference": "pc_shattered_ring_habitable"}  # ORIGINS24: origin_shattered_ring habitability_preference (00_origins.txt 2031)
PSIONIC_TRAITS = ("trait_latent_psionic", "trait_psionic")
TRAIT_ID_OVERRIDES: dict[str, str] = {}


def trait_id(key: str) -> str:
    return TRAIT_ID_OVERRIDES.get(key) or renames.generic(key)


def archetypes_of(fields: dict[str, Any]) -> list[str]:
    return [renames.ARCHETYPES[a] for a in fields.get("allowed_archetypes", []) if a in renames.ARCHETYPES]


def trait_candidates() -> list[tuple[str, Any]]:
    candidates = []
    for path in TRAIT_FILES:
        for key, block in source.parse(path):
            if key.startswith("trait_") and isinstance(block, list):
                candidates.append((key, block))
    return candidates


def class_weight(key: str, fields: dict[str, Any]) -> float:
    if key == "ROBOT":
        return 0
    with triggers.government_dlcs():
        for field in ("playable", "randomized"):
            block = fields.get(field)
            if block == "no":
                return 0
            if isinstance(block, list):
                predicate, _ = triggers.compile_condition(block)
                if predicate is None or triggers.is_const(predicate, False):
                    return 0
    weight = fields.get("random_weight")
    return source.scalar(source.named(weight)["base"]) if weight is not None else 1


@lru_cache(maxsize=1)
def class_rows() -> list[dict[str, Any]]:
    rows = []
    class_traits = dict(trait_candidates())
    for path in CLASS_FILES:
        for key, block in source.parse(path):
            if key not in renames.SPECIES_CLASSES or not isinstance(block, list):
                continue
            fields = source.named(block)
            class_trait = class_traits.get(fields.get("trait"))
            archetype = renames.ARCHETYPES.get(fields.get("archetype", ""))
            if archetype is None:
                continue
            weight = class_weight(key, fields)
            if weight <= 0 and key != "ROBOT":
                report.exclude_row("species-classes", renames.SPECIES_CLASSES[key], "playable or randomized is false under the plan's DLC set")
                continue
            added = [renames.PLANET_CLASSES[name] for name in fields.get("added_planet_types", []) if name in renames.PLANET_CLASSES]
            trait_values = class_values(source.named(class_trait).get("modifier", [])) if class_trait is not None else {}
            rows.append({
                "id": renames.SPECIES_CLASSES[key],
                "archetype": archetype,
                "weight": weight,
                "removedClasses": [renames.PLANET_CLASSES[name] for name in fields.get("removed_planet_types", []) if name in renames.PLANET_CLASSES],
                "addedClasses": added,
                "addedHabitability": {name: value for name, value in trait_values.items() if name in added},
            })
    return rows


def kept_class_ids() -> set[str]:
    return {row["id"] for row in class_rows()}


def dlc_reason(fields: dict[str, Any]) -> str | None:
    dlc = fields.get("host_has_dlc")
    if dlc is None:
        return None
    with triggers.government_dlcs():
        return None if dlc in triggers.TRUE_DLCS else f"needs the {dlc} DLC (out of scope)"


def ideal_class_ids() -> set[str]:
    base = {renames.PLANET_CLASSES[key] for key in PREFERENCE_ROWS.values()}
    return base | {added for row in class_rows() for added in row["addedClasses"]}


def reach(fields: dict[str, Any]) -> tuple[dict[str, Any], str | None]:
    parts = []
    names = fields.get("species_class")
    if names is not None:
        kept = kept_class_ids()
        classes = [renames.SPECIES_CLASSES[name] for name in names if renames.SPECIES_CLASSES.get(name) in kept]
        if not classes:
            return triggers.FALSE, f"species class {' '.join(names)} is not a species class a random empire gets"
        parts.append(triggers.disjunction([{"op": "species-class", "value": name} for name in classes]))
    planets = fields.get("allowed_planet_classes")
    if planets is not None:
        mapped = [renames.planet_class(name) for name in planets if renames.planet_class(name) in ideal_class_ids()]
        if not mapped:
            return triggers.FALSE, f"home planet class {' '.join(planets)} is not a climate preference a species can have ({UNIMPLEMENTED_PLANET_CLASSES.get(planets[0], 'habitats and ark worlds are not species homes')})"
        parts.append(triggers.disjunction([{"op": "ideal-class", "value": name} for name in mapped]))
    return triggers.conjunction(parts), None


def forbidden(fields: dict[str, Any]) -> dict[str, Any]:
    parts = [{"op": "has-origin", "value": renames.generic(name)} for name in fields.get("forbidden_origins", [])]
    parts += [{"op": "has-civic", "value": renames.generic(name)} for name in fields.get("forbidden_civics", [])]
    parts += [{"op": "has-ethic", "value": ours} for name in fields.get("forbidden_ethics", []) if (ours := renames.ethic_id(name))]
    return triggers.disjunction(parts)


def trait_weight(fields: dict[str, Any], row_id: str) -> dict[str, Any]:
    block = fields.get("ai_weight")
    if block is None:
        return {"base": 1, "modifiers": []}
    block = [("weight", raw) if key == "factor" else (key, raw) for key, raw in block]
    return weights.compile_weight(block, "species-traits", default_base=1)


def gate(fields: dict[str, Any], keys: tuple[str, ...]) -> tuple[dict[str, Any] | None, str | None]:
    entries = [item for key in keys for item in fields.get(key, [])]
    if not entries:
        return triggers.TRUE, None
    with triggers.variant_mode(tables_traditions.normalize):
        return triggers.compile_condition(tables_traditions.normalize(entries))


UNPLUGGED_DECYBERIZED = "trait_unplugged_decyberized"  # M45: added to every unplugged species when both cybernetic variables reach 0 (unplugged_effects.txt:895-935)
UNPLUGGED_TRAIT_PREFIX = "trait_unplugged_cybernetic_"  # M45: origin_unplugged `traits` (00_origins.txt:2795-2798); the identity situation swaps the _3/_2/_1 steps (unplugged_effects.txt:637-940)
EVENT_TRAITS: dict[str, list[dict[str, Any]]] = {  # M40: given by an origin, never rolled or bought; `infertile = yes` (13_machine_age_traits.txt:25) stops natural growth, modelled as -100% growth (deviation)
    "trait_pathogenic_genes": [{"key": "pop-growth", "value": -1.0}],
}


LEADING_TRAITS = {"trait_malleable_genes"}
ORIGIN_TRAITS = {"trait_syncretic_proles"}  # granted by origin_syncretic_evolution (governments/civics/00_origins.txt:2877 has_secondary_species)
LEVIATHAN_TRAITS = {"trait_drake_scaled", "trait_voidling", "trait_tiyanki"}  # M36: granted by the Evolutionary Predators leviathan offer (bio.1005)  # M36: traits/15_biogenesis_species_traits.txt:829-1062; each triggered_species_modifier asks `from = { has_country_flag = <faction>_leading }`, a flag only events/biogenesis_origin_events.txt:1467-1530 (bio.1075) raises


def leading_modifiers(key: str, block: Any) -> list[dict[str, Any]]:
    rows = []
    if key not in LEADING_TRAITS:
        return rows
    for name, raw in block:
        if name != "triggered_species_modifier":
            continue
        block = source.named(raw)
        flag = re.search(r"(\w+)_leading", str(block["potential"])).group(1)
        mapped = modifiers.map_modifiers([(name, value) for name, value in source.pairs(raw) if name != "potential"], "species-traits", f"{trait_id(key)}/{flag}")
        rows.append({"faction": flag, "modifiers": mapped})
    return rows


def trait_row(key: str, block: Any) -> dict[str, Any] | None:
    if key in PSIONIC_TRAITS:
        block = tables_buildings.expanded(block)
    fields = source.named(block)
    row_id = trait_id(key)
    archetypes = archetypes_of(fields)
    if not archetypes:
        report.exclude_row("species-traits", row_id, "not allowed for biological, lithoid, machine or robot")
        return None
    reason = dlc_reason(fields)
    if reason:
        report.exclude_row("species-traits", row_id, reason)
        return None
    possible, why = reach(fields)
    if why:
        report.exclude_row("species-traits", row_id, why)
        return None
    initial = fields.get("initial") != "no"
    add, add_unknown = gate(fields, ("species_potential_add", "species_possible_add"))
    remove, remove_unknown = gate(fields, ("species_possible_remove",))
    event_granted = key in EVENT_TRAITS or key in ORIGIN_TRAITS or key in LEADING_TRAITS or key in LEVIATHAN_TRAITS or key.startswith(UNPLUGGED_TRAIT_PREFIX) or key == UNPLUGGED_DECYBERIZED  # M40, M45
    if not initial and not event_granted and (add is None or remove is None):
        report.exclude_row("species-traits", row_id, f"initial = no and its modification gate needs {add_unknown or remove_unknown}")
        return None
    if not initial and not event_granted and fields.get("advanced_trait") != "yes" and key not in PSIONIC_TRAITS:
        report.exclude_row("species-traits", row_id, "initial = no and neither an advanced genetic trait nor a psionic trait")
        return None
    cost = fields.get("cost", "0")
    if not isinstance(cost, str):
        cost = source.named(cost)["base"]
    if not initial and not event_granted and key not in PSIONIC_TRAITS and add is not None and triggers.is_const(add, False):
        report.exclude_row("species-traits", row_id, "initial = no and never selectable (event-granted)")
        return None
    for name, predicate, unknown in (("add", add, add_unknown), ("remove", remove, remove_unknown)):
        if predicate is None:
            report.exclude_row("species-trait-gates", row_id, f"{name} gate dropped for unknown trigger {unknown}")
    raw_mods = fields.get("modifier", [])
    if key == "trait_lithoid":
        # Both growth channels have the same penalty. Starreach models one channel.
        raw_mods = [(name, value) for name, value in source.pairs(raw_mods) if name != "bonus_pop_growth_mult"]
    mapped = EVENT_TRAITS[key] if key in EVENT_TRAITS else modifiers.map_modifiers(raw_mods, "species-traits", row_id)
    if key in {"trait_lithoid_scintillating", "trait_lithoid_gaseous_byproducts", "trait_lithoid_volatile_excretions"}:
        produces = source.named(source.named(fields["resources"])["produces"])
        for resource, amount in produces.items():
            if resource in renames.RESOURCES:
                mapped.append({"key": "pop-output:" + renames.RESOURCES[resource], "value": source.scalar(amount)})
    leading = leading_modifiers(key, block)
    if not mapped and not leading and key not in tables_infernals.TRAIT_KEYS:
        report.exclude_row("species-traits", row_id, "no mapped modifier")
        return None
    triggered = sorted({name for name in fields if name.startswith("triggered_") and not (key in LEADING_TRAITS and name == "triggered_species_modifier")})
    if triggered and key not in tables_infernals.TRAIT_KEYS:
        report.exclude_row("species-trait-triggered", row_id, f"kept for its static modifiers; {', '.join(triggered)} not modelled (conditional trait modifiers)")
    return {
        "id": row_id,
        "cost": source.scalar(cost),
        "category": fields.get("category", "normal"),
        "archetypes": archetypes,
        "opposites": [trait_id(opposite) for opposite in fields.get("opposites", [])],
        "initial": initial,
        "randomized": fields.get("randomized") != "no",
        "possible": possible,
        "origins": [renames.generic(name) for name in fields.get("allowed_origins", [])],
        "civics": [renames.generic(name) for name in fields.get("allowed_civics", [])],
        "forbidden": forbidden(fields),
        "weight": trait_weight(fields, row_id),
        "add": add or triggers.TRUE,
        "remove": remove or triggers.TRUE,
        "modifiers": mapped,
        "leading": leading,
        "tags": sorted(fields.get("tags", [])) if isinstance(fields.get("tags"), list) else [],
    }


def archetype_rows() -> list[dict[str, Any]]:
    rows = []
    blocks = source.named(source.parse(ARCHETYPE_FILE))
    for key, block in blocks.items():
        if key in renames.ARCHETYPES:
            fields = source.named(block)
            if "inherit_trait_points_from" in fields:
                fields = {**source.named(blocks[fields["inherit_trait_points_from"]]), **fields}
            rows.append({
                "id": renames.ARCHETYPES[key],
                "traitPoints": source.scalar(fields["species_trait_points"]),
                "maxTraits": source.scalar(fields["species_max_traits"]),
                "robotic": fields.get("robotic") == "yes",
            })
    return rows


def extract_species_traits() -> dict[str, Any]:
    with triggers.government_dlcs():
        rows = [row for key, block in trait_candidates() if (row := trait_row(key, block))]
    kept = {row["id"] for row in rows}
    for row in rows:
        row["opposites"] = sorted(opposite for opposite in row["opposites"] if opposite in kept)
    return {"traits": output.sorted_rows(rows), "archetypes": output.sorted_rows(archetype_rows()), "classes": output.sorted_rows(class_rows())}


def class_values(modifier_block: Any) -> dict[str, float]:
    values = {}
    for key, raw in source.pairs(modifier_block):
        if key.endswith("_habitability") and isinstance(raw, str):
            mapped = renames.planet_class("pc_" + key[len("pc_"): -len("_habitability")])
            if mapped:
                values[mapped] = source.scalar(raw)
    return values


def preference_rows(table: dict[str, str]) -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(HABITABILITY_FILE):
        if key in table:
            fields = source.named(block)
            ideal = renames.PLANET_CLASSES[table[key]]
            rows.append({
                "id": trait_id(key) if table is not PREFERENCE_ROWS else ideal,
                "idealClass": ideal,
                "archetypes": archetypes_of(fields),
                "values": class_values(fields.get("modifier", [])),
            })
    return rows


def origin_preferences() -> list[dict[str, Any]]:
    rows = preference_rows(ORIGIN_PREFERENCES)
    for row in rows:
        # the auto trait adds @auto_penalty (-0.2, 08_scripted_variables_biogenesis.txt 51) to every natural class and @auto_ideal_bonus to the ring; natural classes have no base to subtract from here, so they clamp to 0 and the ring class takes its class habitability bonus
        row["values"] = {}
    return rows


def extract_habitability() -> dict[str, Any]:
    constants = {output.camel(name): source.define(name) for name in HABITABILITY_DEFINES}
    for name in PREFERENCE_VARIABLES:
        constants[output.camel(name)] = source.file_variable(HABITABILITY_FILE, name)
    return {
        "preferences": output.sorted_rows(preference_rows(PREFERENCE_ROWS)),
        "classPreferences": preference_rows(SPECIAL_PREFERENCES),
        "originPreferences": origin_preferences(),  # ORIGINS24
        "constants": [constants],
    }
