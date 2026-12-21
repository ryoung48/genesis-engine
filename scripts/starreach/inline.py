from __future__ import annotations

import re
from typing import Any

import source

JOB_KEY = re.compile(r"^job_(\w+)_add$")
NEGATED_FLAG = re.compile(r"^\w+_(is_\w+|are_\w+)$")
PLAIN_TRIGGERS = ([("NOT", [("has_modifier", "wooden_planet")])],)
TRIGGERED_BLOCKS = ("triggered_planet_modifier", "triggered_district_planet_modifier", "planet_modifier", "modifier")


def expand(name: str, params: dict[str, str]) -> Any:
    from clausewitz import parse_text, resolve_variables

    path = source.COMMON / "inline_scripts" / f"{name.strip(chr(34))}.txt"
    text = path.read_text(encoding="utf-8-sig")
    for key, value in params.items():
        text = text.replace(f"${key}$", str(value))
    return resolve_variables(parse_text(text), source.global_variables())


def inline_call(block: Any) -> tuple[str, dict[str, str]] | None:
    if isinstance(block, str):
        return block.strip(chr(34)), {}
    fields = source.named(block)
    script = fields.get("script")
    if not isinstance(script, str):
        return None
    return script, {k: v for k, v in fields.items() if isinstance(v, str) and k != "script"}


def first_jobs(entries: Any, wanted: set[str], found: dict[str, float]) -> None:
    seen: set[str] = set()
    for key, value in (item for item in entries if isinstance(item, tuple)):
        if key == "inline_script":
            call = inline_call(value)
            if call:
                first_jobs(expand(call[0], call[1]), wanted, found)
        elif key in TRIGGERED_BLOCKS and isinstance(value, list):
            take_jobs(value, wanted, seen, found)


def take_jobs(block: Any, wanted: set[str], seen: set[str], found: dict[str, float]) -> None:
    for inner, amount in (item for item in block if isinstance(item, tuple)):
        if inner == "modifier" and isinstance(amount, list):
            take_jobs(amount, wanted, seen, found)
            continue
        match = JOB_KEY.match(inner) if isinstance(inner, str) else None
        if match and match.group(1) in wanted and match.group(1) not in seen and isinstance(amount, str):
            seen.add(match.group(1))
            found[match.group(1)] = found.get(match.group(1), 0) + source.scalar(amount)


def jobs_of(block: Any, wanted: set[str]) -> dict[str, float]:
    found: dict[str, float] = {}
    first_jobs(block, wanted, found)
    return found


def cost_of(block: Any) -> dict[str, float]:
    result: dict[str, float] = {}
    for key, value in (item for item in block if isinstance(item, tuple)):
        if key == "inline_script":
            call = inline_call(value)
            if call and "COST" in call[1]:
                result["minerals"] = source.scalar(call[1]["COST"])
        elif key == "cost" and isinstance(value, list) and plain_block(value):
            for resource, amount in (item for item in value if isinstance(item, tuple)):
                if isinstance(amount, str) and resource != "mult":
                    value = source.scalar(amount)
                    if not isinstance(value, (int, float)):
                        raise SystemExit(f"non-numeric cost {resource} = {amount}")
                    result[resource] = result.get(resource, 0) + value
    return result


def plain_amounts(block: Any, name: str) -> dict[str, float]:
    result: dict[str, float] = {}
    for key, value in (item for item in block if isinstance(item, tuple)):
        if key != name or not isinstance(value, list):
            continue
        if not plain_block(value):
            continue
        for resource, amount in (item for item in value if isinstance(item, tuple)):
            if isinstance(amount, str) and resource not in ("trigger", "mult"):
                result[resource] = result.get(resource, 0) + source.scalar(amount)
    return result


def plain_block(block: Any) -> bool:
    pairs = [item for item in block if isinstance(item, tuple)]
    return all(inner != "trigger" or plain_trigger(sub) for inner, sub in pairs)


def plain_trigger(trigger: Any) -> bool:
    if trigger in PLAIN_TRIGGERS:
        return True
    pairs = [item for item in trigger if isinstance(item, tuple)]
    return bool(pairs) and all(plain_term(name, value) for name, value in pairs)


def plain_term(name: str, value: Any) -> bool:
    if value == "no":
        return bool(NEGATED_FLAG.match(name)) or name == "is_nomadic"
    return name == "NOT" and isinstance(value, list) and len(value) == 1 and value[0][0] in ("has_origin", "has_modifier")


PLAIN_AMENITY_POTENTIALS = ([("always", "yes")], [("owner?", [("NOT", [("has_valid_civic", "civic_dystopian_society")])])])
