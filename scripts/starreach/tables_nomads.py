from __future__ import annotations

import re
from typing import Any

import report
import source
import tables_economy
import tables_nomad_ai
import renames
import tables_rings as rings
import tables_ships
import tables_starbases as sb
import triggers
from source import cw

TABLE = "nomads"
LEVEL_FILE = "common/starbase_levels/06_arkship_levels.txt"
SIZE_FILE = "common/ship_sizes/29_nomads_dlc_ships.txt"
WAYSTATION_LEVEL_FILE = "common/starbase_levels/05_waystation_levels.txt"
WAYSTATION_SIZE_FILE = "common/ship_sizes/00_waystations.txt"
MODULE_FILES = ("common/starbase_modules/00_arkship_utility_modules.txt", "common/starbase_modules/00_arkship_weapon_modules.txt")
WAYSTATION_MODULE_FILE = "common/starbase_modules/00_waystation_modules.txt"
SECTION_FILE = "common/section_templates/nomads_dlc.txt"
VARIABLE_FILE = "common/scripted_variables/10_scripted_variables_nomads.txt"
ARKSHIP_MEGASTRUCTURE_FILE = "common/megastructures/29_nomad_arkships.txt"
WAYSTATION_MEGASTRUCTURE_FILE = "common/megastructures/30_nomad_waystation.txt"
SITUATION_FILE = "common/situations/14_nomads_situations.txt"
START_EFFECT_FILE = "common/scripted_effects/01_start_of_game_effects.txt"
START_GRANT_GROUPS = {
    "is_gestalt": "regular",
    "country_uses_food_game_start": "food",
    "is_machine_empire": "machine",
    "is_lithoid_empire": "lithoid",
    "is_infernal_empire": "infernal",
}
HARVEST_EFFECT_FILE = "common/scripted_effects/nomads_effects.txt"
KINDS = ("civilian", "science", "military")
LEVELS = {f"{kind}_arkship_{tier}": (f"arkship-{kind}-{tier}", f"{kind}_arkship_tier_{tier}") for kind in KINDS for tier in (1, 2, 3)}  # M37b: science and military arkships
INNATE_KEYS = {"arkship_harvest_resources_produces_mult": "harvest", "science_ship_survey_speed": "survey", "ship_fire_rate_mult": "fireRate", "ship_weapon_range_mult": "range"}
SPINAL_FILE = "common/starbase_modules/00_arkship_spinal_modules.txt"
BUILDING_FILE = "common/starbase_buildings/00_arkship_colony_buildings.txt"
COMPONENT_FILE = "common/starbase_buildings/00_arkship_component_buildings.txt"
COMPONENT_BUILDINGS = {"arkship_armor": ("arkship-armor", "armor"), "arkship_shield": ("arkship-shield", "shield")}  # nomads_effects.txt:3457-3462 the starting arkship buildings
SPINAL_KINDS = {
    "arkship_spinal_devastator_mount": ("arkship-devastator-mount", "devastator"),
    "arkship_capital_shipyard": ("arkship-capital-shipyard", "shipyard"),
    "arkship_planetary_refinery": ("arkship-planetary-refinery", "refinery"),
    "arkship_stellar_igniter": ("arkship-stellar-igniter", "igniter"),
    "arkship_system_scanner": ("arkship-system-scanner", "scanner"),
    "arkship_exodus_jump": ("arkship-exodus-jump", "exodus"),
}
SECTION_SIZES = {
    "ARKSHIP_SMALL_TURRET_MODULE": "small",
    "ARKSHIP_MEDIUM_TURRET_MODULE": "medium",
    "ARKSHIP_LARGE_TURRET_MODULE": "large",
    "ARKSHIP_XL_TURRET_MODULE": "extra-large",
    "ARKSHIP_TORPEDO_TURRET_MODULE": "launcher",
    "ARKSHIP_PD_TURRET_MODULE": "point-defense",
}
BATTERY_LINE_OF = {
    "arkship-laser-battery": "laser",
    "arkship-mass-driver-battery": "mass-driver",
    "arkship-missile-battery": "missile",
    "arkship-kinetic-artillery-battery": "kinetic-artillery",
    "arkship-lance-battery": "lance",
    "arkship-particle-launcher": "energy-torpedo",
    "arkship-arc-emitter-battery": "arc-emitter",
    "arkship-mass-accelerator": "mass-accelerator",
    "arkship-flak-battery": "flak",
    "arkship-pd-battery": "point-defense",
}
BUILDINGS = {
    "arkship_energy_hub": "arkship-energy-hub",
    "arkship_food_hub": "arkship-food-hub",
    "arkship_trade_hub": "arkship-trade-hub",
    "arkship_bureaucracy_hub": "arkship-bureaucracy-hub",
    "arkship_maintenance_hub": "arkship-maintenance-hub",
    "arkship_consumer_goods_hub": "arkship-consumer-goods-hub",
    "arkship_alloys_hub": "arkship-alloys-hub",
    "arkship_psi_corps": "arkship-psi-corps",
    "arkship_shield_generator": "arkship-shield-generator",
    "arkship_galactic_stock_exchange": "arkship-galactic-stock-exchange",
    "arkship_embassy_complex": "arkship-embassy-complex",
    "arkship_noble_estates": "arkship-noble-estates",
    "arkship_slave_processing_facility": "arkship-slave-processing-facility",
    "arkship_hydroponics_bay": "arkship-hydroponics-bay",
    "arkship_harvest_processing_arrays": "arkship-harvest-processing-arrays",
}
EXCLUDED_BUILDINGS = {
    "arkship_synapse_hub": "needs tech_hive_cluster, which is outside the technology tree",
    "arkship_resource_silo": "stockpile capacity is not modelled for arkships",
    "arkship_listening_post": "listening posts need the intel network of regular starbases",
    "arkship_fleet_academy": "needs the academy effects of regular starbases",
    "arkship_deep_space_black_site": "needs the black site prisoner machinery of regular starbases",
    "arkship_irassian_naval_yards": "Irassian relic content (M29)",
    "arkship_yuht_detection_array": "Yuht relic content (M29)",
    "arkship_archaeo_overcharger": "archaeo engineering (M29)",
    "arkship_warp_fluctuator": "aura buildings are not modelled on arkships",
    "arkship_detection_array": "detection effects of regular starbases are not modelled on arkships",
    "arkship_dark_matter_detector": "dark matter detection of regular starbases is not modelled on arkships",
}
WAYSTATION_LEVELS = {
    "waystation_1": ("waystation-1", "starbase_waystation_1"),
    "waystation_2": ("waystation-2", "starbase_waystation_2"),
    "waystation_3": ("waystation-3", "starbase_waystation_3"),
}
MODULES = {
    "arkship_docking_bay": "arkship-docking-bay",
    "arkship_habitation_module": "arkship-habitation-module",
    "arkship_mining_array": "arkship-mining-array",
    "arkship_engineering_bay": "arkship-engineering-bay",  # M37b: construction_type = starbase_shipyard on finish (00_arkship_utility_modules.txt:46)
    "arkship_laser_battery": "arkship-laser-battery",
    "arkship_mass_driver_battery": "arkship-mass-driver-battery",
    "arkship_missile_battery": "arkship-missile-battery",
    "arkship_kinetic_artillery_battery": "arkship-kinetic-artillery-battery",
    "arkship_lance_battery": "arkship-lance-battery",
    "arkship_particle_launcher": "arkship-particle-launcher",
    "arkship_arc_emitter_battery": "arkship-arc-emitter-battery",
    "arkship_mass_accelerator": "arkship-mass-accelerator",
    "arkship_flak_battery": "arkship-flak-battery",
    "arkship_pd_battery": "arkship-pd-battery",
}
EXCLUDED_MODULES = {
    "arkship_beastport": "beast and vivarium content (M16 fauna and M36)",
    "arkship_sensor_array": "survey range effects on stranded arkships are not modelled",
    "arkship_grand_archive": "Grand Archive (M39)",
    "arkship_voidlure": "Voidlure (Machine Age/Lure, not nomad scope)",
    "arkship_galactic_hall": "passenger hall content of the Galactic Hall module is not modelled (the passenger buildings are)",
    "arkship_hangar_bay": "strike craft carriers on arkships are not modelled",
    "arkship_lm_accelerator": "needs tech_kinetic_artillery_2 and the galvanic origin",
    "arkship_archaeo_laser_battery": "archaeo engineering (M29)",
    "arkship_archaeo_mass_driver_battery": "archaeo engineering (M29)",
    "arkship_archaeo_mass_accelerator": "archaeo engineering (M29)",
    "arkship_archaeo_missile_battery": "archaeo engineering (M29)",
    "arkship_archaeo_hangar_bay": "archaeo engineering (M29)",
    "arkship_psionic_hangar_bay": "Shroud (M46)",
    "arkship_psionic_torpedo": "Shroud (M46)",
    "arkship_psionic_lightning_battery": "Shroud (M46)",
    "arkship_amoeba_hangar_bay": "space fauna ships (M36)",
    "arkship_swarm_hangar_bay": "space fauna ships (M36)",
}
WAYSTATION_MODULES = {
    "waystation_energy_module": "waystation-energy-module",
    "waystation_mining_module": "waystation-mining-module",
    "waystation_hydroponics_module": "waystation-hydroponics-module",
    "waystation_refinery_module": "waystation-refinery-module",
    "waystation_research_module": "waystation-research-module",
    "waystation_trade_module": "waystation-trade-module",
    "waystation_gravitational_centrifuge": "waystation-gravitational-centrifuge",  # M43g
}
COLLECT_RESOURCES = {
    "waystation-energy-module": ("energy",),
    "waystation-mining-module": ("minerals", "food", "consumer-goods", "alloys"),
    "waystation-hydroponics-module": ("food",),
    "waystation-refinery-module": ("nebular-gas", "volatile-particulates", "lattice-crystals"),
    "waystation-research-module": ("physics", "society", "engineering", "unity", "minor-artifacts", "dark-flux", "living-metal", "void-ore", "nanites"),
    "waystation-trade-module": ("trade",),
    "waystation-gravitational-centrifuge": (),
}


STOCKPILE_KEY = re.compile(r"^starbase_stockpile_(.+)_capacity_add$")


def stockpile_caps(value: Any, found: dict[str, float]) -> dict[str, float]:
    if not isinstance(value, list):
        return found
    for item in value:
        if not isinstance(item, tuple):
            continue
        match = STOCKPILE_KEY.match(item[0])
        ours = renames.resource(match.group(1)) if match else None
        if ours is not None and ours not in found and isinstance(item[1], str):
            found[ours] = source.scalar(item[1])
        stockpile_caps(item[1], found)
    return found


FORGE_FLAG = "champions_forge_enclave_country"


def without_forge_flag(entries: Any) -> Any:
    kept = []
    for item in entries if isinstance(entries, list) else []:
        if not isinstance(item, tuple):
            kept.append(item)
        elif item[0] == "has_country_flag" and item[1] == FORGE_FLAG:
            continue
        elif isinstance(item[1], list):
            kept.append(cw.Entry(item[0], without_forge_flag(item[1]), cw.op_of(item)))
        else:
            kept.append(item)
    return kept


def level_rows() -> list[dict[str, Any]]:
    sizes = sb.keyed_blocks(SIZE_FILE)
    levels = sb.keyed_blocks(LEVEL_FILE)
    rows = []
    for key, (level_id, size_id) in LEVELS.items():
        kind, _, tier = key.split("_")
        level = source.named(levels[f"starbase_level_{key}"])
        size = source.named(sizes[size_id])
        modifier = source.named(size["modifier"])
        ship_modifier = source.named(size["ship_modifier"])
        slots = [slot for slot in level["module_slots"] if isinstance(slot, str)]
        rows.append({
            "id": level_id,
            "kind": kind,
            "rank": int(tier) - 1,
            "hp": source.scalar(size["max_hitpoints"]),
            "armor": source.scalar(modifier.get("ship_armor_add"), 0),
            "shield": source.scalar(modifier.get("ship_shield_add"), 0),
            "shieldRegen": source.scalar(modifier.get("ship_shield_regen_add_static"), 0),
            "evasion": source.scalar(modifier.get("ship_evasion_add"), 0),
            "cost": sb.amounts(sb.entries_named(size.get("resources", []), "cost")),
            "buildDays": source.scalar(size.get("base_buildtime"), 0),
            "upkeepEnergy": sb.block_resources(size, "upkeep").get("energy", 0),
            "upkeepAlloys": sb.block_resources(size, "upkeep").get("alloys", 0),
            "moduleSlots": len([slot for slot in slots if not slot.startswith("spinal")]) or len(level["module_slots"]) - len([slot for slot in level["module_slots"] if str(slot).startswith("spinal")]),
            "spinalSlots": len([slot for slot in level["module_slots"] if str(slot).startswith("spinal")]),
            "buildingSlots": len(level["building_slots"]),
            "districts": source.scalar(modifier.get("planet_max_districts_add"), 0),
            "aiWeight": source.scalar(source.named(level["ai_weight"])["weight"]),
            "innate": {name: source.scalar(ship_modifier[key_]) for key_, name in INNATE_KEYS.items() if key_ in ship_modifier},
            "collectionRate": source.scalar(ship_modifier.get("ship_starbase_stockpile_collection_rate_add"), 0),
            "prerequisites": [tables_ships.tech_id(tech) for tech in tables_ships.prerequisite_techs(size)],
        })
    report.exclude_row(TABLE, "military-arkship-champions-forge", "enclave-only hull of the Champion's Forge (flag champions_forge_enclave_country)")
    return rows


def spinal_rows() -> list[dict[str, Any]]:
    blocks = sb.keyed_blocks(SPINAL_FILE)
    rows = []
    for key, (module_id, kind) in SPINAL_KINDS.items():
        fields = source.named(blocks[key])
        techs = sb.tech_of(fields, module_id)
        potential = [tables_ships.tech_id(tech) for tech in sb.collect_values(fields.get("potential", []), "has_technology")]
        if techs is None:
            continue
        station = source.named(fields.get("station_modifier", []))
        rows.append({
            "id": module_id,
            "kind": kind,
            "buildDays": source.scalar(fields["construction_days"]),
            "cost": sb.block_resources(fields, "cost"),
            "upkeep": sb.block_resources(fields, "upkeep"),
            "prerequisites": sorted(set(potential + techs)),
            "harvestMult": source.scalar(station.get("arkship_harvest_resources_produces_mult"), 0),
            "buildSpeedMult": source.scalar(station.get("starbase_shipyard_build_speed_mult"), 0),
            "buildingCapacity": source.scalar(source.named(fields.get("planet_modifier", [])).get("planet_building_capacity_add"), 0),
            "sensorRange": source.scalar(station.get("ship_sensor_range_add"), 0),
            "hyperlaneRange": source.scalar(station.get("ship_hyperlane_range_add"), 0),
            "intel": source.scalar(source.named(fields.get("country_modifier", [])).get("add_base_country_intel"), 0),
        })
    return rows


def waystation_level_rows() -> list[dict[str, Any]]:
    sizes = sb.keyed_blocks(WAYSTATION_SIZE_FILE)
    levels = sb.keyed_blocks(WAYSTATION_LEVEL_FILE)
    rows = []
    for rank, (key, (level_id, size_id)) in enumerate(WAYSTATION_LEVELS.items()):
        level = source.named(levels[f"starbase_level_{key}"])
        size = source.named(sizes[size_id])
        modifier = source.named(size["modifier"])
        rows.append({
            "id": level_id,
            "rank": rank,
            "hp": source.scalar(size["max_hitpoints"]),
            "armor": source.scalar(modifier["ship_armor_add"]),
            "cost": sb.amounts(sb.entries_named(size.get("resources", []), "cost")),
            "buildDays": source.scalar(size["base_buildtime"]),
            "upkeepEnergy": sb.block_resources(size, "upkeep").get("energy", 0),
            "upkeepTrade": sb.block_resources(size, "upkeep").get("trade", 0),
            "stockpileCapacity": source.scalar(modifier["starbase_stockpile_capacity_add"]),
            "collectedMult": source.scalar(modifier.get("starbase_collected_system_resources_mult"), 0),
            "moduleSlots": len(level["module_slots"]),
            "aiWeight": source.scalar(source.named(level["ai_weight"])["weight"]),
            "prerequisites": [tables_ships.tech_id(tech) for tech in tables_ships.prerequisite_techs(size)],
        })
    return rows


def waystation_module_rows() -> list[dict[str, Any]]:
    blocks = sb.keyed_blocks(WAYSTATION_MODULE_FILE)
    rows = []
    for key, module_id in WAYSTATION_MODULES.items():
        fields = source.named(blocks[key])
        techs = sb.tech_of(fields, module_id)
        if techs is None:
            continue
        rows.append({
            "id": module_id,
            "buildDays": source.scalar(fields["construction_days"]),
            "cost": sb.block_resources(fields, "cost"),
            "upkeepTrade": sb.block_resources(fields, "upkeep").get("trade", 0),
            "collects": list(COLLECT_RESOURCES[module_id]),
            "stockpile": stockpile_caps(blocks[key], {}),
            "prerequisites": techs,
            "potential": sb.silent_condition(fields.get("potential", [])) or triggers.TRUE,
            "sites": sb.requirements(fields)["sites"],
        })
    for key in blocks:
        if key.startswith("waystation_") and key not in WAYSTATION_MODULES:
            report.exclude_row(TABLE, key.replace("_", "-"), "waystation utility, enclave, precursor, pirate or crisis module effects are not modelled (collector modules only)")
    return rows


def constants() -> dict[str, Any]:
    return {
        "harvestRequiredProgress": source.variable("arkship_harvest_resources_required_progress"),
        "harvestDurationMonths": source.variable("arkship_harvest_resources_duration"),
        "harvestDurationFactor": 2,
        "harvestScaling": source.variable("arkship_harvest_resource_from_deposit_scaling_factor"),
        "harvestNormalization": source.variable("arkship_harvest_resource_from_deposit_normalization_factor"),
        "harvestPlanetScaling": source.variable("arkship_harvest_resource_from_planet_primary_scaling_factor"),
        "innateHarvestMult": [0.05, 0.10, 0.15],
        "fallbackIntervalDays": source.define("AI_NOMADIC_SPACE_FALLBACK_INTERVAL"),
        "extraArkshipCost": {"influence": source.variable("arkship_cost_influence_500"), "alloys": source.variable("arkship_cost_alloys_10000")},
        "extraArkshipBuildDays": source.variable("arkship_build_time_720"),
        "arkshipBuildCap": source.variable("ai_arkship_build_cap"),
        "scuttleRecovery": source.variable("arkship_scuttle_recovery_percentage"),
        "waystationCost": {"influence": source.variable("waystation_cost_influence_100"), "alloys": source.variable("waystation_cost_alloys_250")},
        "waystationBuildDays": source.variable("waystation_build_time_180"),
        "stockpileCollectionRate": source.define("STARBASE_STOCKPILE_COLLECTION_RATE"),
        "networkPenaltyMult": source.variable("waystation_modifier_negative_mult_25_percent"),
        "capacityPenaltyScale": source.variable("waystation_capacity_penalty_scale"),
        "maxContractsPerCarrier": source.define("MAX_CONTRACTS_PER_COLONY_CARRIER"),
        "maxContractsPerSystem": source.define("MAX_CONTRACTS_PER_SYSTEM_ALL"),
        "maxContractsPerSystemIssuer": source.define("MAX_CONTRACTS_PER_SYSTEM_ISSUER"),
        "issuerCancelMinYears": source.define("CONTRACT_ISSUER_CANCEL_MIN_YEARS"),
        "pickupContractChance": source.define("PICKUP_CONTRACT_CHANCE"),
        "abandonContractMinYears": source.define("ABANDON_CONTRACT_MIN_YEARS"),  # M38
        "abandonContractMaxYears": source.define("ABANDON_CONTRACT_MAX_YEARS"),
        "abandonContractChance": source.define("ABANDON_CONTRACT_CHANCE"),
        "intelFromWaystationPact": source.define("INTEL_FROM_WAYSTATION_PACT"),
        "monthlyTrustWaystationPact": source.define("MONTHLY_TRUST_WAYSTATION_PACT"),
        "occupationValue": source.define("ARKSHIP_OCCUPATION_VALUE"),
        "rareResourceBufferMonths": source.define("AI_NOMAD_RARE_RESOURCE_UPKEEP_BUFFER_MONTHS"),
        "contractTimeShort": source.variable("contract_time_short"),
        "contractTimeBase": source.variable("contract_time_base"),
        "contractTimeLong": source.variable("contract_time_long"),
        "reservesInitial": source.scalar(source.named(source.named(source.parse(SITUATION_FILE))["situation_nomad_economy"])["initial_progress"]),
        "reservesBase": source.variable("nomad_reserves_base"),
        "reservesPerTier": [source.variable("nomad_reserves_per_tier_1"), source.variable("nomad_reserves_per_tier_2"), source.variable("nomad_reserves_per_tier_3")],
        "reservesCivilianPerTier": [source.variable("nomad_reserves_civilian_per_tier_1"), source.variable("nomad_reserves_civilian_per_tier_2"), source.variable("nomad_reserves_civilian_per_tier_3")],
        "stockpileCollectCooldown": source.variable("collect_waystation_stockpile_cooldown"),
        "stockpileCollectDays": source.variable("collect_waystation_stockpile_required_progress"),
    }


def battery_lines(blocks: dict[str, list[Any]]) -> dict[str, tuple[str, str]]:
    found = {}
    for key, module_id in MODULES.items():
        line = BATTERY_LINE_OF.get(module_id)
        if line is not None:
            found[module_id] = (line, SECTION_SIZES[source.named(blocks[key])["section"]])
    return found


def building_blocks() -> dict[str, list[Any]]:
    return sb.keyed_blocks(BUILDING_FILE)


def component_rows() -> list[dict[str, Any]]:
    blocks = sb.keyed_blocks(COMPONENT_FILE)
    rows = []
    for key, (row_id, kind) in COMPONENT_BUILDINGS.items():
        fields = source.named(blocks[key])
        techs = sb.tech_of(fields, row_id)
        if techs is None:
            continue
        count = sum(1 for entry in blocks[key] if isinstance(entry, tuple) and entry[0] == "equipped_component")
        rows.append({"id": row_id, "kind": kind, "components": count, "buildDays": source.scalar(fields["construction_days"]), "cost": sb.block_resources(fields, "cost"), "prerequisites": techs})
    return rows


def grants_of(block: list[Any], group: str) -> list[dict[str, Any]]:
    rows = []
    for key, value in block:
        if key == "add_resource":
            rows.append({"group": group, "resources": sb.amounts([value])})
        elif key in ("if", "else_if"):
            rows.extend(grants_of(value, START_GRANT_GROUPS[next(iter(source.named(source.named(value)["limit"])))]))
    return rows


def start_grant_rows() -> list[dict[str, Any]]:
    effect = source.named(source.parse(START_EFFECT_FILE))["give_starting_resources_effect"]
    granted = next(value for key, value in effect if key == "if")
    for key, value in granted:
        if key == "if" and "is_nomadic" in source.named(source.named(source.named(value)["limit"]).get("owner", [])):
            return grants_of(source.named(value)["owner"], "always")
    raise SystemExit(f"{START_EFFECT_FILE} lacks the nomad starting resources")


def extract_nomads() -> dict[str, Any]:
    jobs = {job_id: tables_economy.job_row(job_id, category, key) for job_id, (category, key) in tables_economy.JOB_MANIFEST.items()}
    blocks: dict[str, list[Any]] = {}
    for relative in MODULE_FILES:
        blocks.update({key: without_forge_flag(value) for key, value in sb.keyed_blocks(relative).items()})
    spec = {"modules": MODULES, "batteries": battery_lines(blocks), "hangars": (), "unique": (), "excluded": EXCLUDED_MODULES, "sections": SECTION_FILE, "table": TABLE}
    modules = rings.module_rows(blocks, jobs, tables_economy.JOB_NAMES, spec)
    for row in modules:
        row["shipyard"] = row["id"] == "arkship-engineering-bay"
    building_spec = {"buildings": BUILDINGS, "excluded_buildings": EXCLUDED_BUILDINGS, "table": TABLE}
    return {
        "startGrants": start_grant_rows(),
        "arkshipLevels": level_rows(),
        "arkshipModules": modules,
        "arkshipSpinal": spinal_rows(),
        "arkshipComponents": component_rows(),
        "arkshipBuildings": rings.building_rows(building_blocks(), jobs, tables_economy.JOB_NAMES, building_spec),
        "arkshipDesign": tables_nomad_ai.arkship_rows(MODULES, SPINAL_KINDS, {**BUILDINGS, **{key: value[0] for key, value in COMPONENT_BUILDINGS.items()}}),
        "waystationDesign": tables_nomad_ai.waystation_rows(WAYSTATION_MODULES),
        "waystationLevels": waystation_level_rows(),
        "waystationModules": waystation_module_rows(),
        "constants": [constants()],
    }
