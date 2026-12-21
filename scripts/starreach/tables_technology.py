from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import modifiers
import output
import renames
import report
import inline
import source
import tables_ship_preferences
import tables_terraform
import triggers
import weights

TABLE = "technology"
TECH_DIR = "common/technology"
TIER_FILE = f"{TECH_DIR}/tier/00_tier.txt"
CORE_FILES = (
    "00_phys_tech", "00_soc_tech", "00_eng_tech",
    "00_phys_weapon_tech", "00_soc_weapon_tech", "00_eng_weapon_tech", "00_apocalypse_tech", "00_strategic_resources_tech",
)
REPEATABLE_FILES = ("00_phys_tech_repeatable", "00_soc_tech_repeatable", "00_eng_tech_repeatable")
AREAS = ("physics", "society", "engineering")
UNLOCK_KINDS = {
    "districts": "district",
    "zoneSlots": "zone-slot",
    "zones": "zone",
    "buildings": "building",
    "capitalTiers": "capital-tier",
    "blockers": "blocker",
    "hulls": "hull",
    "sections": "section",
    "weapons": "weapon",
    "utilities": "utility",
    "craft": "craft",
    "auras": "aura",
    "starbaseLevels": "starbase-level",
    "starbaseModules": "starbase-module",
    "platforms": "platform",
    "computers": "computer",
    "starbaseBuildings": "starbase-building",
    "armyTypes": "army",
    "moddingRules": "modding",
    "robotStages": "robot-stage",
    "megastructureStages": "megastructure",
    "terraformLinks": "terraform",
}
EXTRA_TECHS = {
    "00_biogenesis_tech": {  # M35: bio ship hull and growth techs (00_biogenesis_tech.txt); M36 adds the mandible techs (916, 973); the weaver buff lines are not modelled
        "tech_maulers", "tech_mauler_build_speed", "tech_mauler_growth_1", "tech_mauler_growth_2", "tech_weavers", "tech_weaver_build_speed",
        "tech_weaver_growth_1", "tech_weaver_growth_2", "tech_harbingers", "tech_harbinger_build_speed", "tech_harbinger_growth_1", "tech_harbinger_growth_2",
        "tech_stingers", "tech_stinger_build_speed", "tech_stinger_growth_1", "tech_stinger_growth_2",
        "tech_mandibles_2", "tech_mandibles_3",  # M36
        "tech_deep_space_citadel",  # M47
    },
    "00_grand_archive_tech": {  # M35: gravity snares and the vivarium (00_grand_archive_tech.txt); M39 adds archivism and mutations
        "tech_gravity_wells", "tech_gravity_snare_capacity_1", "tech_gravity_snare_capacity_2", "tech_gravity_snare_capacity_3", "tech_alien_cloning",
        "tech_galactic_archivism", "tech_controlled_mutations", "tech_controlled_mutations_2",  # M39
        "tech_unique_mutation_space_amoeba", "tech_unique_mutation_tiyanki", "tech_unique_mutation_voidworm", "tech_unique_mutation_crystalline_entity",  # M39
        "tech_unique_mutation_cutholoid",  # M39b: unlocks gastric_fountain (component_templates/01_mutation_unique_components.txt 616)
    },
    "00_synthetic_dawn_tech": {"tech_robomodding", "tech_robomodding_points_1", "tech_robomodding_points_2"},
    "00_megastructures": {
        "tech_mega_engineering", "tech_science_nexus", "tech_sentry_array", "tech_strategic_coordination", "tech_interstellar_assembly",
        "tech_mega_art", "tech_mega_shipyard", "tech_gateway_activation", "tech_gateway_construction", "tech_dyson_sphere",
        "tech_matter_decompressor", "tech_ring_world",
    },
    "00_machine_age_tech": {  # M41: the cosmogenesis path techs and the Synaptic Lathe techs (00_machine_age_tech.txt:92-617); the ship, thesis and dark matter techs are not modelled
        "tech_dyson_swarm", "tech_orbital_arc_furnace",
        "tech_cosmogenesis_crisis_1", "tech_cosmogenesis_crisis_2", "tech_cosmogenesis_crisis_3", "tech_cosmogenesis_crisis_4", "tech_cosmogenesis_crisis_5", "tech_cosmogenesis_world",
        "tech_lathe_resonator", "tech_lathe_overclocker", "tech_lathe_preserver", "tech_lathe_life_support", "tech_lathe_cogitator", "tech_lathe_validator",
    },
    "00_overlord_tech": {"tech_quantum_catapult", "tech_hyper_relays", "tech_orbital_ring_tier_1"},  # M33
    "00_ancient_relics_tech": {  # M29b: archaeostudies techs (00_ancient_relics_tech.txt)
        "tech_arcane_deciphering", "tech_archeology_lab_ancrel", "tech_archaeostudies", "tech_secrets_cybrex", "tech_secrets_league", "tech_secrets_irassian",
        "tech_secrets_vultaum", "tech_secrets_yuht", "tech_secrets_baol", "tech_secrets_zroni", "tech_archaeoshield", "tech_archaeoarmor", "tech_archaeo_detection_scrambler",
        "tech_archaeo_titan_beam", "tech_archaeo_pk_devolving_beam", "tech_archaeo_mass_drivers", "tech_archaeo_lasers", "tech_archaeo_point_defence", "tech_archaeo_missiles",
        "tech_archaeo_mass_accelerator", "tech_archaeo_strike_crafts", "tech_archaeo_rampart", "tech_archaeo_overcharger", "tech_archaeo_refinery",
    },
    "00_extreme_frontiers_tech": {  # M45: the six anomaly and site techs (00_extreme_frontiers_tech.txt); all weight 0, banked by the anomaly and project rewards
        "tech_pyroclastic_resonation", "tech_alloy_fossilization", "tech_orbital_maneuvers", "tech_cryovault", "tech_living_test_subjects", "tech_georadiation_terraforming",
    },
    "00_shroud_tech": {  # M46f: weight 0 or rare techs granted by shroud.1550/1560 and the aura events; M46g adds the weapon techs and the materiality engine
        "tech_psionic_aura", "tech_aura_intensification", "tech_psionic_suppression", "tech_aura_resonation", "tech_materiality_engine",
        "tech_psionic_bombers", "tech_psionic_lightning", "tech_psionic_disruptor", "tech_zro_launcher",
    },
    "00_first_contact_tech": {"tech_detection_array", "tech_dark_matter_detection", "tech_cloaking_1", "tech_cloaking_2", "tech_cloaking_3"},
    "00_nomads_dlc_tech": {  # M37: arkship and waystation techs (00_nomads_dlc_tech.txt); M47 adds the dyson gun tech
        "tech_arkship_construction", "tech_arkship_tier_2", "tech_arkship_tier_3", "tech_civilian_arkship", "tech_science_arkship", "tech_military_arkship",
        "tech_arkship_planetary_refinery", "tech_arkship_stellar_igniter", "tech_arkship_system_scanner", "tech_arkship_exodus_jump",
        "tech_nomads_mechanized_mining", "tech_waystation_1", "tech_waystation_2", "tech_waystation_3", "tech_planetary_engineering",
        "tech_dyson_gun",  # M47
    },
}
RESEARCH_OPTION_TECHS = {"tech_dyson_sphere", "tech_ring_world", "tech_matter_decompressor"}
RESEARCH_OPTION_PERK = "galactic-wonders"
NAMES_FILE = Path(__file__).resolve().parents[2] / "src" / "model" / "starreach" / "tables" / "text" / "tech-names.json"
NUMERALS = ["", "I", "II", "III", "IV", "V"]
REPEATABLE_NUMERAL = "∞"
DEFINES = (
    "NUM_TECH_ALTERNATIVES", "EMPIRE_SIZE_TECH_COST_PENALTY", "EMPIRE_SIZE_BASE", "TECH_WEIGHT_PREVIOUS_OPTION", "TECH_RESEARCH_NO_LEADER_PENALTY",
    "AI_TECHNOLOGY_RARE_WEIGHT_MULT", "AI_TECHNOLOGY_INFINITELY_REPEATABLE_WEIGHT_MULT",
)
SIZE_DEFINES = ("EMPIRE_SIZE_FROM_SYSTEMS", "EMPIRE_SIZE_FROM_COLONIES", "EMPIRE_SIZE_FROM_DISTRICTS", "EMPIRE_SIZE_FROM_POPS")


class AmbiguousPrerequisite(Exception):
    pass


def tech_id(key: str) -> str:
    return renames.generic(key)


def tier_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(TIER_FILE):
        fields = source.named(block)
        boost: dict[str, Any] = {"source": "none", "tier": 0, "mult": 0}
        modifier_block = source.named(fields.get("weight_modifier", []))
        trigger = source.named(modifier_block.get("complex_trigger_modifier", []))
        if trigger:
            if trigger["trigger"] == "num_researched_techs_of_tier":
                boost = {
                    "source": "tier",
                    "tier": source.scalar(source.named(trigger["parameters"])["tier"]),
                    "mult": source.scalar(trigger["mult"]),
                }
            elif trigger["trigger"] == "num_repeatable_techs":
                boost = {"source": "repeatables", "tier": 0, "mult": source.scalar(trigger["mult"])}
            else:
                raise SystemExit(f"unknown tier weight trigger {trigger['trigger']}")
        rows.append({
            "tier": int(key),
            "previouslyUnlocked": source.scalar(fields.get("previously_unlocked"), 0),
            "weightBase": source.scalar(modifier_block.get("base"), 1),
            "boost": boost,
        })
    return sorted(rows, key=lambda row: row["tier"])


def raw_techs(files: tuple[str, ...]) -> dict[str, tuple[str, Any]]:
    found: dict[str, tuple[str, Any]] = {}
    for name in files:
        for key, block in source.parse(f"{TECH_DIR}/{name}.txt"):
            if key.startswith("tech_") and isinstance(block, list):
                found[key] = (name, block)
    return found


def core_techs() -> dict[str, tuple[str, Any]]:
    found = raw_techs(CORE_FILES)
    for name, keys in EXTRA_TECHS.items():
        for key, block in source.parse(f"{TECH_DIR}/{name}.txt"):
            if key in keys and isinstance(block, list):
                found[key] = (name, block)
    return found


def resolve_prerequisites(block: Any, known: set[str], starts: set[str], row: str) -> list[str]:
    result: list[str] = []
    for item in block if isinstance(block, list) else []:
        if isinstance(item, str):
            result.append(item)
        elif isinstance(item, tuple) and item[0] == "OR":
            members = [member for member in item[1] if member in known]
            if any(member in starts for member in members):
                continue
            if not members:
                raise AmbiguousPrerequisite(row)
            result.append(members[0])
        elif isinstance(item, tuple) and item[0] is None:
            result.append(item[1])
        else:
            raise SystemExit(f"{row}: unsupported prerequisite {item!r}")
    return result


def merged_modifiers(block: Any, row: str) -> list[dict[str, Any]]:
    entries = [value for key, value in source.pairs(block) if key == "modifier" and isinstance(value, list)]
    return modifiers.map_modifiers([item for entry in entries for item in entry], TABLE, row)


def tech_weight(fields: dict[str, Any], block: Any, row: str) -> dict[str, Any]:
    base = source.scalar(fields.get("weight"), 0)
    modifier_blocks = [value for key, value in source.pairs(block) if key == "weight_modifier" and isinstance(value, list)]
    compiled: list[dict[str, Any]] = []
    for modifier_block in modifier_blocks:
        for key, value in source.pairs(modifier_block):
            if key == "factor" and isinstance(value, str):
                base *= source.scalar(value)
            elif key == "modifier" and isinstance(value, list):
                entry = weights.modifier_block(value, TABLE)
                if entry is not None:
                    compiled.append(entry)
            elif key == "inline_script":
                report.drop_weight_modifier(TABLE, "inline_script")
    return {"base": base, "modifiers": compiled}


POOR_HABITABILITY = 0.5  # technology/00_soc_tech.txt:2052, 2109, 2267; the same bound is POOR_HABITABILITY in research/poor-targets


def habitability_block_leaf(op: str) -> Any:
    def leaf(block: Any) -> dict[str, Any]:
        nested = source.named(block)
        planet = source.named(nested.get("any_system_planet", [])) if op == "poor-habitability-border" else nested
        found = source.named(planet.get("habitability", []))
        if found.get("who") != "root" or source.scalar(found.get("value")) != POOR_HABITABILITY:
            raise triggers.UnknownTrigger("habitability")
        return {"op": op, "value": True}

    return leaf


def border_leaf(block: Any) -> dict[str, Any]:
    nested = source.named(source.named(block).get("any_system_planet", []))
    if "habitability" in nested:
        return habitability_block_leaf("poor-habitability-border")(block)
    if source.scalar(nested.get("is_planet_class", "")) in ("pc_nuked", "pc_volcanic"):
        return triggers.FALSE
    raise triggers.UnknownTrigger("any_system_within_border")


PREFERENCE_SCRIPTS = {"ai/weapon_preference_weight", "ai/armor_preference_weight", "ai/shield_preference_weight", "ai/damage_reduction_preference_weight", "ai/hull_preference_weight"}
TECH_WEIGHT_SCALARS = {**tables_ship_preferences.SCALARS, "has_aquatic_trait": tables_terraform.aquatic_leaf}  # M50: technology/00_soc_tech.txt:2056 (x1000 for aquatic species)
TECH_WEIGHT_BLOCKS = {  # M50: x5 when a colonizable planet in borders (2046) or an owned planet (2104, 2262) has habitability under 0.5; nuked and volcanic border planets stay off
    "any_system_within_border": border_leaf,
    "any_owned_planet": habitability_block_leaf("poor-habitability-owned"),
}


def tech_ai_weight(block: Any, row: str) -> dict[str, Any]:
    with triggers.leaf_mode(TECH_WEIGHT_SCALARS, TECH_WEIGHT_BLOCKS):
        return tech_ai_weight_rows(block)


def tech_ai_weight_rows(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    ai_block = fields.get("ai_weight")
    if not isinstance(ai_block, list):
        return {"base": 1, "modifiers": []}
    base = 1.0
    compiled: list[dict[str, Any]] = []
    for key, value in source.pairs(ai_block):
        if key == "factor" and isinstance(value, str):
            base *= source.scalar(value)
        elif key == "modifier" and isinstance(value, list):
            entry = weights.modifier_block(value, TABLE)
            if entry is not None:
                compiled.append(entry)
        elif key == "inline_script":
            script, parameters = inline.inline_call(value)
            if script not in PREFERENCE_SCRIPTS:
                report.drop_weight_modifier(TABLE, "inline_script")
                continue
            for name, block_value in inline.expand(script, parameters):
                entry = weights.modifier_block(block_value, TABLE)
                if entry is not None:
                    compiled.append(entry)
    return {"base": base, "modifiers": compiled}


def condition_of(fields: dict[str, Any], row: str) -> dict[str, Any] | None:
    parts = [fields.get("potential", []), fields.get("starting_potential", [])]
    with triggers.government_dlcs(), triggers.tech_mode():  # M47: tech_dyson_gun's potential reads has_nomads_dlc, an in-scope DLC
        return weights.compile_row_condition([item for part in parts for item in part], TABLE, row, "potential")


def base_row(key: str, block: Any, known: set[str], starts: set[str]) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = tech_id(key)
    potential = condition_of(fields, row_id)
    if potential is None:
        return None
    granted = key in RESEARCH_OPTION_TECHS
    if granted:
        potential = {"op": "and", "args": [potential, {"op": "has-ascension-perk", "value": RESEARCH_OPTION_PERK}]}
    return {
        "id": row_id,
        "area": fields["area"],
        "tier": source.scalar(fields["tier"]),
        "category": fields["category"][0],
        "cost": source.scalar(fields.get("cost"), 0),
        "prerequisites": [tech_id(tech) for tech in resolve_prerequisites(fields.get("prerequisites", []), known, starts, row_id)],
        "weight": {"base": source.scalar(fields["weight"]), "modifiers": []} if granted else tech_weight(fields, block, row_id),
        "aiWeight": tech_ai_weight(block, row_id),
        "potential": potential,
        "startTech": fields.get("start_tech") == "yes",
        "rare": fields.get("is_rare") == "yes",
        "dangerous": fields.get("is_dangerous") == "yes",
        "modifiers": merged_modifiers(block, row_id),
    }


def unlock_index(tables: dict[str, dict[str, Any]]) -> dict[str, list[dict[str, str]]]:
    index: dict[str, list[dict[str, str]]] = {}
    for file_name, data in tables.items():
        if file_name == "technology.json":
            continue
        for section, kind in UNLOCK_KINDS.items():
            for row in data.get(section, []):
                for tech in row.get("prerequisites", []):
                    index.setdefault(tech, []).append({"kind": kind, "id": row["id"]})
    return index


DROP_REASONS = {
    "psionic-barrier": "granted only by the Dimensional Portal and astral rift events, which are not modelled",
    "leviathan-techgenesis": "unlocks synthetic-ascension robot traits for leviathan parts, which need leviathan kills and harvested remains that are not modelled",
    "alien-life-studies": "granted by an event and used only by the xeno-biology deposit building; neither is modelled",
    "amoeba-strike-craft-1": "weight 0 and granted only by anomaly, astral rift, first contact or paragon events (space fauna, crystal nest, extra-dimensional and rift techs), which are not modelled",
    "crystal-armor-1": "weight 0 and granted only by anomaly, astral rift, first contact or paragon events (space fauna, crystal nest, extra-dimensional and rift techs), which are not modelled",
    "crystal-armor-2": "weight 0 and granted only by anomaly, astral rift, first contact or paragon events (space fauna, crystal nest, extra-dimensional and rift techs), which are not modelled",
    "extradimensional-weapon-1": "weight 0 and granted only by anomaly, astral rift, first contact or paragon events (space fauna, crystal nest, extra-dimensional and rift techs), which are not modelled",
    "mining-drone-weapon-1": "weight 0 and granted only by anomaly, astral rift, first contact or paragon events (space fauna, crystal nest, extra-dimensional and rift techs), which are not modelled",
    "scourge-missile-1": "weight 0 and granted only by anomaly, astral rift, first contact or paragon events (space fauna, crystal nest, extra-dimensional and rift techs), which are not modelled",
    "space-cloud-weapon-1": "weight 0 and granted only by anomaly, astral rift, first contact or paragon events (space fauna, crystal nest, extra-dimensional and rift techs), which are not modelled",
    "space-whale-weapon-1": "weight 0 and granted only by anomaly, astral rift, first contact or paragon events (space fauna, crystal nest, extra-dimensional and rift techs), which are not modelled",
    "strike-craft-skrand": "weight 0 and granted only by anomaly, astral rift, first contact or paragon events (space fauna, crystal nest, extra-dimensional and rift techs), which are not modelled",
    "swarm-strike-craft-1": "weight 0 and granted only by anomaly, astral rift, first contact or paragon events (space fauna, crystal nest, extra-dimensional and rift techs), which are not modelled",
    "hive-cluster": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
    "hive-confluence": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
    "hive-node": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
    "wilderness-cluster": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
    "wilderness-confluence": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
    "wilderness-node": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
    "volcanic-forge": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
    "transcendent-faith": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
    "wormhole-stabilization": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
    "autocurating-vault": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
    "housing-agrarian-idyll": "needs a system that is not built (gestalt node buildings, wilderness empires, or wormhole bypasses)",
}

GATE_FIELDS = ("potential", "possible", "add", "remove", "unlock")


def predicate_techs(predicate: Any) -> set[str]:
    if not isinstance(predicate, dict):
        return set()
    found = {predicate["value"]} if predicate.get("op") == "has-technology" else set()
    for key in ("args",):
        for arg in predicate.get(key, []):
            found |= predicate_techs(arg)
    return found | predicate_techs(predicate.get("arg"))


def gating_techs(data: Any) -> set[str]:
    if isinstance(data, list):
        return {tech for item in data for tech in gating_techs(item)}
    if not isinstance(data, dict):
        return set()
    found: set[str] = set()
    for key, value in data.items():
        found |= predicate_techs(value) if key in GATE_FIELDS else set(value) if key == "awards" else gating_techs(value)
    return found


def surviving(candidates: dict[str, dict[str, Any]]) -> dict[str, dict[str, Any]]:
    while True:
        broken = {
            row_id for row_id, row in candidates.items()
            if any(tech not in candidates for tech in row["prerequisites"])
        }
        if not broken:
            return candidates
        candidates = {row_id: row for row_id, row in candidates.items() if row_id not in broken}


def cascade(candidates: dict[str, dict[str, Any]]) -> dict[str, dict[str, Any]]:
    kept = surviving(candidates)
    for row_id in sorted(set(candidates) - set(kept)):
        report.exclude_row(TABLE, row_id, "a prerequisite was dropped for an unknown trigger")
    return kept


def core_candidates() -> dict[str, dict[str, Any]]:
    core = core_techs()
    known = set(core)
    starts = {key for key, (_, block) in core.items() if source.named(block).get("start_tech") == "yes"}
    candidates = {}
    for key, (_, block) in core.items():
        row = safe_row(key, block, known, starts)
        if row is not None:
            candidates[row["id"]] = row
    return candidates


def candidate_ids() -> set[str]:
    return set(surviving(core_candidates()))


def ancestors(wanted: set[str], candidates: dict[str, dict[str, Any]]) -> set[str]:
    kept = set(wanted)
    queue = list(wanted)
    while queue:
        for tech in candidates[queue.pop()]["prerequisites"]:
            if tech not in kept:
                kept.add(tech)
                queue.append(tech)
    return kept


def phrase_table() -> dict[str, Any]:
    return json.loads(NAMES_FILE.read_text(encoding="utf-8"))


def titleize(text: str) -> str:
    return " ".join(part.capitalize() for part in text.replace(":", "-").split("-"))


MISSING_PHRASES: set[str] = set()


def raw_name(row: dict[str, Any], phrases: dict[str, Any], numeral: str) -> str:
    seed = sum(ord(char) for char in row["id"])
    if row["modifiers"]:
        key = row["modifiers"][0]["key"]
        options = phrases["modifiers"].get(key)
        if not options:
            MISSING_PHRASES.add(f"modifiers.{key}")
            return key
        stem = options[seed % len(options)]
    elif row["unlocks"]:
        unlock = row["unlocks"][0]
        if unlock["kind"] not in phrases["unlocks"]:
            MISSING_PHRASES.add(f"unlocks.{unlock['kind']}")
            return unlock["kind"]
        stem = f"{phrases['unlocks'][unlock['kind']]} {titleize(unlock['id'])}"
    else:
        if row["category"] not in phrases["categories"]:
            MISSING_PHRASES.add(f"categories.{row['category']}")
            return row["category"]
        stem = f"{phrases['categories'][row['category']]} {phrases['foundation']}"
    return f"{stem} {numeral}".strip()


def assign_names(rows: list[dict[str, Any]], numeral_of: Any) -> None:
    phrases = phrase_table()
    used: dict[str, int] = {}
    for row in sorted(rows, key=lambda candidate: candidate["id"]):
        name = raw_name(row, phrases, numeral_of(row))
        used[name] = used.get(name, 0) + 1
        row["name"] = name if used[name] == 1 else f"{name} Mk{used[name]}"


def safe_row(key: str, block: Any, known: set[str], starts: set[str]) -> dict[str, Any] | None:
    try:
        return base_row(key, block, known, starts)
    except AmbiguousPrerequisite:
        report.exclude_row(TABLE, tech_id(key), "OR prerequisite with several candidates in the tree")
        return None


def repeatable_row(key: str, block: Any, known: set[str], starts: set[str]) -> dict[str, Any] | None:
    fields = source.named(block)
    row = safe_row(key, block, known, starts)
    if row is None:
        return None
    row["costPerLevel"] = source.scalar(fields["cost_per_level"])
    row["levels"] = source.scalar(fields["levels"])  # M55 -1 is endless; a finite cap bounds the levels a fallen empire holds
    del row["startTech"]
    del row["rare"]
    del row["dangerous"]
    return row


def add_district_housing(candidates: dict[str, dict[str, Any]], tables: dict[str, dict[str, Any]]) -> None:
    for district in tables["economy.json"]["districts"]:
        for entry in district["techHousing"]:
            row = candidates.get(entry["tech"])
            if row is None:
                raise SystemExit(f"district housing tech {entry['tech']} is not a candidate")
            row["modifiers"].append({"key": f"district-housing:{district['id']}", "value": entry["housing"]})


def extract_technology(tables: dict[str, dict[str, Any]]) -> dict[str, Any]:
    repeatable = raw_techs(REPEATABLE_FILES)
    core = core_techs()
    known = set(core)
    starts = {key for key, (_, block) in core.items() if source.named(block).get("start_tech") == "yes"}
    candidates = core_candidates()
    add_district_housing(candidates, tables)
    candidates = cascade(candidates)
    unlocks = unlock_index(tables)
    for row_id, row in candidates.items():
        row["unlocks"] = unlocks.get(row_id, [])
    gated = {tech for name, data in tables.items() if name != "technology.json" for tech in gating_techs(data)}
    gated |= {row["tech"] for row in tables["economy.json"]["capitalProductivity"]}
    gated |= {tech for row in tables["bio-ships.json"]["critters"] for tech in (row["gravityTech"], row["cloningTech"])}  # M35: the vivarium and the domestication tradition gate on these
    gated |= {tech for row in tables["deposits.json"]["deposits"] for tech in row.get("prerequisites", [])}  # M27
    gated |= {constants["inhabitedTech"] for constants in tables["terraform.json"]["constants"]}  # M50: tech_ecological_adaptation gates terraforming a colonised planet
    gated |= {tech for key in ("arkshipLevels", "arkshipSpinal", "arkshipModules", "waystationModules") for row in tables["nomads.json"][key] for tech in row["prerequisites"]}  # M37b: the arkship tier, kind and spinal techs gate the nomad upgrades
    gated |= {row["confirmTech"] for row in tables["shroud.json"]["patrons"] if row["confirmTech"]}  # M46: patron_covenant_proposition_event grants tech_covenant_* when the covenant is confirmed
    gated |= {"georadiation-terraforming", "pyroclastic-resonation", "living-test-subjects"}  # M45: banked by anomaly and chain rewards (events/extreme_frontiers_events.txt) and read by decision_toxify_world
    gated |= {"psionic-shield", "precognition-interface", "psi-jump-drive-1"}  # M46g: the End of the Cycle accords give them (patron_types.txt 1031-1215)
    gated |= {"psionic-aura", "aura-intensification", "aura-resonation", "psionic-suppression"}  # M46f: read by the aura module (shroud/auras): spawning, growth and spread, emitters and the suppressor building
    wanted = {row_id for row_id, row in candidates.items() if row["modifiers"] or row["unlocks"] or row_id in gated}
    kept_ids = ancestors(wanted, candidates)
    missing = sorted(tech for tech in unlocks if tech not in kept_ids)
    if missing:
        raise SystemExit(f"rows require techs that are not in the tree: {missing}")
    rows = []
    for row_id, row in candidates.items():
        if row_id in kept_ids:
            row["foundation"] = row_id not in wanted
            rows.append(row)
        else:
            report.exclude_row(TABLE, row_id, DROP_REASONS.get(row_id, "no supported effect and no kept descendant"))
    kept_set = {row["id"] for row in rows}
    levels = []
    for key, (_, block) in repeatable.items():
        row = repeatable_row(key, block, known, starts)
        if row is None:
            continue
        if not row["modifiers"] or any(tech not in kept_set for tech in row["prerequisites"]):
            report.exclude_row(TABLE, row["id"], "no supported effect or a prerequisite is not in the tree")
            continue
        levels.append(row)
    assign_names(rows, lambda row: NUMERALS[row["tier"]])
    assign_names(levels, lambda row: REPEATABLE_NUMERAL)
    if MISSING_PHRASES:
        raise SystemExit(f"tech-names.json lacks: {sorted(MISSING_PHRASES)}")
    constants = {output.camel(name): source.define(name) for name in DEFINES + SIZE_DEFINES}
    return {
        "techs": output.sorted_rows(rows),
        "repeatables": output.sorted_rows(levels),
        "tiers": tier_rows(),
        "constants": [constants],
    }
