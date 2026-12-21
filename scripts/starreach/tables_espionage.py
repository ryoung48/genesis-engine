from __future__ import annotations

from typing import Any

import output
import source
import tables_unrest

LEVELS_FILE = "common/intel_levels/00_intel_levels.txt"
OPERATIONS_FILE = "common/espionage_operation_types/operations.txt"
CATEGORIES = ("government", "diplomacy", "economy", "technology", "military")
OPERATION_IDS = {
    "operation_gather_information": "gather-information",
    "operation_diplomatic_incident": "diplomatic-incident",
    "operation_extort_favors": "extort-favors",
    "operation_smear_campaign": "smear-campaign",
    "operation_steal_technology": "steal-technology",
    "operation_sabotage_starbase": "sabotage-starbase",
    "operation_spark_rebellion": "spark-rebellion",
    "operation_weaken_galactic_empire": "weaken-galactic-empire",  # M51e: operations.txt:979
    "operation_target_seditionists": "target-seditionists",  # M51e: operations.txt:1035
    "operation_evolutionary_predator_procure_dna": "procure-dna",  # M36: operations.txt:399
}
DEFINE_PREFIXES = ("INTEL_", "SPY_NETWORK_", "ESPIONAGE_OPERATION_")
DOCUMENTED_CONSTANTS = {
    "estimateError": 0.5,
    "infiltrationDiceScale": 10,
    "levelRollDivisor": 5,
    "opIntelGain": 10,
    "opStealTechShare": 0.25,
    "opDetectionRoll": 1,
    "opDetectionTrustLoss": 10,
    "opExtortInfluence": 25,
    "daysPerMonth": 30,
    "daysPerYear": 360,
}


def level_row(name: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    bounds = [source.scalar(item) for item in fields["intel"] if isinstance(item, str)]
    row: dict[str, Any] = {"id": int(name.removeprefix("level_")), "min": bounds[0], "max": bounds[1]}
    for category in CATEGORIES:
        row[category] = source.scalar(fields[category])
    return row


def operation_row(key: str, block: Any) -> dict[str, Any]:
    stages = tables_unrest.blocks(block, "stage")
    return {
        "id": OPERATION_IDS[key],
        "influence": tables_unrest.first(block, "influence"),
        "energy": tables_unrest.first(block, "energy"),
        "spyPower": tables_unrest.first(block, "spy_power_cost"),
        "stages": len(stages),
        "difficulty": tables_unrest.first(stages[0], "difficulty"),
    }


def extract_espionage() -> dict[str, Any]:
    levels = [level_row(name, block) for name, block in source.parse(LEVELS_FILE) if isinstance(block, list) and name.startswith("level_")]
    operations = [operation_row(key, block) for key, block in source.parse(OPERATIONS_FILE) if key in OPERATION_IDS]
    constants = {output.camel(name): value for name, value in source.define_matching(DEFINE_PREFIXES).items()}
    constants.update(DOCUMENTED_CONSTANTS)
    return {
        "levels": sorted(levels, key=lambda row: row["id"]),
        "operations": output.sorted_rows(operations),
        "constants": [constants],
    }
