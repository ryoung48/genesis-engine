from __future__ import annotations

import json
import re
from typing import Any

import report
import source


def camel(name: str) -> str:
    parts = name.lower().split("_")
    return parts[0] + "".join(part.capitalize() for part in parts[1:])


def camel_keys(entries: Any) -> dict[str, Any]:
    return {camel(key): value for key, value in source.named(entries).items() if isinstance(value, str)}


def numeric_fields(entries: Any) -> dict[str, Any]:
    return {camel(key): source.scalar(value) for key, value in source.named(entries).items() if isinstance(value, str)}


def sorted_rows(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(rows, key=lambda row: row["id"])


def write_json(name: str, data: dict[str, Any]) -> None:
    source.OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, indent=1, ensure_ascii=False)
    (source.OUTPUT_DIR / name).write_text(text + "\n", encoding="utf-8", newline="\n")
    report.count_rows(name, row_count(data))


def row_count(data: dict[str, Any]) -> int:
    return sum(len(value) for value in data.values() if isinstance(value, list))


def leaked_names(data: Any, pattern: re.Pattern[str]) -> list[str]:
    found: list[str] = []
    if isinstance(data, dict):
        for key, value in data.items():
            found += leaked_names(value, pattern) + ([key] if pattern.match(key) else [])
    elif isinstance(data, list):
        for value in data:
            found += leaked_names(value, pattern)
    elif isinstance(data, str) and pattern.match(data):
        found.append(data)
    return found
