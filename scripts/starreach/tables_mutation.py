from __future__ import annotations

from typing import Any

import modifiers
import renames
import source

AUTHORITY_FILE = "common/governments/authorities/00_authorities.txt"
FLAG = "bio_mutation"
TABLE = "mutation"


def trigger_text(block: Any) -> dict[str, Any]:
    return source.named(source.named(block).get("trigger", []))


def has_flag(block: Any) -> bool:
    return trigger_text(block).get("has_country_flag") == FLAG


def evopred_of(block: Any) -> bool:
    fields = trigger_text(block)
    if fields.get("has_origin") == "origin_evolutionary_predators":
        return True
    return False


def nomadic_of(block: Any) -> str:
    value = trigger_text(block).get("is_nomadic")
    return {"yes": "yes", "no": "no"}.get(value, "any")


def swap_rows(authority: str, block: Any) -> list[dict[str, Any]]:
    rows = []
    for name, swap in block:
        if name != "advanced_authority_swap" or not isinstance(swap, list) or not has_flag(swap):
            continue
        evopred = evopred_of(swap)
        nomadic = nomadic_of(swap)
        ident = f"{renames.AUTHORITIES[authority]}-{'evopred' if evopred else 'mutation'}-{nomadic}"
        fields = source.named(swap)
        rows.append(
            {
                "authority": renames.AUTHORITIES[authority],
                "evopred": evopred,
                "nomadic": nomadic,
                "modifiers": modifiers.map_modifiers(fields.get("modifier", []), TABLE, ident),
            }
        )
    return rows


def extract_mutation() -> dict[str, Any]:
    rows: list[dict[str, Any]] = []
    for key, block in source.parse(AUTHORITY_FILE):
        if isinstance(block, list) and key.startswith("auth_"):
            rows += swap_rows(key, block)
    return {"swaps": sorted(rows, key=lambda row: (row["authority"], row["evopred"], row["nomadic"]))}
