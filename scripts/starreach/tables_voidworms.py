from __future__ import annotations

from typing import Any

import source
import tables_fauna

SIZE_FILE = "common/ship_sizes/26_grand_archive.txt"
GALAXY_SIZE = "huge"
STAGES = (
    ("voidworms-nymph", "voidworms_small"),
    ("voidworms-juvenile", "voidworms_medium"),
    ("voidworms-mature", "voidworms_large"),
    ("voidworms-troika", "voidworms_titan"),
)
CUTHOLOID_STAGES = (
    ("cutholoids-hatchling", "cutholoids_hatchling"),
    ("cutholoids-juvenile", "cutholoids_juvenile"),
    ("cutholoids", "cutholoids"),
)
NEST = ("voidworms-starbase", "voidworm_nest")
DAYS_PER_YEAR = 360

# Constants read from the files:
#   defines/00_defines.txt 3025-3037: VOIDWORMS_MINIMUM_POPS_TO_TARGET, VOIDWORMS_MAXIMUM_POPS_TO_KILL, VOIDWORMS_NAVAL_CAP_PER_FLEET, VOIDWORM_ATTACK_AGAINST_PLAYER_COOLDOWN_DAYS,
#     VOIDWORM_EXPLORING_FACTOR, VOIDWORM_WANDERING_FACTOR, VOIDWORM_EXPLORATION_MAX_JUMPS, VOIDWORM_AGGRESSIVE_FLEETS_MAX_SHIPS, VOIDWORM_CRISIS_AGGRESSIVE_FLEETS_MAX_SHIPS
#   scripted_variables/07_scripted_variables_grand_archive.txt 78-88 (@infected_devastation ... @voidworms_max_naval_cap), 150-156 (frenzied hostility), 161-168 (plague)
# Documented rules (events/grand_archive_events.txt unless noted; Stellaris 4.6.2):
#   nestsPerSystem 3: the initializer creates three voidworm_nest fleets per system (inline_scripts/grand_archive/voidworms_system_planet_initializer.txt, create_fleet NAME_Voidworms_Starbase).
#   nestSpawnMinimum 80: script_values/05_script_values_grand_archive.txt 217-242 voidworm_nest_spawn_minimum, galaxy_size = huge; maximum population is nests x 20 (243-249), crisis maximum is x2 (251-255).
#   initialFleets 9 / 9 / 3: scripted_effects/grand_archive_effects.txt 101-122 create_voidworms_small/medium/large_fleet default COUNT; the initializer places one fleet of each size per system.
#   monthlyRespawnFleets 3 nymphs: event 2460 (2622-2647) every voidworms system with a nest, only while no crisis has started and ships < nest_spawn_minimum, every respawn_time months.
#   respawnMonthsPerSystem 9, monthsPerYear 12: script_values 270-275 voidworm_system_month_respawn_time = ceiling(9 / systems x 12).
#   crisisRespawn 9 / 6 / 3 / 3: event 2305 (1615-1660) every 360 days while the crisis runs and ships < crisis maximum population, at systems with < 33 ships.
#   crisisStartTitans 3: event 2300 spawns three titan fleets at each voidworm system when the crisis starts (create_voidworms_titan_fleet COUNT default 1, scripted_effects 130-135).
#   crisisStartChance: script_values 284-289 min(50, scaling + 0.5 x max(0, ships - nest_spawn_minimum)), rolled once a year (event 2055 lines 756-763) against a 0-100 roll, from mid_game_years_passed >= 3 (@voidworm_crisis_min_year).
#   ship units: script_values 147-170 voidworm_ships_owned counts a titan as 3 and every other voidworm ship as 1.
#   voidworm kill progress 2 x naval cap scaling: script_values 300-303 voidworm_plague_progress_per_voidworm_killed.
#   postCrisisGrowth -5: static_modifiers/21_static_modifiers_grand_archive.txt 94-96 voidworms_post_crisis_modifier (permanent); at-home growth +2 (90-92) voidworms_at_home_modifier.
#   crisis combat x2: static_modifiers 43-47 voidworms_crisis_growth_modifier (ship_fire_rate_mult, ship_armor_mult, ship_hull_mult = 2).
#   frenzied wave: events/origin_events_grand_archive.txt 1433-1537 (event 1150) every 12 months at hostility >= 60 a frenzied fleet of 9 + 2 x strength matures, 1 juvenile, 4 nymphs (scripted_effects 2852).
#   frenzied start: origin_events_grand_archive.txt 1229-1255 (event 1100): mid_game_years_passed > 0, then 180 days to event 1105 (spawns the frenzied system 20-25 away, situation start).
#   treasure hunter sabotage: origin_events_grand_archive.txt 5572-5586 (event 8505) starts situation_sabotage; the preceding chain 8400-8500 is not ported.
DOCUMENTED = {
    "nestsPerSystem": 3,
    "nestSpawnMinimum": 80,
    "maxPopulationPerNest": 20,
    "crisisPopulationMult": 2,
    "initialSmall": 9,
    "initialMedium": 9,
    "initialLarge": 3,
    "monthlyRespawnNymphs": 3,
    "respawnMonthsNumerator": 9,
    "monthsPerYear": 12,
    "crisisRespawnSmall": 9,
    "crisisRespawnMedium": 6,
    "crisisRespawnLarge": 3,
    "crisisRespawnTitans": 3,
    "crisisRespawnDays": 360,
    "crisisStartTitans": 3,
    "crisisStartChanceCap": 50,
    "surplusMult": 0.5,
    "titanShipUnits": 3,
    "killProgressPerShip": 2,
    "postCrisisGrowth": -5,
    "homeGrowth": 2,
    "crisisCombatMult": 2,
    "baseGrowth": 1,
    "frenzied": {"waveMonths": 12, "matureBase": 9, "matureStrength": 2, "juveniles": 1, "nymphs": 4, "startDelayDays": 180},
    "sabotageDelayYears": 5,
}
# Deviations (labelled in docs/starreach/grand-archive.md): baseGrowth 1 age year per year (the engine growth rate is C++, only the modifiers are in files); sabotageDelayYears 5
# after the mid-game start stands in for the unported treasure-hunters chain (events 8400-8500).


def size_blocks() -> dict[str, Any]:
    return {key: block for key, block in source.parse(SIZE_FILE) if isinstance(block, list)}


def stage_row(design: str, size: str) -> dict[str, Any]:
    fields = source.named(size_blocks()[size])
    values = source.named(fields.get("space_fauna_values", []))
    age = source.named(values.get("age_threshold", []))
    return {
        "id": design,
        "ageMin": source.scalar(age.get("min"), 0),
        "ageMax": source.scalar(age.get("max"), 0),
        "navalSize": source.scalar(fields.get("size_multiplier"), 1),
        "breedChance": source.scalar(values.get("monthly_initial_breeding_chance"), 0),
        "breedCooldown": source.scalar(values.get("breeding_cooldown_months"), 0),
        "breedsAlone": values.get("can_breed_alone") == "yes",
    }


def constants() -> dict[str, Any]:
    variables = {
        "infectedDevastation": "infected_devastation",
        "nymphSpawnCount": "voidworm_nymph_spawn_count",
        "approachCooldownYears": "voidworm_plague_approach_cooldown_years",
        "crisisRespawnHomeMax": "voidworms_maximum_in_home_system_for_crisis_respawn",
        "crisisMinYear": "voidworm_crisis_min_year",
        "crisisGrowthMult": "voidworms_crisis_growth_mult",
        "maxNavalCap": "voidworms_max_naval_cap",
        "huntingBuffDamage": "hunting_buff_damage_vs_voidworms_mult",
        "slayersDamage": "voidworm_slayers_damage_vs_voidworms_mult",
        "vaccineAdvancement": "vaccine_situation_advancement",
        "vaccineDamage": "vaccine_damage_vs_country_type_voidworms_mult",
        "frontLineProgress": "front_line_progress",
        "progressPerPopKilled": "voidworm_plague_progress_per_pop_killed",
        "frenziedHostilityMin": "frenzied_hostility_min",
        "frenziedHostilityMax": "frenzied_hostility_max",
        "frenziedHostileThreshold": "frenzied_hostility_hostile_threshold",
        "frenziedPacifiedThreshold": "frenzied_hostility_pacified_threshold",
        "frenziedNothingProgress": "frenzied_hostility_nothing_progress",
        "frenziedStirProgress": "frenzied_hostility_stir_progress",
        "frenziedFeedProgress": "frenzied_hostility_feed_progress",
    }
    defines = {
        "minPopsToTarget": "VOIDWORMS_MINIMUM_POPS_TO_TARGET",
        "maxPopsToKill": "VOIDWORMS_MAXIMUM_POPS_TO_KILL",
        "targetCooldownDays": "VOIDWORM_ATTACK_AGAINST_PLAYER_COOLDOWN_DAYS",
        "exploringPercent": "VOIDWORM_EXPLORING_FACTOR",
        "wanderingPercent": "VOIDWORM_WANDERING_FACTOR",
        "explorationMaxJumps": "VOIDWORM_EXPLORATION_MAX_JUMPS",
        "aggressiveMaxShips": "VOIDWORM_AGGRESSIVE_FLEETS_MAX_SHIPS",
        "crisisAggressiveMaxShips": "VOIDWORM_CRISIS_AGGRESSIVE_FLEETS_MAX_SHIPS",
        "scaling": "VOIDWORMS_SCALING_DEFAULT",
    }
    result: dict[str, Any] = {key: source.variable(name) for key, name in variables.items()}
    result.update({key: source.define(name) for key, name in defines.items()})
    result["navalCapPerFleet"] = source.define("VOIDWORMS_NAVAL_CAP_PER_FLEET")[0]
    result.update({key: value for key, value in DOCUMENTED.items() if not isinstance(value, dict)})
    result["frenzied"] = DOCUMENTED["frenzied"]
    result["daysPerYear"] = DAYS_PER_YEAR
    return result


# Cutholoids: events/grand_archive_events.txt 2929-3008 (event 3000) spawns stars x 0.025 x cutholoids_scaling (line 2946, scaling default 1) in unowned systems outside empire_cluster
# that have an asteroid belt with an unflagged asteroid; event 3001 (3013-3070) respawns one while alive_cutholoids < 5 on a huge galaxy (line 3065-3070).
# Deviations: cutholoidRespawnDays 360 (the file fires 3001 from the hunt chain, the model checks once a year); the hidden ambush (events 3134-3200) is a visible hostile fleet.
def cutholoid_constants() -> dict[str, Any]:
    return {
        "startFraction": 0.025,
        "respawnBelow": 5,
        "respawnCheckDays": 360,
        "shipsPerSite": 1,
    }


def extract_voidworms() -> dict[str, Any]:
    return {
        "constants": [constants()],
        "stages": [stage_row(design, size) for design, size in STAGES],
        "cutholoidStages": [stage_row(design, size) for design, size in CUTHOLOID_STAGES],
        "nest": [{"id": NEST[0], "navalSize": source.scalar(source.named(size_blocks()[NEST[1]]).get("size_multiplier"), 1)}],
        "cutholoids": [cutholoid_constants()],
        "designs": list(tables_fauna.VOIDWORM_DESIGNS),
    }
