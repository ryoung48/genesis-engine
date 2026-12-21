from __future__ import annotations

from collections import Counter
from typing import Any

import output
import source
import tables_unrest

ANOMALY_FILES = (
    "common/anomalies/00_anomaly_categories.txt",
    "common/anomalies/01_anomaly_categories.txt",
    "common/anomalies/02_anomaly_categories.txt",
)
SITE_DIR = "common/archaeological_site_types"
MAX_LEVEL = 10
DOCUMENTED_CONSTANTS = {
    "specialStarMult": 3,
    "failBase": 0.10,
    "archaeologyChance": 0.005,
    "clueOneScore": 6,
    "clueTwoScore": 11,
    "firstContactLevel": 3,
    "finalStageLevelBonus": 3,
    "levelTierBonus": 2,
    "rewardMonthsMin": 3,
    "rewardMonthsMax": 12,
    "techShareMin": 0.10,
    "techShareMax": 0.40,
    "modifierYears": 10,
    "modifierMin": 0.05,
    "modifierMax": 0.20,
    "incomeFloor": 10,
    "shipAlloyMonths": 12,
    "leaderLevelMin": 2,
    "leaderLevelMax": 4,
    "ethicStep": 0.5,
    "ethicFloor": 0.1,
    "riskAverseLossMult": 2,
    "valueTechMonths": 24,
    "valueDepositMonths": 24,
    "valueBlockerMonths": 12,
    "valueShipMonths": 12,
    "valueLeaderMonths": 18,
    "daysPerYear": 360,
}


def anomaly_level_rows() -> list[dict[str, Any]]:
    counts: Counter[int] = Counter()
    for path in ANOMALY_FILES:
        for key, block in source.parse(path):
            level = tables_unrest.first(block, "level", None) if isinstance(block, list) else None
            if isinstance(key, str) and isinstance(level, int):
                counts[level] += 1
    return [{"id": level, "weight": counts.get(level, 0)} for level in range(1, MAX_LEVEL + 1)]


def research_day_rows() -> list[dict[str, Any]]:
    days = source.define("SCIENCE_SHIP_ANOMALY_RESEARCH_DAYS")
    middle = len(days) // 2
    return [{"id": middle - index, "days": value} for index, value in enumerate(days)]


def interval_midpoint(value: Any) -> float:
    if isinstance(value, list):
        fields = source.named(value)
        return (source.scalar(fields["min"]) + source.scalar(fields["max"])) / 2
    return source.scalar(value)


def stage_difficulty(stage: Any) -> float:
    values = [value for key, value in stage if key == "difficulty"]
    return interval_midpoint(values[0])


def site_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse_many(SITE_DIR):
        if not isinstance(block, list) or key == "random":
            continue
        stages = tables_unrest.blocks(block, "stage")
        if not stages or any(not [v for k, v in stage if k == "difficulty"] for stage in stages):
            continue
        rows.append([stage_difficulty(stage) for stage in stages])
    return [{"id": f"site-{index + 1:03d}", "stages": len(row), "difficulties": row} for index, row in enumerate(rows)]


def extract_events() -> dict[str, Any]:
    constants = {
        "spawnChance": source.define("ANOMALY_SPAWN_CHANCE"),
        "spawnIncrement": source.define("ANOMALY_SPAWN_CHANCE_INCREMENT"),
        "successExperience": source.define("LEADER_SCIENTIST_SUCCESSFUL_ANOMALY_RESEARCH_EXPERIENCE"),
        "stageExperience": source.define("LEADER_SCIENTIST_COMPLETED_ARCHAEOLOGICAL_SITE_STAGE_EXPERIENCE"),
        "diceMin": source.define("ARCHAEOLOGICAL_SITE_DICE_ROLL_MIN"),
        "diceMax": source.define("ARCHAEOLOGICAL_SITE_DICE_ROLL_MAX"),
        "digScore": source.define("ARCHAEOLOGICAL_SITE_DISCOVERY_SCORE"),
        "digDays": source.define("ARCHAEOLOGICAL_SITE_DISCOVERY_DAYS"),
        "contactDiceMin": source.define("FIRST_CONTACT_DICE_ROLL_MIN"),
        "contactDiceMax": source.define("FIRST_CONTACT_DICE_ROLL_MAX"),
        "contactScore": source.define("FIRST_CONTACT_DISCOVERY_SCORE"),
        "contactDays": source.define("FIRST_CONTACT_DISCOVERY_DAYS_AI"),
        "insightOneScore": source.define("FIRST_CONTACT_LOWER_INSIGHT_SCORE"),
        "insightTwoScore": source.define("FIRST_CONTACT_HIGHER_INSIGHT_SCORE"),
        "insightOneReward": source.define("FIRST_CONTACT_LOWER_INSIGHT_REWARD"),
        "insightTwoReward": source.define("FIRST_CONTACT_HIGHER_INSIGHT_REWARD"),
    }
    constants.update(DOCUMENTED_CONSTANTS)
    return {
        "anomalyLevels": anomaly_level_rows(),
        "researchDays": research_day_rows(),
        "sites": site_rows(),
        "constants": [constants],
    }
