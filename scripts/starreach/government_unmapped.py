from __future__ import annotations

import json
from typing import Any

import modifiers
import renames
import source
import tables_government


def extra_effects(block: Any) -> list[dict[str, Any]]:
    entries = []
    for key, raw in source.pairs(block):
        if not isinstance(raw, str) or modifiers.is_noise(key) or modifiers.lookup(key) or key in modifiers.SOCIETY_MODIFIERS:
            continue
        value = source.scalar(raw)
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            entries.append({"key": key, "value": value})
    return entries


def condition_name(trigger: Any) -> str:
    labels = []
    for key, value in source.pairs(trigger):
        if key == "host_has_dlc":
            labels.append(value)
        elif key.startswith("has_") and key.endswith("_dlc"):
            labels.append(key[4:-4].replace("_", " ").title())
        else:
            label = key.removeprefix("is_").replace("_", " ")
            labels.append(("Non-" if value == "no" else "") + label)
    return ", ".join(labels)


def extract() -> dict[str, list[dict[str, Any]]]:
    result = {}
    files = {
        "authority": [tables_government.AUTHORITY_FILE],
        "ethic": [tables_government.ETHIC_FILE],
        "origin": [tables_government.ORIGIN_FILE],
        "civic": [*tables_government.CIVIC_FILES, tables_government.SOVEREIGN_FILE],
    }
    for kind, paths in files.items():
        table = "authorities" if kind == "authority" else kind + "s"
        data = json.loads((source.OUTPUT_DIR / (table + ".json")).read_text(encoding="utf8"))
        included = {row["id"] for row in data[table]}
        for path in paths:
            for key, block in source.parse(path):
                if not isinstance(block, list):
                    continue
                row = renames.AUTHORITIES.get(key) if kind == "authority" else renames.ethic_id(key) if kind == "ethic" else renames.generic(key)
                if row not in included:
                    continue
                fields = source.named(block)
                entries = extra_effects(fields.get("country_modifier" if kind in ("ethic", "authority") else "modifier", []))
                if kind == "civic":
                    for field, value in source.pairs(block):
                        if field != "swap_type":
                            continue
                        swap = source.named(value)
                        for entry in extra_effects(swap.get("modifier", [])):
                            entries.append({**entry, "condition": condition_name(swap.get("trigger", []))})
                if entries:
                    result[f"{kind}:{row}"] = entries
    return result


def write() -> None:
    path = source.OUTPUT_DIR.parent / "text" / "government-unmapped.json"
    path.write_text(json.dumps(extract(), indent=1, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf8", newline="\n")


if __name__ == "__main__":
    write()
