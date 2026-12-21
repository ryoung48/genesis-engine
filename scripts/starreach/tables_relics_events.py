from __future__ import annotations

import re
from functools import lru_cache

import source

EVENT_DIR = "events"
RELIC_IDS = {
    "r_dragon_trophy": "titan-hide",
    "r_omnicodex": "omni-ledger",
    "r_ancient_sword": "elder-blade",
    "r_severed_head": "mummified-crown",
    "r_odryskan_crystal": "prism-heart",
    "r_galaxy": "orrery-core",
}


def strip_comments(text: str) -> str:
    return re.sub(r"#.*", "", text)


def top_blocks(text: str) -> list[tuple[str, str]]:
    found: list[tuple[str, str]] = []
    start = re.compile(r"^([A-Za-z_0-9.]+)\s*=\s*\{", re.M)
    position = 0
    while True:
        match = start.search(text, position)
        if match is None:
            return found
        depth = 1
        end = match.end()
        while depth > 0 and end < len(text):
            depth += (text[end] == "{") - (text[end] == "}")
            end += 1
        found.append((match.group(1), text[match.end():end - 1]))
        position = end


@lru_cache(maxsize=1)
def events() -> dict[str, str]:
    found: dict[str, str] = {}
    for path in sorted((source.INSTALL / EVENT_DIR).glob("*.txt")):
        for key, body in top_blocks(strip_comments(path.read_text(encoding="utf-8-sig", errors="ignore"))):
            if key.endswith("_event") or key == "event":
                match = re.search(r'\bid\s*=\s*"?([A-Za-z_0-9.]+)', body)
                if match:
                    found[match.group(1)] = body
    return found
