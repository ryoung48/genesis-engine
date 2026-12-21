from __future__ import annotations

from typing import Any

import output
import source

SITUATION_FILE = "common/situations/02_strategic_situations.txt"
SCRIPT_VALUES_FILE = "common/script_values/00_script_values.txt"
SITUATION = "situation_planetary_revolt"
APPROACH_IDS = {
    "approach_revolt_do_nothing": "do-nothing",
    "approach_revolt_distribute_amenities": "distribute-amenities",
    "approach_revolt_crackdown": "crackdown",
}
JOIN_STABILITY_MARGIN = 10
DOCUMENTED_CONSTANTS = {
    "minPops": 1000,
    "ownerChangeDays": 1080,
    "unemployedThreshold": 200,
    "unemploymentTerm": 1,
    "purgeTerm": 2,
    "purgeFullTerm": 1,
    "purgeFullShare": 0.5,
    "restlessNeighborMinPops": 500,
    "restlessNeighborTerm": 2,
    "loyalNeighborMinPops": 500,
    "loyalNeighborTerm": -2,
    "starbaseAboveStarportTerm": -1,
    "citadelTerm": -2,
    "smallPlanetPops": 3000,
    "smallPlanetTerm": -1,
    "strongPlanetPops": 6000,
    "strongPlanetTerm": 1,
    "confirmDays": 300,
    "confirmSpreadDays": 59,
    "pulseDays": 360,
    "joinMaxJumps": 6,
    "joinSpeciesShare": 0.2,
    "joinerTerm": 1.5,
    "joinerTermMax": 3,
    "successCooldownDays": 3600,
    "garrisonHealthDivisor": 10,
    "cooldownDays": 5400,
    "revoltFleetShare": 0.1,
}


def blocks(entries: Any, key: str) -> list[Any]:
    return [value for name, value in entries if name == key and isinstance(value, list)]


def find_values(entries: Any, key: str) -> list[Any]:
    found: list[Any] = []
    for name, value in source.pairs(entries):
        if name == key and isinstance(value, str):
            found.append(source.scalar(value))
        elif isinstance(value, list):
            found += find_values(value, key)
    return found


def first(entries: Any, key: str, default: Any = 0) -> Any:
    values = find_values(entries, key)
    return values[0] if values else default


def approach_row(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    weight = source.named(fields.get("ai_weight", []))
    factors = [value for value in find_values(fields.get("ai_weight", []), "factor")]
    return {
        "id": APPROACH_IDS[fields["name"]],
        "aiWeight": source.scalar(weight.get("base"), 1),
        "aiFactors": factors,
        "amenities": first(block, "planet_amenities_add"),
        "soldierStability": first(block, "job_soldier_stability_add"),
        "soldierTradeUpkeep": first(block, "planet_soldiers_trade_upkeep_add"),
        "upkeepConsumerGoods": first(block, "consumer_goods"),
        "upkeepUnity": max(find_values(block, "unity") or [0]),
    }


def script_value(name: str) -> dict[str, Any]:
    entries = source.parse(SCRIPT_VALUES_FILE)
    block = source.named(entries)[name]
    return {key: source.scalar(value) for key, value in source.named(block).items() if isinstance(value, str)}


def extract_unrest() -> dict[str, Any]:
    situation = source.named(source.parse(SITUATION_FILE))[SITUATION]
    approaches = [approach_row(block) for block in blocks(situation, "approach")]
    low = script_value("revolt_situation_low_stability_factor")
    high = script_value("revolt_situation_high_stability_factor")
    garrison = script_value("revolt_situation_garrison_factor")
    level_two = source.variable("stabilitylevel2")
    level_three = source.variable("stabilitylevel3")
    constants = {
        "startStability": level_two,
        "highStability": level_three,
        "joinStability": level_two + JOIN_STABILITY_MARGIN,
        "lowStabilityFactor": low["mult"],
        "highStabilityFactor": high["mult"],
        "garrisonThreshold": garrison["subtract"],
        "garrisonRound": garrison["round_to"],
        "garrisonDivide": garrison["divide"],
        "garrisonMax": garrison["max"],
        **DOCUMENTED_CONSTANTS,
    }
    return {
        "approaches": output.sorted_rows(approaches),
        "constants": [constants],
    }
