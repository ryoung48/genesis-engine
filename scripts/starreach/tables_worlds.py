from __future__ import annotations

from functools import lru_cache
from typing import Any

import modifiers
import output
import renames
import report
import source
import weights

FEATURE_FILE = "common/planet_modifiers/00_planet_modifiers.txt"
PLAN_ROW_KEYS = ("potential",)


@lru_cache(maxsize=1)
def static_modifiers() -> dict[str, Any]:
    return source.named(source.parse_many("common/static_modifiers"))


def feature_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    if fields.get("is_null") == "yes":
        row_id = "none"
    elif key in renames.FEATURES:
        row_id = renames.FEATURES[key]
    else:
        report.exclude_row("planet-features", key, "event, origin or DLC story only")
        return None
    static = static_modifiers().get(fields.get("modifier", ""), [])
    return {
        "id": row_id,
        "isNull": row_id == "none",
        "weight": weights.compile_weight(fields.get("spawn_chance", []), "planet-features"),
        "modifiers": modifiers.map_modifiers(static, "planet-features", row_id),
    }


def candidate_rows() -> list[dict[str, Any]]:
    return [{"id": ours, "isNull": False, "weight": {"base": 0, "modifiers": []}, "modifiers": []} for ours in renames.CANDIDATE_MODIFIERS.values()]


def extract_worlds() -> dict[str, Any]:
    rows = candidate_rows()
    for key, block in source.parse(FEATURE_FILE):
        if key.startswith("pm_") and isinstance(block, list):
            row = feature_row(key, block)
            if row is not None:
                rows.append(row)
    constants = {"featureMax": 3, "candidates": [{"modifier": name, "feature": ours} for name, ours in renames.CANDIDATE_MODIFIERS.items()]}
    return {"features": output.sorted_rows(rows), "constants": [constants]}
