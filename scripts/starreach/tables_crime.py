from __future__ import annotations

from typing import Any

import source

DEFINES = {
    "popCrime": "POP_CRIME",
    "minCrime": "MIN_PLANET_CRIME",
    "highCrime": "HIGH_PLANET_CRIME",
    "maxCrime": "MAX_PLANET_CRIME",
    "aiThreshold": "AI_CRIME_REDUCTION_THRESHOLD",
    "aiScoreMult": "AI_CRIME_REDUCTION_SCORE_MULT",
}
DOCUMENTED_CONSTANTS = {
    "appearWeight": 25,
    "disappearWeight": 25,
    "idleWeight": 50,
    "appearMinCrime": 30,
    "disappearMaxCrime": 10,
    "weightDoubleCrime": [50, 70, 90],
    "weightDoubleEnforcers": [200, 300, 400],
    "cooldownDays": 3600,
    "incidentDays": 3600,
    "anticrimeEnforcerCrime": -10,
    "aiBuildCrime": 30,
    "aiJobIncreaseCrime": 25,
    "aiJobReduceCrime": 1,
    "aiJobIncrease": 10,
    "aiJobReduce": 1,
}
AI_BUILDINGS = [
    {"empire": "regular", "building": "precinct-house", "planetLimit": 3, "blockedBy": ["hall-judgment"]},
    {"empire": "regular", "building": "state-academy", "planetLimit": 3, "blockedBy": ["center-of-guidance"]},
    {"empire": "gestalt", "building": "sentinel-posts", "planetLimit": 0, "blockedBy": []},
]
UNDERWORLD = {"regular": "criminal-underworld", "hive": "drone-deviancy", "machine": "drone-corruption"}
INCIDENT_ROWS = [
    {"empire": "regular", "modifier": "bribed-officials", "weight": 10, "replaces": ""},
    {"empire": "regular", "modifier": "substance-abuse", "weight": 10, "replaces": ""},
    {"empire": "regular", "modifier": "smuggler-activity", "weight": 10, "replaces": ""},
    {"empire": "regular", "modifier": "crime-wave", "weight": 10, "replaces": ""},
    {"empire": "regular", "modifier": "crime-boss-arrested", "weight": 10, "replaces": ""},
    {"empire": "regular", "modifier": "gang-wars", "weight": 10, "replaces": "criminal-underworld"},
    {"empire": "regular", "modifier": "drug-trade-center", "weight": 10, "replaces": "criminal-underworld"},
    {"empire": "regular", "modifier": "mob-rule", "weight": 10, "replaces": "criminal-underworld"},
    {"empire": "hive", "modifier": "deviant-interference", "weight": 10, "replaces": ""},
    {"empire": "hive", "modifier": "ringleader-killed", "weight": 5, "replaces": ""},
    {"empire": "machine", "modifier": "drone-signal-interference", "weight": 10, "replaces": ""},
    {"empire": "machine", "modifier": "corrupt-network-terminated", "weight": 5, "replaces": ""},
]
IDLE_WEIGHTS = {"regular": 320, "hive": 210, "machine": 210}
MIN_CRIME_BY_MODIFIER = {"gang-wars": 50, "drug-trade-center": 50, "mob-rule": 50}


def extract_crime() -> dict[str, Any]:
    constants = {name: source.scalar(source.define(define)) for name, define in DEFINES.items()}
    constants.update(DOCUMENTED_CONSTANTS)
    incidents = [{**row, "minCrime": MIN_CRIME_BY_MODIFIER.get(row["modifier"], 0)} for row in INCIDENT_ROWS]
    idle = [{"empire": empire, "weight": weight} for empire, weight in IDLE_WEIGHTS.items()]
    underworld = [{"empire": empire, "modifier": modifier} for empire, modifier in UNDERWORLD.items()]
    return {"constants": [constants], "incidents": incidents, "idle": idle, "underworld": underworld, "aiBuildings": AI_BUILDINGS}
