from __future__ import annotations

import re
from typing import Any

import modifiers
import report
import inline
import source
import triggers

TABLE = "leader-traits"
CLASS_BLOCKS = {
    "commander": {"modifiers": ("fleet_modifier", "modifier", "army_modifier"), "planet": ("planet_modifier",), "sector": ("sector_modifier",)},
    "official": {"modifiers": ("planet_modifier",), "planet": ("planet_modifier",), "sector": ("sector_modifier",)},
    "scientist": {"modifiers": ("modifier",), "planet": ("planet_modifier",), "sector": ("sector_modifier",)},
}
EXPANDED_SCRIPTS = ("traits/", "paragon/leader_resource")
CATEGORY_AREAS = modifiers.RESEARCH_CATEGORY_AREAS
CATEGORY_SPEED = re.compile(r"category_(\w+)_research_speed_mult")


def map_block(block: Any, row_id: str) -> list[dict[str, Any]]:
    rest = []
    categories: dict[str, float] = {}
    for key, raw in source.pairs(block):
        match = CATEGORY_SPEED.fullmatch(key)
        if match and match.group(1) in CATEGORY_AREAS and isinstance(raw, str):
            area = CATEGORY_AREAS[match.group(1)]
            categories[f"research-speed:{area}"] = categories.get(f"research-speed:{area}", 0) + source.scalar(raw)
        else:
            rest.append((key, raw))
    mapped = modifiers.map_modifiers(rest, TABLE, row_id)
    return mapped + [{"key": key, "value": round(value, 6)} for key, value in categories.items()]


def merge(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    total: dict[str, float] = {}
    for entry in entries:
        total[entry["key"]] = round(total.get(entry["key"], 0) + entry["value"], 6)
    return [{"key": key, "value": value} for key, value in total.items() if value != 0]


def group(fixed: list[dict[str, Any]], triggered: list[dict[str, Any]]) -> dict[str, Any]:
    return {"fixed": merge(fixed), "triggered": triggered}


def empty_group() -> dict[str, Any]:
    return {"fixed": [], "triggered": []}


def triggered_entries(fields_blocks: list[Any], row_id: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    fixed: list[dict[str, Any]] = []
    triggered: list[dict[str, Any]] = []
    for block in fields_blocks:
        potential = [item for item in source.pairs(block) if item[0] == "potential"]
        body = [item for item in source.pairs(block) if item[0] not in ("potential", "mult")]
        scale = next((source.scalar(item[1]) for item in source.pairs(block) if item[0] == "mult"), 1)
        if not isinstance(scale, (int, float)):
            report.unmapped_modifier(TABLE, row_id, f"mult {scale}")
            continue
        mapped = [{"key": entry["key"], "value": round(entry["value"] * scale, 6)} for entry in map_block(body, row_id)]
        mapped = merge(mapped)
        if not mapped:
            continue
        if not potential:
            fixed += mapped
            continue
        predicate, unknown = triggers.compile_condition(potential[0][1])
        if predicate is None:
            report.unmapped_modifier(TABLE, row_id, f"triggered condition {unknown}")
        elif triggers.is_const(predicate, True):
            fixed += mapped
        elif not triggers.is_const(predicate, False):
            triggered.append({"when": predicate, "modifiers": mapped})
    return fixed, triggered


def named_blocks(block: Any, names: tuple[str, ...]) -> list[Any]:
    return [raw for key, raw in source.pairs(block) if key in names and isinstance(raw, list)]


def build_group(block: Any, plain: tuple[str, ...], row_id: str) -> dict[str, Any]:
    fixed_blocks = named_blocks(block, plain)
    triggered_blocks = named_blocks(block, tuple(f"triggered_{name}" for name in plain))
    fixed: list[dict[str, Any]] = []
    for raw in fixed_blocks:
        fixed += map_block(raw, row_id)
    extra_fixed, triggered = triggered_entries(triggered_blocks, row_id)
    return group(fixed + extra_fixed, triggered)


def blank(value: dict[str, Any]) -> bool:
    return not value["fixed"] and not value["triggered"]


def expand_inline(block: Any) -> list[Any]:
    entries: list[Any] = []
    for item in source.pairs(block):
        call = inline.inline_call(item[1]) if item[0] == "inline_script" else None
        if call and call[0].startswith(EXPANDED_SCRIPTS):
            entries.extend(source.pairs(inline.expand(call[0], call[1])))
        else:
            entries.append(item)
    return entries


def trait_effects(block: Any, classes: list[str], row_id: str) -> dict[str, Any]:
    block = expand_inline(block)
    effects = []
    for name in classes:
        spec = CLASS_BLOCKS[name]
        planet = build_group(block, spec["modifiers"], row_id)
        governing = planet if name == "official" else build_group(block, spec["planet"], row_id)
        sector = build_group(block, spec["sector"], row_id)
        if not all(blank(entry) for entry in (planet, governing, sector)):
            effects.append({"class": name, "modifiers": planet, "planet": governing, "sector": sector})
    return {
        "self": build_group(block, ("self_modifier",), row_id),
        "council": build_group(block, ("councilor_modifier",), row_id),
        "effects": effects,
    }
