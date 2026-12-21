from __future__ import annotations

from typing import Any

import inline
import modifiers
import renames
import report
import source
import tables_buildings
import tables_economy
import tables_ships
import tables_starbases as sb
from source import cw

TABLE = "rings"
SIZE_FILE = "common/ship_sizes/00_orbital_rings.txt"
LEVEL_FILE = "common/starbase_levels/02_orbital_ring_levels.txt"
MODULE_FILES = ("common/starbase_modules/00_orbital_ring_modules.txt", "common/starbase_modules/01_orbital_ring_weapon_modules.txt")
BUILDING_FILE = "common/starbase_buildings/00_orbital_ring_buildings.txt"
SECTION_FILE = "common/section_templates/orbital_ring.txt"
MEGASTRUCTURE_FILE = "common/megastructures/15_orbital_ring.txt"
TRIGGER_AI_FILE = "common/scripted_triggers/00_scripted_triggers_ai.txt"
CAPITAL_TRIGGER_FILE = "common/scripted_triggers/01_scripted_triggers_buildings.txt"
LEVELS = {
    "orbital_ring_tier_1": "ring-tier-1",
    "orbital_ring_tier_2": "ring-tier-2",
    "orbital_ring_tier_3": "ring-tier-3",
}
UPGRADE_TRIGGERS = {"ring-tier-2": "has_major_upgraded_capital", "ring-tier-3": "has_fully_upgraded_capital"}
GAME_TO_MODEL_CAPITAL_TIER = 1
MODULES = {
    "orbital_ring_habitation": "ring-habitation",
    "orbital_ring_shipyard": "ring-shipyard",
    "orbital_ring_anchorage": "ring-anchorage",
    "orbital_ring_laser_battery": "ring-laser-battery",
    "orbital_ring_mass_driver_battery": "ring-mass-driver-battery",
    "orbital_ring_swarmer_missile_battery": "ring-missile-battery",
    "orbital_ring_particle_launcher": "ring-particle-launcher",
    "orbital_ring_hangar_bay": "ring-hangar-bay",
}
BATTERY_LINES = {
    "ring-mass-driver-battery": ("mass-driver", "medium"),
    "ring-laser-battery": ("laser", "medium"),
    "ring-missile-battery": ("missile", "medium"),
    "ring-particle-launcher": ("energy-torpedo", "launcher"),
}
HANGAR_MODULES = ("ring-hangar-bay",)
EXCLUDED_MODULES = {
    "orbital_ring_beastport": "needs tech_alien_cloning or the beastmasters origin (M16 fauna and M36)",
    "orbital_ring_vivarium_tank": "needs tech_gravity_wells or the primal calling origin (M16 fauna and M36)",
    "orbital_ring_archaeo_laser_battery": "needs tech_archaeo_lasers (Ancient Relics archaeo engineering, M29)",
    "orbital_ring_archaeo_mass_driver_battery": "needs tech_archaeo_mass_drivers (Ancient Relics archaeo engineering, M29)",
    "orbital_ring_archaeo_hangar_bay": "needs tech_archaeo_strike_craft (Ancient Relics archaeo engineering, M29)",
    "orbital_ring_psionic_torpedo": "needs tech_zro_launcher (Shroud, M31 and later)",
    "orbital_ring_psionic_hangar_bay": "needs tech_psionic_bombers (Shroud, M31 and later)",
    "orbital_ring_scourge_missile_battery": "needs tech_scourge_missile_1, which is outside the technology tree",
    "orbital_ring_amoeba_hangar_bay": "needs tech_amoeba_strike_craft_1 (space fauna ships, M36)",
    "orbital_ring_swarm_hangar_bay": "needs tech_swarm_strike_craft_1 (space fauna ships, M36)",
}
BUILDINGS = {
    "ring_minerals_hub": "ring-minerals-hub",
    "ring_energy_hub": "ring-energy-hub",
    "ring_food_hub": "ring-food-hub",
    "ring_trade_hub": "ring-trade-hub",
    "ring_bureaucracy_hub": "ring-bureaucracy-hub",
    "ring_maintenance_hub": "ring-maintenance-hub",
    "ring_consumer_goods_hub": "ring-consumer-goods-hub",
    "ring_alloys_hub": "ring-alloys-hub",
    "ring_psi_corps": "ring-psi-corps",
    "ring_aura_emitter": "ring-aura-emitter",  # M46f
    "ring_orbital_shield_generator": "ring-orbital-shield-generator",
    "ring_galactic_stock_exchange": "ring-galactic-stock-exchange",
    "ring_embassy_complex": "ring-embassy-complex",
    "ring_noble_estates": "ring-noble-estates",
    "ring_slave_processing_facility": "ring-slave-processing-facility",
}
EXCLUDED_BUILDINGS = {
    "ring_synapse_hub": "needs tech_hive_cluster, which is outside the technology tree",
    "ring_feeder": "needs tech_critter_feeder, granted by the Fruitful Partnership origin (not built)",
    "ring_growth_chamber": "BioGenesis growth chamber (M35-M36)",
}
PLANET_SCOPES = ("planet", "planet?")
TYPES = {"sorbital_ring": "generic", "sorbital_habitation": "habitation"}
FREE_DISTRICTS_KEY = "num_free_districts"
DESIGNATION_TRIGGERS = (
    "has_mining_designation", "has_generator_designation", "has_farming_designation", "has_factory_designation", "has_industrial_designation",
    "has_foundry_designation", "has_trade_designation", "has_unity_designation",
)
AI_CONSTANT_FACTORS = ("capitalSystemFactor", "neighborCapitalFactor", "foreignNeighborFactor", "bigPopFactor")


def without_planet(entries: Any) -> Any:
    kept = []
    for item in entries if isinstance(entries, list) else []:
        if not isinstance(item, tuple):
            kept.append(item)
            continue
        key, value = item
        if key in PLANET_SCOPES:
            continue
        kept.append(cw.Entry(key, without_planet(value), cw.op_of(item)) if isinstance(value, list) else item)
    return kept


def planet_scope_values(entries: Any, name: str) -> list[str]:
    found: list[str] = []
    for key, value in (item for item in entries if isinstance(item, tuple)) if isinstance(entries, list) else []:
        if key in PLANET_SCOPES and isinstance(value, list):
            found += sb.collect_values(value, name)
        elif isinstance(value, list):
            found += planet_scope_values(value, name)
    return found


def ring_potential(fields: dict[str, Any], row: str) -> dict[str, Any] | None:
    return sb.owner_condition(without_planet(fields.get("potential", [])), row, "potential")


def capital_tiers() -> dict[str, dict[str, int]]:
    blocks = sb.keyed_blocks(CAPITAL_TRIGGER_FILE)
    found: dict[str, dict[str, int]] = {}
    for level, name in UPGRADE_TRIGGERS.items():
        branches = [(key, value) for key, value in blocks[name] if key in ("else_if", "else") and isinstance(value, list)]
        tiers: dict[str, int] = {}
        for key, value in branches:
            needed = sb.collect_values(value, "capital_tier")
            if key == "else":
                tiers["plain"] = int(needed[0])
            elif sb.collect_values(value, "is_hive_empire"):
                tiers["hive"] = int(needed[0])
        found[level] = {kind: tier - GAME_TO_MODEL_CAPITAL_TIER for kind, tier in tiers.items()}
    return found


def level_rows() -> list[dict[str, Any]]:
    sizes = sb.keyed_blocks(SIZE_FILE)
    levels = sb.keyed_blocks(LEVEL_FILE)
    tiers = capital_tiers()
    rows = []
    for rank, (key, level_id) in enumerate(LEVELS.items()):
        level = source.named(levels[f"starbase_level_{key}"])
        size = source.named(sizes[level["ship_size"]])
        modifier = source.named(size["modifier"])
        ship_modifier = source.named(size["ship_modifier"])
        resources = size["resources"]
        needs = tiers.get(level_id, {"plain": 0, "hive": 0})
        rows.append({
            "id": level_id,
            "rank": rank,
            "hp": source.scalar(size["max_hitpoints"]),
            "armor": source.scalar(ship_modifier["ship_armor_add"]),
            "cost": sb.amounts(sb.entries_named(resources, "cost")),
            "buildDays": source.scalar(size["base_buildtime"]),
            "upkeepEnergy": sb.block_resources(size, "upkeep").get("energy", 0),
            "moduleSlots": len(level.get("module_slots", [])),
            "buildingSlots": len(level.get("building_slots", [])),
            "aiWeight": source.scalar(source.named(level["ai_weight"])["weight"]),
            "platformCapacity": source.scalar(modifier["starbase_defense_platform_capacity_add"]),
            "prerequisites": [tables_ships.tech_id(tech) for tech in tables_ships.prerequisite_techs(size)],
            "minCapitalTier": needs["plain"],
            "minCapitalTierHive": needs.get("hive", needs["plain"]),
            "minAscensionTier": next((int(tier) for tier in sb.collect_values(level.get("upgrade_possible", []), "has_planetary_ascension_tier")), 0),
        })
    return rows


def section_slots(section: str, file: str = SECTION_FILE) -> int:  # M37 arkship sections live in nomads_dlc.txt
    for _, block in source.parse(file):
        if isinstance(block, list) and source.named(block).get("key") == section:
            return len(sb.entries_named(block, "component_slot"))
    raise SystemExit(f"no section template {section}")


def module_blocks() -> dict[str, list[Any]]:
    found: dict[str, list[Any]] = {}
    for relative in MODULE_FILES:
        found.update(sb.keyed_blocks(relative))
    return found


def module_rows(blocks: dict[str, list[Any]], jobs: dict[str, dict[str, Any]], names: dict[str, str], spec: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    spec = spec or {}
    ids = spec.get("modules", MODULES)
    batteries = spec.get("batteries", BATTERY_LINES)
    hangars = spec.get("hangars", HANGAR_MODULES)
    excluded = spec.get("excluded", EXCLUDED_MODULES)
    section_file = spec.get("sections", SECTION_FILE)
    table = spec.get("table", TABLE)
    rows = []
    for key, module_id in ids.items():
        fields = source.named(blocks[key])
        modifier = source.named(fields.get("country_modifier", []))
        station = source.named(fields.get("station_modifier", []))
        techs = sb.tech_of(fields, module_id)
        potential = ring_potential(fields, module_id)
        if techs is None or potential is None:
            continue
        line, size = batteries.get(module_id, ("", ""))
        slots = section_slots(fields["section"], section_file) if "section" in fields else 0
        rows.append({
            "id": module_id,
            "buildDays": source.scalar(fields["construction_days"]),
            "cost": sb.block_resources(fields, "cost"),
            "upkeep": sb.block_resources(fields, "upkeep"),
            "produces": sb.block_resources(fields, "produces"),
            "conditionalProduces": [],
            "navalCap": source.scalar(modifier.get("country_naval_cap_add"), 0),
            "hullMult": source.scalar(station.get("ship_hull_mult"), 0),
            "armorMult": source.scalar(station.get("ship_armor_mult"), 0),
            "shipyardCapacity": source.scalar(station.get("starbase_shipyard_capacity_add"), 0),
            "weaponLine": line,
            "weaponSize": size,
            "weaponCount": slots if line else 0,
            "hangars": slots if module_id in hangars else 0,
            "station": [],
            "systemModifiers": [],
            "conditionalSystemModifiers": [],
            "excludes": [],
            "initial": False,
            "potential": potential,
            "prerequisites": techs,
            "planetModifiers": planet_modifiers(blocks[key], module_id, jobs, names),
        })
    for key, reason in excluded.items():
        report.exclude_row(table, key.replace("_", "-"), reason)
    return rows


def planet_modifiers(block: Any, row: str, jobs: dict[str, dict[str, Any]], names: dict[str, str]) -> list[dict[str, Any]]:
    mapped = {entry["key"]: entry["value"] for entry in tables_buildings.building_modifiers(block, row, jobs, names)}
    pairs = dict(tables_buildings.planet_modifier_pairs(block))
    housing = source.scalar(pairs.get("planet_housing_add"), 0)
    if housing:
        mapped["housing"] = mapped.get("housing", 0) + housing
    return [{"key": key, "value": value} for key, value in mapped.items()]


def job_adds(block: Any, row: str, names: dict[str, str]) -> dict[str, float]:
    found: dict[str, float] = {}
    scale = source.scalar(source.named(block).get("mult"), 1) if isinstance(source.named(block).get("mult"), str) and source.named(block)["mult"].replace(".", "").isdigit() else 1
    for key, raw in source.pairs(block):
        match = inline.JOB_KEY.match(key) if isinstance(raw, str) else None
        if match is None:
            continue
        ours = names.get(match.group(1))
        if ours is None:
            report.unmapped_modifier(TABLE, row, key)
        else:
            found[ours] = found.get(ours, 0) + source.scalar(raw) * scale
    return found


def planet_jobs(block: Any, row: str, names: dict[str, str]) -> tuple[dict[str, float], list[dict[str, Any]]]:
    plain: dict[str, float] = {}
    conditional = []
    for key, value in tables_buildings.expanded(block):
        if key == "planet_modifier" and isinstance(value, list):
            for job, amount in job_adds(value, row, names).items():
                plain[job] = plain.get(job, 0) + amount
        elif key == "triggered_planet_modifier" and isinstance(value, list):
            jobs = job_adds(value, row, names)
            when = sb.silent_condition(without_planet(source.named(value).get("potential", [])))
            if jobs and when is None:
                report.drop_row(TABLE, row, "triggered_planet_modifier", "jobs")
            elif jobs:
                conditional.append({"when": when, "jobs": jobs})
    return plain, conditional


def country_entries(block: Any, row: str) -> list[dict[str, Any]]:
    plain = source.named(block).get("country_modifier", [])
    return modifiers.map_modifiers(plain, TABLE, row, sb.EXTRA_MODIFIERS)


def planet_blockers(fields: dict[str, Any]) -> list[str]:
    found = set()
    for name in ("has_building", "has_building_construction"):
        found.update(planet_scope_values(fields.get("possible", []), name))
    return sorted(renames.generic(name) for name in found)


def needs_capital(fields: dict[str, Any]) -> bool:
    return "yes" in planet_scope_values(fields.get("potential", []), "is_capital")


def building_rows(blocks: dict[str, list[Any]], jobs: dict[str, dict[str, Any]], names: dict[str, str], spec: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    spec = spec or {}
    ids = spec.get("buildings", BUILDINGS)
    excluded = spec.get("excluded_buildings", EXCLUDED_BUILDINGS)
    table = spec.get("table", TABLE)
    rows = []
    for key, building_id in ids.items():
        fields = source.named(blocks[key])
        station = source.named(fields.get("station_modifier", []))
        techs = sb.tech_of(fields, building_id)
        potential = ring_potential(fields, building_id)
        if techs is None or potential is None:
            continue
        plain_jobs, conditional_jobs = planet_jobs(blocks[key], building_id, names)
        rows.append({
            "id": building_id,
            "buildDays": source.scalar(fields["construction_days"]),
            "cost": sb.block_resources(fields, "cost"),
            "upkeep": sb.block_resources(fields, "upkeep"),
            "produces": sb.block_resources(fields, "produces"),
            "conditionalProduces": [],
            "starOutputs": [],
            "platformCapacity": source.scalar(station.get("starbase_defense_platform_capacity_add"), 0),
            "orbitUpkeepMult": 0,
            "startingExperience": 0,
            "shipyardCapacity": source.scalar(station.get("starbase_shipyard_capacity_add"), 0),
            "station": [],
            "countryModifiers": country_entries(blocks[key], building_id),
            "conditionalCountryModifiers": [],
            "systemModifiers": [],
            "conditionalSystemModifiers": [],
            "aura": {"side": "none", "modifiers": []},
            "requiresModules": [],
            "requiresLevel": "outpost",
            "requiresSites": [],
            "excludes": [],
            "empireLimit": int(source.scalar(fields.get("empire_limit"), 0)),
            "initial": False,
            "aiMinModules": {},
            "aiEmpireMax": 0,
            "boosts": [],
            "potential": potential,
            "prerequisites": techs,
            "planetModifiers": planet_modifiers(blocks[key], building_id, jobs, names),
            "planetJobs": plain_jobs,
            "conditionalPlanetJobs": conditional_jobs,
            "blockedByPlanetBuildings": planet_blockers(fields),
            "needsCapital": needs_capital(fields),
            "shieldMult": source.scalar(station.get("ship_shield_mult"), 0),
        })
    for key, reason in excluded.items():
        report.exclude_row(table, key.replace("_", "-"), reason)
    return rows


def designations_of(trigger: str, blocks: dict[str, list[Any]]) -> list[str]:
    keys = sb.collect_values(blocks[trigger], "has_designation")
    return sorted({renames.DESIGNATIONS[key] for key in keys if key in renames.DESIGNATIONS})


def match_rows(block: Any, designation_blocks: dict[str, list[Any]]) -> list[dict[str, Any]]:
    found = []
    for modifier in sb.entries_named(block, "modifier"):
        named = source.named(modifier)
        planet = named.get("planet")
        if "add" not in named or planet is None:
            continue
        designations: set[str] = set()
        for trigger in DESIGNATION_TRIGGERS:
            if sb.has_key(planet, {trigger}):
                designations.update(designations_of(trigger, designation_blocks))
        for key in sb.collect_values(planet, "has_designation"):
            if key in renames.DESIGNATIONS:
                designations.add(renames.DESIGNATIONS[key])
        buildings = sorted({renames.generic(name) for name in sb.collect_values(planet, "has_building")})
        found.append({"add": source.scalar(named["add"]), "designations": sorted(designations), "buildings": buildings})
    return found


def priority_rows(block: Any, names: dict[str, str], kept: set[str], designation_blocks: dict[str, list[Any]]) -> list[dict[str, Any]]:
    rows = []
    for key, value in source.pairs(block):
        if key not in names or names[key] not in kept:
            continue
        named = source.named(value)
        free_districts = [
            source.scalar(source.named(modifier).get("factor"), 1)
            for modifier in sb.entries_named(value, "modifier")
            if sb.has_key(modifier, {FREE_DISTRICTS_KEY})
        ]
        rows.append({
            "id": names[key],
            "base": source.scalar(named["base"]),
            "freeDistrictFactor": free_districts[0] if free_districts else 1,
            "matches": match_rows(value, designation_blocks),
        })
    return rows


def type_rows(kept_modules: set[str], kept_buildings: set[str]) -> list[dict[str, Any]]:
    blocks = sb.keyed_blocks(sb.TYPE_FILE)
    designation_blocks = sb.keyed_blocks(TRIGGER_AI_FILE)
    rows = []
    for key, type_id in TYPES.items():
        design = source.named(source.named(blocks[key])["ai_design"])
        ratio = source.scalar(source.named(design["ratio"])["base"]) if "ratio" in design else 0
        rows.append({
            "id": type_id,
            "min": source.scalar(source.named(design["min"])["base"]),
            "ratio": ratio,
            "modules": [row for row in priority_rows(design.get("modules", []), MODULES, kept_modules, designation_blocks) if row["base"] > 0 or row["matches"]],
            "buildings": priority_rows(design.get("buildings", []), BUILDINGS, kept_buildings, designation_blocks),
        })
    return rows


def free_district_limit() -> int:
    design = source.named(source.named(sb.keyed_blocks(sb.TYPE_FILE)["sorbital_ring"])["ai_design"])
    habitation = source.named(design["modules"])["orbital_ring_habitation"]
    return int(sb.collect_values(habitation, "value")[0])


def constants() -> dict[str, Any]:
    fields = source.named(source.parse(MEGASTRUCTURE_FILE)[0][1])
    placement = fields["placement_rules"]
    weight = fields["ai_weight"]
    modifier_blocks = sb.entries_named(weight, "modifier")
    floor = int(sb.collect_values(placement, "pop_amount")[0])
    big = int(sb.collect_values(modifier_blocks[3], "pop_amount")[0])
    factors = [source.scalar(source.named(block)["factor"]) for block in modifier_blocks]
    return {
        "aiMinPopAmount": floor,
        "aiBigPopAmount": big,
        "aiBaseWeight": source.scalar(source.named(weight)["factor"]),
        **dict(zip(AI_CONSTANT_FACTORS, factors)),
        "buildDays": source.scalar(fields["build_time"]),
        "aiFreeDistrictLimit": free_district_limit(),
    }


def extract_rings() -> dict[str, Any]:
    jobs = {job_id: tables_economy.job_row(job_id, category, key) for job_id, (category, key) in tables_economy.JOB_MANIFEST.items()}
    names = tables_economy.JOB_NAMES
    modules = module_rows(module_blocks(), jobs, names)
    buildings = building_rows(sb.keyed_blocks(BUILDING_FILE), jobs, names)
    return {
        "ringLevels": level_rows(),
        "ringModules": modules,
        "ringBuildings": buildings,
        "ringTypes": type_rows({row["id"] for row in modules}, {row["id"] for row in buildings}),
        "constants": [constants()],
    }
