from __future__ import annotations

import math
from typing import Any

import modifiers
import output
import renames
import source
import tables_actor_designs
import tables_galaxy
import tables_marauders  # M52

FALLEN_FILE = "common/fallen_empires/00_fallen_empire.txt"
FALLEN_SCRIPT_VALUES = "common/script_values/08_script_values_fallen_empires.txt"
FALLEN_INITIALIZERS = "common/solar_system_initializers/fallen_empire_initializers.txt"
STATIC_MODIFIERS = "common/static_modifiers/00_static_modifiers.txt"
MARAUDER_INITIALIZERS = "common/solar_system_initializers/marauder_initializers.txt"
SHIP_SIZE_DIR = "common/ship_sizes"
DESIGN_DIR = "common/global_ship_designs"

AUTHORITIES = {"auth_imperial": "autocrat", "auth_machine_intelligence": "machine-mind"}
FALLEN_ETHIC_IDS = {"ethic_fanatic_materialist": "rational", "ethic_fanatic_spiritualist": "devout", "ethic_fanatic_xenophile": "open", "ethic_fanatic_xenophobe": "insular", "ethic_gestalt_consciousness": "collective"}
FALLEN_KEPT = ("fallen_empire_1", "fallen_empire_2", "fallen_empire_3", "fallen_empire_4", "fallen_machine_empire")
FALLEN_IDS = {"fallen_empire_1": "fallen-rational", "fallen_empire_2": "fallen-devout", "fallen_empire_3": "fallen-open", "fallen_empire_4": "fallen-insular", "fallen_machine_empire": "fallen-machine"}

SHIP_CLASSES: dict[str, tuple[str, str]] = {
    "fallen-titan": ("fallen", "massive_ship_fallen_empire"),
    "fallen-battleship": ("fallen", "large_ship_fallen_empire"),
    "fallen-destroyer": ("fallen", "small_ship_fallen_empire"),
    "marauder-corvette": ("marauder", "marauder_corvette"),
    "marauder-destroyer": ("marauder", "marauder_destroyer"),
    "marauder-cruiser": ("marauder", "marauder_cruiser"),
    "marauder-galleon": ("marauder", "marauder_galleon"),
    "swarm-large": ("crisis-swarm", "large_ship_swarm"),
    "swarm-carrier": ("crisis-swarm", "large_ship_carrier_swarm"),
    "swarm-small": ("crisis-swarm", "small_ship_swarm"),
    "machine-large": ("crisis-machine", "large_ship_ai"),
    "machine-small": ("crisis-machine", "small_ship_ai"),
    "dimensional-large": ("crisis-dimensional", "large_ship_ed"),
    "dimensional-medium": ("crisis-dimensional", "medium_ship_ed"),
    "dimensional-small": ("crisis-dimensional", "small_ship_ed"),
    "graygoo-mothership": ("crisis-gray-goo", "graygoo_mothership"),  # M52
    "graygoo-interdictor": ("crisis-gray-goo", "graygoo_interdictor"),  # M52
    "graygoo-factory": ("crisis-gray-goo", "graygoo_factory"),  # M52
    "queen-titan": ("crisis-synth-queen", "synth_queen_titan"),  # M41 ship_sizes/26_synth_queen.txt:7
    "queen-royal-guard": ("crisis-synth-queen", "large_ship_synth_queen"),  # M41 26_synth_queen.txt:59
    "queen-harrier": ("crisis-synth-queen", "small_ship_synth_queen"),  # M41 26_synth_queen.txt:90
}
MONSTER_DESIGNS = ("grand-dragon", "relic", "infinity-machine", "ancient-defender", "ancient-guardian", "ancient-sentinel", "ancient-vault", "ancient-warden")
HULL_NAVAL_SIZES = {"corvette": 5, "destroyer": 10, "cruiser": 20, "battleship": 40, "titan": 80}
# techTier: crisisTechTier follows the end-game crisis country types (common/country_types/00_country_types.txt); gray goo is common/country_types/00_country_types.txt:2496 (tiered_technology_module tier 3).
# M52 crisis rows. trigger: end-game = events/crisis_events.txt crisis_trigger.1; lcluster-hook = state.lcluster.hooks entry written by the L-Cluster opening
# (events/distant_stars_events_3.txt:1362-1368 gray_goo_crisis_set -> graygoo.1). layout: one system (the three end-game crises) or the L-Cluster
# (events/gray_goo_events.txt:11-280). reinforce: home = a fixed fleet count at the crisis home (crisis_events.txt), gates = one fleet per active L-Gate
# every 3600 days (gray_goo_events.txt:327-395), or factory when another empire sits in the cluster (gray_goo_events.txt:395-457).
# harm: conquer = undefended systems change hands, devastate = colonies are killed and the world becomes a gray goo world (gray_goo_events.txt:281-326).
# victory: fleets = the crisis ends with its last fleet; factory = destroying the nanite factory ends it (gray_goo_events.txt:459-497).
CRISIS_TECH_TIER = 5
GRAY_GOO_TECH_TIER = 3
CRISIS_TYPES = {
    "swarm": {"weight": 10, "archetype": "biological", "group": "crisis-swarm", "mix": [("swarm-large", 1), ("swarm-carrier", 1), ("swarm-small", 4)], "trigger": "end-game", "hook": "", "layout": "system", "reinforce": "home", "harm": "conquer", "victory": "fleets", "techTier": CRISIS_TECH_TIER},
    "machine": {"weight": 10, "archetype": "machine", "group": "crisis-machine", "mix": [("machine-large", 1), ("machine-small", 4)], "trigger": "end-game", "hook": "", "layout": "system", "reinforce": "home", "harm": "conquer", "victory": "fleets", "techTier": CRISIS_TECH_TIER},
    "dimensional": {"weight": 8, "archetype": "biological", "group": "crisis-dimensional", "mix": [("dimensional-large", 1), ("dimensional-medium", 2), ("dimensional-small", 4)], "trigger": "end-game", "hook": "", "layout": "system", "reinforce": "home", "harm": "conquer", "victory": "fleets", "techTier": CRISIS_TECH_TIER},
    "synth-queen": {"weight": 10, "archetype": "machine", "group": "crisis-synth-queen", "mix": [("queen-harrier", 9), ("queen-royal-guard", 2)], "trigger": "end-game", "hook": "", "layout": "queen", "reinforce": "none", "harm": "storm", "victory": "fleets", "techTier": CRISIS_TECH_TIER},  # M41 weights events/crisis_trigger_events.txt:59 (swarm 10), :132 (dimensional 8), :205 (machine 10), :278 (synth queen 10)
    "gray-goo": {"weight": 0, "archetype": "machine", "group": "crisis-gray-goo", "mix": [], "trigger": "lcluster-hook", "hook": "gray-tempest", "layout": "lcluster", "reinforce": "gates", "harm": "devastate", "victory": "factory", "techTier": GRAY_GOO_TECH_TIER},
}
DIFFICULTY_ENSIGN = 2  # is_difficulty 0 Civilian to 6 Grand Admiral; the 4.6.2 reference game is Ensign and regular empires get no AI bonus
DEFINES = (
    "MID_GAME_START_DEFAULT", "END_GAME_START_DEFAULT", "DECADENCE_START", "DECADENCE_CHANCE", "DECADENCE_INCREASE", "DECADENCE_MAX",
    "FALLEN_EMPIRE_REPEATABLE_TECHS", "TECH_COST_MULT_FALLEN_EMPIRE", "FALLEN_EMPIRE_STRENGTH_SCALE_DEFAULT",
    "CRISIS_THREAT_THRESHOLD_UPPER", "CRISIS_THREAT_THRESHOLD_LOWER", "CRISIS_MILITARY_POWER_MULT_DEFAULT",
    "CRISIS_MILITARY_POWER_MULT_CRISIS_FIGHTER", "CRISIS_MILITARY_POWER_MULT_INHABITED_SYSTEM",
    "CRISIS_MILITARY_POWER_MULT_OWN_SYSTEM", "CRISIS_MILITARY_POWER_MULT_DESPERATION", "CRISIS_NAVY_SIZE_LIMIT", "ANTI_CRISIS_NAVY_SIZE_LIMIT",
)
# actorStockFloor: fallen_empire starting minerals/energy 10000 (country_types add_resource); every actor keeps its stockpile at or above it so upkeep never starves it.
# plunderEnergy / plunderMineralsPerPlanet: common/war_goals wg_plunder_raid on_victory add_resource 500 energy and 50 minerals per owned planet.
# Citations: tech tiers follow common/technology tier ceilings of each actor's starting tech lists in common/country_types/00_country_types.txt
# (fallen_empire / default marauders); crisis timings from events/crisis_events.txt crisis_trigger.1 (end_game_years_passed >= 50, >= 25 with jump drives);
# raid interval and tribute share are engine rules from plans/starreach-4x-game.md DP33; guardianSystemMinJumps and wormholeMinJumps
# are engine rules (the game places them with map scripts and pop-up events) documented in docs/starreach/galaxy-actors.md.
DOCUMENTED_CONSTANTS = {
    "wormholeMinJumps": 6,
    "actorStockFloor": 10000,
    "plunderEnergy": 500,
    "plunderMineralsPerPlanet": 50,
    "crisisReinforceFleets": 3,
    "awakenedFleetMax": 10,
    "fallenTechTier": 5,
    "marauderTechTier": 2,
    "guardianTechTier": 4,
    "borderJumps": 3,
    "crisisSpawnFleets": 10,
    "crisisReinforceDays": 360,
    "crisisEarlyYears": 25,
    "crisisRegularYears": 50,
    "sleepersMeanYears": 50,
    # M55 fallen_empires_awakening.1 (events/fallen_empire_awakening_events.txt:25-110): own fleet_power > 60000 (:44), any playable country above 70000 (:48) or in a federation above 90000 (:51),
    # mean 50 years x0.5 when any playable country exceeds 120000 (:78-82), x1.5 / x2.0 / x2.5 for 2 / 3 / 4+ fallen empires (:84-98), x0.1 when a playable country holds a fallen world (:99-106).
    "sleepersOwnPower": 60000,
    "sleepersRivalPower": 70000,
    "sleepersFederationPower": 90000,
    "sleepersStrongPower": 120000,
    "sleepersStrongFactor": 0.5,
    "sleepersTwoFactor": 1.5,
    "sleepersThreeFactor": 2.0,
    "sleepersManyFactor": 2.5,
    "sleepersFallenWorldFactor": 0.1,
    "guardianSystemMinJumps": 4,
    "difficulty": DIFFICULTY_ENSIGN,
    # M55 create_random_fleet size = 200 (script_values/08_script_values_fallen_empires.txt:3-12, strength scale 1 in save 2202) yields 24 small + 4 large and 26 small + 4 large
    # fallen ships in save 2202 (fleets 42 and 54): 400 and 420 naval size, so one size unit is two naval-size points. The files give no unit for the effect's size.
    "randomFleetSizeUnit": 2,
    # M52 raids (events/marauder_events.txt). raidStartYears 4298; raidPulse 30 vs 60 at 4318-4350 (one pulse per year, so 1/3 of years fire);
    # recentlyRaidedDays 4444; raidWithdrawDays and raidKillDays are marauder.110 (5706-5760, fleet_event 20 days after the hit, kill after 360);
    # contactSpreadMonths line 248 (marauder.2). raidCooldownDays: common/scripted_variables/00_scripted_variables.txt:144 @raidcooldown.
    "raidStartYears": 25,
    "raidPulseWeight": 30,
    "raidPulseNoneWeight": 60,
    "raidCooldownDays": source.variable("raidcooldown"),
    "recentlyRaidedDays": 1800,
    "raidWithdrawDays": 20,
    "raidKillDays": 360,
    # marauder.113 (events/marauder_events.txt:5985-6036): a raider fleet 1..4 is driven off once its fleet_power falls below 1500 / 2500 / 3500 / 6500.
    "raidRetreatPowers": [1500, 2500, 3500, 6500],
    "raidPopsKilled": 2,
    "raidServitorPopsKilled": 4,
    "raidPopsCeiling": 100,
    "contactSpreadMonths": 160,
    # M52 hiring. hireRaid*: marauder.150 (6388-6670: years 6396, energy 6413, weight 3 vs 110 at 6456 / 6670, target flag 7200 days at 6500);
    # raidCost: scripted_variables:162 @raidcost -3000. merc*: marauder.151 (6675-7125: mid years -10 at 6683, energy 6694, 10/10/10 vs 100, contract
    # 1800 days at 6884, hirer flag 1800 days at 6895), rebuild 300 + 0-100 days (3417), availability marauder.85 (4066-4190: mid years 0 at 4074, 30/30/30 vs 80).
    "hireRaidMinYears": 50,
    "hireRaidMinEnergy": 5000,
    "hireRaidWeight": 3,
    "hireRaidNoneWeight": 110,
    "raidCost": -source.variable("raidcost"),
    "hiredRaidTargetDays": 7200,
    "mercMinMidYears": -10,
    "mercMinEnergy": 6000,
    "mercFleetWeight": 10,
    "mercNoneWeight": 100,
    "mercContractDays": 1800,
    "mercHirerCooldownDays": 1800,
    "mercRebuildDays": 300,
    "mercRebuildRandomDays": 100,
    "mercAvailableMidYears": 0,
    "mercAvailableWeight": 30,
    "mercAvailableNoneWeight": 80,
    # M52 Great Khan (marauder.500 at 7206-7266, make_khan_effect at marauder_scripted_effects.txt:1315-1440, return 7653, splinter 7806, deaths 7861 and 1410).
    # marauder.520 (events/marauder_events.txt:8165-8263): the reinforcement cycle stops while fleet_power exceeds 100000 (difficulty 2 or lower) / 250000 (3) / 450000 (4) / 600000 (5) / 1000000 (6).
    "khanFleetPowerCaps": [100000, 250000, 450000, 600000, 1000000],
    "khanCapBaseDifficulty": 2,
    "khanMeanYears": 100,
    "khanMidYears": 3,
    "khanLateYears": 50,
    "khanLateFactor": 0.66,
    "khanPairFactor": 1.5,
    "khanTrioFactor": 2.0,
    "khanReinforceFirstDays": 180,
    "khanReinforceDays": 340,
    "khanReturnDays": 180,
    "khanReturnRandomDays": 180,
    "khanSplinterDays": 200,
    "khanSplinterRandomDays": 100,
    "khanOldAgeDays": 10800,
    "khanOldAgeRandomDays": 5000,
    "khanNoDieDays": 7200,
    "khanOtherDeathChance": 0.02,
    # M52 satrapies (marauder.555 at 8908-8990: mean 5 years, planets lost > 2, x0.5 above 10, x0.1 above 20; marauder.560 auxiliaries every 400 + 0-400 days at 9039).
    "satrapyMeanYears": 5,
    "satrapyMinLost": 2,
    "satrapyLostHalf": 10,
    "satrapyLostTenth": 20,
    "satrapyAuxiliaryDays": 400,
    "satrapyAuxiliaryRandomDays": 400,
    "satrapyAuxiliarySmall": 100,
    "satrapyAuxiliaryMedium": 200,
    "satrapyAuxiliaryLarge": 300,
    # M52 succession (marauder.600 at 9084-9145: 60 / 10 / 10 / 10, diadochi need 6 planets (9104), federation needs 2 satrapies (9124), small split under 10 planets
    # or 4 eligible systems (9178-9180); grants are marauder_scripted_effects.txt:193-198).
    "diadochiWeight": 60,
    "khanateWeight": 10,
    "federationWeight": 10,
    "oldWaysWeight": 10,
    "diadochiMinPlanets": 6,
    "federationMinSatrapies": 2,
    "diadochiSmallPlanets": 10,
    "diadochiSmallSystems": 4,
    "successorGrant": 20000,
    "successorInfluence": 1000,
    # M52 war in heaven (events/war_in_heaven_events.txt: rival awakens with mean 5 years at 97 (fleet power above 60000 at 86), war starts with mean 1 year at 299
    # (both above 60000 at 281-294), ai_no_wars 3600 days at 110-121, war timer 720 days at 122). wihSideWeight and the neighbour factors are war_in_heaven.4 (ai_chance 100, x5 neighbour, x2 within 2 jumps).
    "wihRivalMeanYears": 5,
    "wihWarMeanYears": 1,
    "wihNoWarsDays": 3600,
    "wihTimerDays": 720,
    "wihMinFleetPower": 60000,
    "wihSideWeight": 100,
    "wihNeighbourFactor": 5,
    "wihNearFactor": 2,
    "wihNearJumps": 2,
}


def variable_value(raw: Any) -> Any:
    return source.scalar(raw) if isinstance(raw, str) else raw


def all_blocks(directory: str) -> dict[str, Any]:
    found: dict[str, Any] = {}
    for key, block in source.parse_many(directory):
        if isinstance(key, str) and isinstance(block, list):
            found.setdefault(key, block)
    return found


def hull_for(naval_size: float) -> str:
    return min(HULL_NAVAL_SIZES, key=lambda hull: abs(math.log(HULL_NAVAL_SIZES[hull]) - math.log(max(naval_size, 1))))


def ship_class_row(row_id: str, group: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    mods = source.named(fields.get("modifier", []))
    size = source.scalar(fields.get("size_multiplier"), 1)
    return {
        "id": row_id,
        "group": group,
        "hull": hull_for(size),
        "hp": source.scalar(fields.get("max_hitpoints"), 0),
        "speed": source.scalar(fields.get("max_speed"), 100),
        "navalSize": size,
        "evasionAdd": source.scalar(mods.get("ship_evasion_add"), 0),
        "armorAdd": source.scalar(mods.get("ship_armor_add"), 0),
    }


def design_ship_sizes() -> dict[str, str]:
    found: dict[str, str] = {}
    for key, block in source.parse_many(DESIGN_DIR):
        if key != "ship_design" or not isinstance(block, list):
            continue
        fields = source.named(block)
        name = fields.get("name")
        if isinstance(name, str) and isinstance(fields.get("ship_size"), str):
            found.setdefault(renames.generic(name.lower().removeprefix("name_")), fields["ship_size"])
    return found


def ethic_weights(country: dict[str, Any]) -> dict[str, int]:
    ids = [renames.ethic_id(value) for name, value in source.pairs(country["ethos"]) if name == "ethic"]
    return {row_id.removeprefix("fanatic-"): 2 if row_id.startswith("fanatic-") else 1 for row_id in ids}


def civic_ids(country: dict[str, Any]) -> list[str]:
    return sorted(renames.generic(value) for name, value in source.pairs(country.get("civics", [])) if name == "civic")


def fallen_type_row(key: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    effect = source.named(fields["create_country_effect"])
    species = source.named(effect.get("create_species", []))
    country = source.named(effect["create_country"])
    ethic = source.named(country["ethos"])["ethic"]
    resources = source.named(source.named(country["effect"]).get("add_resource", []))
    machine = species.get("class") == "MACHINE"
    return {
        "id": FALLEN_IDS[key],
        "personality": FALLEN_IDS[key].removeprefix("fallen-"),
        "ethic": FALLEN_ETHIC_IDS[ethic],
        "authority": AUTHORITIES[country["authority"]],
        "civics": civic_ids(country),
        "archetype": "machine" if machine else "biological",
        "extraTraitPoints": source.scalar(species.get("extra_trait_points"), 0),
        "weight": source.scalar(source.named(fields.get("weight_modifier", [])).get("base"), 100),
        "resources": {name: source.scalar(value) for name, value in resources.items() if isinstance(value, str)},
    }


def script_value(name: str) -> list[tuple[str, Any]]:
    for key, block in source.parse(FALLEN_SCRIPT_VALUES):
        if key == name:
            return [(item, value) for item, value in source.pairs(block) if isinstance(value, str)]
    raise KeyError(name)


def numeric_field(name: str, field: str) -> float:
    values = [source.scalar(value) for item, value in script_value(name) if item == field and isinstance(source.scalar(value), (int, float))]
    return values[-1]


def find_entries(entries: Any, key: str, found: list[Any]) -> None:
    for item, value in entries:
        if item == key:
            found.append(value)
        if isinstance(value, list):
            find_entries([entry for entry in value if isinstance(entry, tuple)], key, found)


def capital_pops() -> tuple[int, int]:
    home = next(block for key, block in source.parse(FALLEN_INITIALIZERS) if key == "fallen_1")
    whiles: list[Any] = []
    find_entries(home, "while", whiles)
    counts = [source.scalar(source.named(entry)["count"]) for entry in whiles if "create_pop_group" in source.named(entry)]
    return counts[0], counts[1]


def fallen_modifier_rows() -> dict[str, Any]:
    blocks = {key: block for key, block in source.parse(STATIC_MODIFIERS) if isinstance(key, str) and isinstance(block, list)}
    return {
        "base": modifiers.map_modifiers(blocks["fallen_empire_base"], "actors", "fallen-base"),
        "decadence": modifiers.map_modifiers(blocks["awakened_empire_decadence"], "actors", "decadence"),
        "crisis": modifiers.map_modifiers(blocks["crisis_empire_base"], "actors", "crisis-base"),
    }


MARAUDER_DESIGN_CLASSES = {"outrider": "marauder-corvette", "lancer": "marauder-destroyer", "void-champion": "marauder-cruiser", "ancestral-glory": "marauder-galleon"}


def clan_traits(block: Any) -> list[str]:
    found: list[Any] = []
    find_entries(source.pairs(block), "create_species", found)
    traits = next(source.named(entry)["traits"] for entry in found if "traits" in source.named(entry))
    values = [value for name, value in source.pairs(traits) if name == "trait"]
    return [renames.generic(value) for value in values if value != "trait_organic" and not value.startswith("trait_pc_")]


def clan_country(block: Any) -> dict[str, Any]:
    found: list[Any] = []
    find_entries(source.pairs(block), "create_country", found)
    return next(country for country in map(source.named, found) if country.get("type") == "dormant_marauders")


def marauder_rows() -> list[dict[str, Any]]:
    blocks = {key: block for key, block in source.parse(MARAUDER_INITIALIZERS) if isinstance(key, str) and isinstance(block, list)}
    rows = []
    for clan in (1, 2, 3):
        counts = tables_galaxy.monsters_of(blocks[f"marauder_{clan}_1"])
        fleet = [{"ship": MARAUDER_DESIGN_CLASSES[entry["design"]], "count": entry["count"]} for entry in counts if entry["design"] in MARAUDER_DESIGN_CLASSES]
        country = clan_country(blocks[f"marauder_{clan}_1"])
        rows.append({"id": f"clan-{clan}", "clan": clan, "ethicWeights": ethic_weights(country), "civics": civic_ids(country), "traits": clan_traits(blocks[f"marauder_{clan}_1"]), "fleet": fleet})
    return rows


def crisis_row(key: str, value: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": key,
        "weight": value["weight"],
        "archetype": value["archetype"],
        "group": value["group"],
        "mix": [{"ship": ship, "weight": weight} for ship, weight in value["mix"]],
        "trigger": value["trigger"],
        "hook": value["hook"],
        "layout": value["layout"],
        "reinforce": value["reinforce"],
        "harm": value["harm"],
        "victory": value["victory"],
        "techTier": value["techTier"],
    }


def extract_actors() -> dict[str, Any]:
    fallen_blocks = {key: block for key, block in source.parse(FALLEN_FILE) if isinstance(key, str) and isinstance(block, list)}
    types = [fallen_type_row(key, fallen_blocks[key]) for key in FALLEN_KEPT]
    sizes = all_blocks(SHIP_SIZE_DIR)
    ships = [ship_class_row(row_id, group, sizes[size_key]) for row_id, (group, size_key) in SHIP_CLASSES.items()]
    designs = design_ship_sizes()
    for design in MONSTER_DESIGNS:
        ships.append(ship_class_row(design, "monster", sizes[designs[design]]))
    constants = {output.camel(name): source.define(name) for name in DEFINES}
    constants.update(DOCUMENTED_CONSTANTS)
    constants["startingFleetSize"] = numeric_field("fe_starting_fleet_size", "base")
    constants["secondFleetChanceBase"] = numeric_field("fe_starting_second_fleet_chance", "base")
    constants["secondFleetChancePerDifficulty"] = numeric_field("fe_starting_second_fleet_chance", "mult")
    constants["thirdFleetChancePerDifficulty"] = numeric_field("fe_starting_third_fleet_chance", "mult")
    constants["awakeningMultiplierBase"] = numeric_field("awakening_target_multiplier", "add")
    constants["awakeningMultiplierPerDifficulty"] = numeric_field("awakening_target_multiplier", "mult")
    constants["capitalPops"], constants["servantPops"] = capital_pops()
    mods = fallen_modifier_rows()
    return {
        "fallenTypes": output.sorted_rows(types),
        **tables_actor_designs.extract_designs({row["id"]: row for row in ships}),
        "shipClasses": output.sorted_rows(ships),
        "crisisTypes": [crisis_row(key, value) for key, value in CRISIS_TYPES.items()],
        "marauderClans": marauder_rows(),
        "marauders": tables_marauders.marauder_tables(),
        "grayGoo": tables_marauders.gray_goo(),
        "modifiers": [{"id": key, "values": value} for key, value in mods.items()],
        "constants": [constants],
    }
