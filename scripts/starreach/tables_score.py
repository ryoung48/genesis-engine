from __future__ import annotations

from typing import Any

import output
import source

DEFINES = (
    "VICTORY_YEAR_DEFAULT", "VICTORY_YEAR_MAX", "VICTORY_YEAR_MIN",
    "SCORE_NO_ECONOMY", "SCORE_ECONOMIC_POWER", "SCORE_TECH_POWER", "SCORE_MILITARY_POWER", "SCORE_POPS", "SCORE_PLANETS", "SCORE_SYSTEMS",
    "SCORE_SUBJECTS", "SCORE_FEDERATION_MEMBERS", "SCORE_CRISIS_KILLS",
)


def extract_score() -> dict[str, Any]:
    return {"constants": [{output.camel(name): source.define(name) for name in DEFINES}]}
