from __future__ import annotations

import os
import sys
from functools import lru_cache
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import clausewitz as cw  # noqa: E402

DEFAULT_INSTALL = r"C:\Program Files (x86)\Steam\steamapps\common\Stellaris"
INSTALL = Path(os.environ.get("STELLARIS_DIR", DEFAULT_INSTALL))
COMMON = INSTALL / "common"
MAP = INSTALL / "map"
REPO_ROOT = Path(__file__).resolve().parents[2]
OUTPUT_DIR = REPO_ROOT / "src" / "model" / "starreach" / "tables" / "generated"


@lru_cache(maxsize=1)
def global_variables() -> dict[str, str]:
    return cw.load_variables(COMMON / "scripted_variables")


@lru_cache(maxsize=None)
def parse(relative: str) -> cw.Entries:
    return cw.parse_file_resolved(INSTALL / relative, global_variables())


def parse_many(relative_dir: str, pattern: str = "*.txt") -> cw.Entries:
    entries: cw.Entries = []
    directory = INSTALL / relative_dir
    for path in sorted(directory.glob(pattern)):
        entries.extend(parse(str(path.relative_to(INSTALL))))
    return entries


def named(entries: cw.Entries) -> dict[str, Any]:
    return {key: value for key, value in entries if isinstance(key, str)}


def scalar(value: Any, default: Any = None) -> Any:
    if value is None:
        return default
    if isinstance(value, str):
        return number(value)
    return value


def number(text: str) -> Any:
    lowered = text.lower()
    if lowered == "yes":
        return True
    if lowered == "no":
        return False
    try:
        parsed = float(text)
    except ValueError:
        return text
    return int(parsed) if parsed == int(parsed) and "." not in text else parsed


def pairs(value: Any) -> cw.Entries:
    return value if isinstance(value, list) and all(isinstance(item, tuple) for item in value) else []


def flatten_defines(entries: cw.Entries, into: dict[str, Any]) -> dict[str, Any]:
    for key, value in entries:
        if isinstance(value, list) and value and all(isinstance(item, tuple) for item in value):
            flatten_defines(value, into)
        elif isinstance(key, str) and isinstance(value, str):
            into[key] = number(value)
        elif isinstance(key, str) and isinstance(value, list):
            into[key] = [number(item) if isinstance(item, str) else item for item in value]
    return into


@lru_cache(maxsize=1)
def defines() -> dict[str, Any]:
    result: dict[str, Any] = {}
    for path in sorted((COMMON / "defines").glob("*.txt")):
        flatten_defines(parse(str(path.relative_to(INSTALL))), result)
    return result


def define(name: str) -> Any:
    return defines()[name]


def define_matching(prefixes: tuple[str, ...]) -> dict[str, Any]:
    return {key: value for key, value in defines().items() if key.startswith(prefixes)}


def variable(name: str) -> Any:
    return number(global_variables()[name])


def file_variable(relative: str, name: str) -> Any:
    entries = parse_raw(relative)
    return number(cw.collect_variables(entries, global_variables())[name])


def parse_raw(relative: str) -> cw.Entries:
    return cw.parse_file(INSTALL / relative)
