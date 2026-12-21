from __future__ import annotations

from typing import Any

import report
import triggers

CONDITION_FIELDS = ("potential", "possible", "when")
MODIFIER_LISTS = ("modifiers",)


def prune_conditions(data: Any, alive: dict[str, set[str]], context: str) -> Any:
    if isinstance(data, list):
        kept = [prune_conditions(item, alive, context) for item in data]
        return [item for item in kept if item is not None]
    if not isinstance(data, dict):
        return data
    row_context = data.get("id", context)
    cleaned: dict[str, Any] = {}
    for key, value in data.items():
        if key in CONDITION_FIELDS and isinstance(value, dict) and "op" in value:
            value = triggers.simplify(value, alive)
        cleaned[key] = prune_conditions(value, alive, row_context)
    if "when" in cleaned and triggers.is_const(cleaned["when"], False):
        return None
    for field in ("potential", "possible"):
        if field in cleaned and triggers.is_const(cleaned[field], False):
            report.exclude_row(context, str(row_context), f"{field} is false after pruning references to dropped rows")
            return None
    return cleaned


def alive_references(tables: dict[str, dict[str, Any]]) -> dict[str, set[str]]:
    def ids(file_name: str, section: str) -> set[str]:
        return {row["id"] for row in tables.get(file_name, {}).get(section, [])}

    alive = {
        "has-civic": ids("civics.json", "civics"),
        "has-origin": ids("origins.json", "origins"),
        "has-deposit": ids("deposits.json", "deposits") | ids("blockers.json", "blockers"),
        "has-tradition": ids("traditions.json", "traditions")
        | {tree[key] for tree in tables.get("traditions.json", {}).get("trees", []) for key in ("adoptId", "finishId")},
        "has-ascension-perk": ids("traditions.json", "perks"),
    }
    if "technology.json" in tables:
        alive["has-technology"] = ids("technology.json", "techs")
    return alive
