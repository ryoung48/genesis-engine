from __future__ import annotations

from typing import Any

import report
import source
import triggers

WEIGHT_KEYS = {"base", "weight", "factor", "add", "mult"}


def modifier_block(block: Any, table: str) -> dict[str, Any] | None:
    fields: dict[str, Any] = {}
    conditions = []
    for item in block:
        key, raw = item
        if key in ("factor", "weight", "mult") and isinstance(raw, str):
            fields["factor"] = source.scalar(raw)
        elif key == "add" and isinstance(raw, str):
            fields["add"] = source.scalar(raw)
        else:
            conditions.append(item)
    predicate, unknown = triggers.compile_condition(conditions)
    if predicate is None:
        report.drop_weight_modifier(table, unknown or "?")
        return None
    if triggers.is_const(predicate, False):
        return None
    return {**fields, "when": predicate}


def lowers(block: Any) -> bool:
    for key, raw in source.pairs(block):
        value = source.scalar(raw) if isinstance(raw, str) else None
        if not isinstance(value, (int, float)) or isinstance(value, bool):
            continue
        if (key in ("factor", "weight", "mult") and value < 1) or (key == "add" and value < 0):
            return True
    return False


def compile_weight(block: Any, table: str, default_base: float = 0, guarded_row: str | None = None) -> dict[str, Any]:
    if isinstance(block, str):
        return {"base": source.scalar(block), "modifiers": []}
    base = default_base
    modifiers = []
    unguarded = False
    for item in source.pairs(block):
        key, raw = item
        if key in ("base", "weight") and isinstance(raw, str):
            base = source.scalar(raw)
        elif key == "modifier" and isinstance(raw, list):
            dropped = sum(report.DROPPED_WEIGHT_MODIFIERS.values())
            compiled = modifier_block(raw, table)
            if compiled is not None:
                modifiers.append(compiled)
            elif sum(report.DROPPED_WEIGHT_MODIFIERS.values()) > dropped and lowers(raw):
                unguarded = True
    if unguarded and guarded_row is not None:
        report.zero_weight(table, guarded_row)
        return {"base": 0, "modifiers": []}
    return {"base": base, "modifiers": modifiers}


def compile_row_condition(block: Any, table: str, row: str, field: str) -> dict[str, Any] | None:
    predicate, unknown = triggers.compile_condition(block)
    if predicate is None:
        report.drop_row(table, row, field, unknown or "?")
    return predicate


def fixed_or_range(raw: Any) -> dict[str, Any]:
    if isinstance(raw, str):
        value = source.scalar(raw)
        return {"min": value, "max": value}
    fields = source.named(raw)
    return {"min": source.scalar(fields.get("min")), "max": source.scalar(fields.get("max"))}

