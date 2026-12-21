from __future__ import annotations

import math
import re
from typing import Any

import modifiers
import output
import renames
import source

TABLE = "crisis-paths"
PATH_FILES = {"cosmogenesis_path": "common/crisis_paths/00_cosmogenesis_paths.txt", "nemesis_path": "common/crisis_paths/00_nemesis_paths.txt", "hyperthermia_path": "common/crisis_paths/00_infernals_paths.txt"}
LEVEL_FILE = "common/crisis_levels/00_crisis_levels.txt"
OBJECTIVE_FILE = "common/crisis_objectives/00_crisis_objectives.txt"
PERK_FILE = "common/menace_perks/00_menace_perks.txt"
EFFECT_FILE = "common/scripted_effects/02_machine_age_effects.txt"
BUILDING_FILE = "common/buildings/20_machine_age_buildings.txt"
PROJECT_FILE = "common/special_projects/00_projects_nemesis.txt"
CHIP_JOB_FILE = "common/pop_jobs/13_machine_age_jobs.txt"
PURGE_FILE = "common/species_rights/purge_types/00_purge_types.txt"
WORLD_FILE = "common/megastructures/16_cosmogenesis_world.txt"
NEEDLE_FILE = "common/megastructures/16_cosmogenesis_needle.txt"
SITUATION_FILE = "common/situations/08_machine_age_situations.txt"
PATH_PERKS = {"cosmogenesis_path": "cosmogenesis", "nemesis_path": "become-the-crisis", "hyperthermia_path": "galactic-hyperthermia"}  # M43: ascension_perks/00_ascension_perks.txt:721
PATH_IDS = {"cosmogenesis_path": "cosmogenesis", "nemesis_path": "nemesis", "hyperthermia_path": "hyperthermia"}
CURRENCIES = {"advanced_logic": "advanced-logic", "menace": "menace", "entropy_crystals": "entropy-crystals"}
LEVEL_PREFIX = {"cosmogenesis_path": "crisis_cosmogenesis_level_", "nemesis_path": "crisis_level_"}
LEVEL_GRANT_EFFECT = "add_cosmogenesis_level_{n}_perks"
CHIP_RESEARCH_KEYS = {
    "planet_neural_chips_physics_research_produces_add": "physics",
    "planet_neural_chips_society_research_produces_add": "society",
    "planet_neural_chips_engineering_research_produces_add": "engineering",
}
CHIP_LOGIC_KEY = "planet_neural_chips_advanced_logic_produces_add"
RESOURCE_KEYS = {"sr_dark_matter": "dark-flux", "alloys": "alloys", "rare_crystals": "lattice-crystals", "exotic_gases": "nebular-gas", "volatile_motes": "volatile-particulates", "advanced_logic": "advanced-logic", "energy": "energy", "minerals": "minerals"}
PROJECT_KEYS = {1: "CRISIS_SPECIAL_PROJECT_1", 2: "CRISIS_SPECIAL_PROJECT_2", 3: "CRISIS_SPECIAL_PROJECT_3", 4: "CRISIS_SPECIAL_PROJECT_4"}
GALCOM_SCIENCE = {  # events/machine_age_crisis_menace_objective_events.txt:84-155 (completions per active resolution)
    "resolution_galacticstudies_cooperative_research_channels": 1, "resolution_galacticstudies_astral_studies_network": 2,
    "resolution_galacticstudies_advanced_xenostudies": 3, "resolution_galacticstudies_ethical_guideline_refactoring": 4,
    "resolution_galacticstudies_extradimensional_experimentation": 5,
}
NEXUS_STAGES = ("research-nexus-3", "research-nexus-restored")  # events/machine_age_crisis_menace_objective_events.txt:209-232 (think_tank_3, think_tank_4, think_tank_restored)
THESIS_COST_BASE = "75000"  # technology/00_machine_age_tech.txt:374 (cost) and :375 (cost_per_level = @fallentechcost, scripted_variables/00_scripted_variables.txt:287)
THESIS_COST_PER_LEVEL = "70000"
THESES_NEEDED = 2  # crisis_levels/00_crisis_levels.txt:680-686 (check_variable applied_infinity_thesis, value >= 2; the comparison operator is lost by the parser)
THESIS_TECH = "tech_cosmogenesis_thesis"
LEVEL_GATE_FLAG = "cosmogenesis_aborted"
LATHE_TECHS = {"tech_lathe_resonator", "tech_lathe_overclocker", "tech_lathe_preserver", "tech_lathe_life_support", "tech_lathe_cogitator", "tech_lathe_validator"}
KEPT_GRANTS = {
    "tech_cosmogenesis_crisis_1", "tech_cosmogenesis_crisis_2", "tech_cosmogenesis_crisis_3", "tech_cosmogenesis_crisis_4", "tech_cosmogenesis_crisis_5",
    "tech_cosmogenesis_world",
}


def blocks(path: str) -> dict[str, Any]:
    return {key: block for key, block in source.parse(path) if isinstance(key, str) and isinstance(block, list)}


def find_all(entries: Any, key: str) -> list[Any]:
    found: list[Any] = []
    for item, value in source.pairs(entries):
        if item == key:
            found.append(value)
        if isinstance(value, list):
            found.extend(find_all(value, key))
    return found


def first_tech(allow: Any) -> str:
    techs = find_all(allow, "has_technology")
    return renames.generic(techs[0]) if techs else ""


def project_costs() -> dict[int, float]:
    projects = [value for key, value in source.parse(PROJECT_FILE) if key == "special_project"]
    costs: dict[str, float] = {}
    for project in projects:
        fields = source.named(project)
        costs[fields["key"].strip('"')] = source.scalar(fields["cost"])
    return {level: costs[key] for level, key in PROJECT_KEYS.items()}


def grants_of(level: int) -> list[str]:
    effect = blocks(EFFECT_FILE).get(LEVEL_GRANT_EFFECT.format(n=level), [])
    options = [value for value in find_all(effect, "add_research_option")]
    return [renames.generic(tech) for tech in options if tech in KEPT_GRANTS]


def level_rows(path_key: str, level_ids: list[str]) -> list[dict[str, Any]]:
    levels = blocks(LEVEL_FILE)
    costs = project_costs()
    rows = []
    for index, level_id in enumerate(level_ids, start=1):
        fields = source.named(levels[level_id])
        allow = fields.get("allow", [])
        cosmogenesis = path_key == "cosmogenesis_path"
        rows.append({
            "id": renames.generic(level_id),
            "path": PATH_IDS[path_key],
            "level": index,
            "requiredCurrency": source.scalar(fields["required_crisis_currency"]),
            "tech": first_tech(allow) if cosmogenesis else "",
            "theses": THESES_NEEDED if cosmogenesis and index == 5 else 0,
            "project": costs[index - 1] if path_key == "nemesis_path" and index > 1 else 0,
            "independent": "is_subject" in dict(source.pairs(allow)),
            "flags": [flag for flag in find_all(allow, "has_country_flag") if isinstance(flag, str) and flag.startswith("Hyperthermia_")],  # M43: crucible and project unlock flags (crisis_levels/00_crisis_levels.txt:877-985)
            "perks": [renames.generic(perk) for perk in fields.get("perks", [])],
            "awards": grants_of(index) if cosmogenesis else [],
        })
    return rows


def reward_row(key: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    reward = fields["reward"]
    spec = source.named(reward)
    subtract = 0.0
    add = 0.0
    for name, value in source.pairs(reward):
        if name != "complex_trigger_modifier":
            continue
        entry = source.named(value)
        if entry["trigger"] == "count_playable_country" and entry["mode"] == "subtract":
            subtract = source.scalar(entry["mult"])
        if entry["trigger"] == "count_galcom_member" and entry["mode"] == "add":
            add = source.scalar(entry["mult"])
    return {
        "id": renames.generic(key),
        "base": source.scalar(spec.get("base"), 0),
        "perPlayable": 0 - subtract,
        "perCommunityMember": add,
        "divideSystems": spec.get("divide") == "trigger:num_galaxy_systems",
        "roundTo": source.scalar(spec.get("round_to"), 1),
        "minimum": source.scalar(spec.get("min"), 0),
        "recurring": fields.get("recurring") == "yes",
        "mult": math.prod(source.scalar(raw) for name, raw in source.pairs(reward) if name == "mult" and re.match(r"^-?\d", str(raw))),  # M43c: every numeric mult multiplies (crisobj_own_red_stars 0.5, 00_crisis_objectives.txt:375-384); a variable multiplier is applied by the module that owns the variable
        "fromVariable": spec.get("add", "") if isinstance(spec.get("add"), str) and not re.match(r"^-?\d", spec.get("add", "")) else "",
    }


def perk_rows(perk_ids: set[str]) -> list[dict[str, Any]]:
    perks = blocks(PERK_FILE)
    rows = []
    for key in sorted(perk_ids):
        fields = source.named(perks[key])
        rows.append({"id": renames.generic(key), "modifiers": modifiers.map_modifiers(fields.get("modifier", []), TABLE, renames.generic(key))})
    return rows


def money(entries: Any) -> dict[str, float]:
    return {RESOURCE_KEYS[key]: source.scalar(value) for key, value in source.pairs(entries) if key in RESOURCE_KEYS and isinstance(value, str)}


def lathe_row(key: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    resources = source.named(fields.get("resources", []))
    chip_research = {"physics": 0.0, "society": 0.0, "engineering": 0.0}
    chip_logic = 0.0
    chip_mult = 0.0
    planet_entries: list[tuple[str, Any]] = []
    for name, value in source.pairs(block):
        if name == "planet_modifier":
            planet_entries.extend(source.pairs(value))
        if name != "triggered_planet_modifier":
            continue
        nested = source.named(value)
        inner = source.pairs(nested.get("modifier", value))
        for entry, amount in inner:
            if entry in CHIP_RESEARCH_KEYS:
                chip_research[CHIP_RESEARCH_KEYS[entry]] += source.scalar(amount)
            elif entry == CHIP_LOGIC_KEY:
                chip_logic += source.scalar(amount)
            elif entry == "planet_jobs_produces_mult" and nested.get("mult") == "value:num_chip_slave_raw":
                chip_mult += source.scalar(amount)
    mapped = modifiers.map_modifiers(planet_entries, TABLE, renames.generic(key))
    return {
        "id": renames.generic(key),
        "capitalTier": source.scalar(fields.get("capital_tier"), 0),
        "buildDays": source.scalar(fields.get("base_buildtime"), 0),
        "limit": source.scalar(fields.get("planet_limit"), 1),
        "awards": [renames.generic(fields["prerequisites"][0])] if isinstance(fields.get("prerequisites"), list) and fields["prerequisites"] else [],
        "cost": money(resources.get("cost", [])),
        "upkeep": money(resources.get("upkeep", [])),
        "housing": next((entry["value"] for entry in mapped if entry["key"] == "housing"), 0),
        "chipResearch": chip_research,
        "chipLogic": chip_logic,
        "chipMult": chip_mult,
    }


def lathe_rows() -> list[dict[str, Any]]:
    buildings = blocks(BUILDING_FILE)
    return [lathe_row(key, block) for key, block in buildings.items() if key.startswith("building_lathe_")]


def world_constants() -> dict[str, Any]:
    world = source.named(blocks(WORLD_FILE)["cosmogenesis_world_0"])
    needle = source.named(blocks(NEEDLE_FILE)["cosmogenesis_needle"])
    chip = source.named(source.named(source.named(blocks(CHIP_JOB_FILE)["neural_chip"])["resources"])["produces"])
    purge = source.named(blocks(PURGE_FILE)["purge_cosmogenesis"])
    return {
        "worldBuildDays": source.scalar(world["build_time"]),
        "needleBuildDays": source.scalar(needle["build_time"]),
        "chipLogic": source.scalar(chip["advanced_logic"]),
        "chipResearch": source.scalar(chip["physics_research"]),
        "chipUpkeepEnergy": source.scalar(source.named(source.named(source.named(blocks(CHIP_JOB_FILE)["neural_chip"])["resources"])["upkeep"])["energy"]),
        "chipDeclineRate": 0.2,  # species_rights/purge_types/00_purge_types.txt:441 (comment: 0.2 per pop used as neural chip)
        "chipEscape": source.scalar(purge["pop_escape_chance"]),
        "resettleDeclineRate": source.scalar(source.named(blocks(PURGE_FILE)["purge_cosmogenesis_lathe_resettle"])["pop_decline_rate"]),
    }


def costs_of(entries: list[Any], keys: tuple[str, ...]) -> list[dict[str, Any]]:
    found: dict[str, float] = {}
    for entry in entries:
        if "trigger" in source.named(entry) and "country_uses_bio_ships" in str(entry) and "yes" in str(source.named(entry)["trigger"]):
            continue
        for key, value in source.pairs(entry):
            if key in keys and isinstance(value, str) and "mult" not in source.named(entry):
                found.setdefault(RESOURCE_KEYS.get(key, key), source.scalar(value))
    return [{"resource": resource, "amount": amount} for resource, amount in found.items()]


def megastructure_costs() -> dict[str, Any]:
    world = blocks(WORLD_FILE)["cosmogenesis_world_0"]
    needle = blocks(NEEDLE_FILE)["cosmogenesis_needle"]
    world_cost = [value for key, value in source.pairs(source.named(world)["resources"]) if key == "cost"]
    needle_cost = [value for key, value in source.pairs(source.named(needle)["resources"]) if key == "cost"]
    return {
        "world": costs_of(world_cost, ("influence", "alloys")),
        "needle": costs_of(needle_cost, ("advanced_logic", "sr_dark_matter", "alloys")),
    }


def extract_crisis_paths() -> dict[str, Any]:
    paths = []
    levels: list[dict[str, Any]] = []
    objectives: list[dict[str, Any]] = []
    perk_ids: set[str] = set()
    objective_blocks = blocks(OBJECTIVE_FILE)
    for path_key, file in PATH_FILES.items():
        fields = source.named(blocks(file)[path_key])
        level_ids = [value for value in fields["levels"]]
        objective_ids = [value for value in fields["objectives"]]
        rows = level_rows(path_key, level_ids)
        levels.extend(rows)
        for level_id in level_ids:
            perk_ids.update(source.named(blocks(LEVEL_FILE)[level_id]).get("perks", []))
        objectives.extend(reward_row(key, objective_blocks[key]) for key in objective_ids)
        paths.append({
            "id": PATH_IDS[path_key],
            "perk": PATH_PERKS[path_key],
            "currency": CURRENCIES[fields["crisis_currency"].strip('"')],
            "levels": [row["id"] for row in rows],
            "objectives": [renames.generic(key) for key in objective_ids],
        })
    constants = {"minimumPerkDays": source.define("MENACE_PERK_MINIMUM_ACTIVATION_TIME"), "thesisCost": float(THESIS_COST_BASE), "thesisCostPerLevel": float(THESIS_COST_PER_LEVEL), **world_constants()}
    return {
        "paths": paths,
        "levels": levels,
        "objectives": output.sorted_rows(objectives),
        "perks": perk_rows(perk_ids),
        "lathe": output.sorted_rows(lathe_rows()),
        "costs": [megastructure_costs()],
        "resolutions": [{"id": renames.generic(key.replace("resolution_", "", 1)), "count": count} for key, count in sorted(GALCOM_SCIENCE.items())],
        "nexusStages": [{"id": stage} for stage in NEXUS_STAGES],
        "constants": [constants],
    }
