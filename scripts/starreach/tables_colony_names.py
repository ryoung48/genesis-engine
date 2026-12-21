from __future__ import annotations

import re
from functools import lru_cache
from typing import Any

import inline
import renames
import source
import tables_economy
import triggers
from source import cw

LOCALISATION_DIR = source.INSTALL / "localisation" / "english"
LOC_LINE = re.compile(r'^\s*([\w.\-]+):\d*\s*"(.*)"\s*(?:#.*)?$')
LOC_REFERENCE = re.compile(r"\$([\w.\-]+)\$")
LOC_FORMAT = re.compile(r"§.|£\w+£?")
DISTRICT_FILES = {
    "district_city": "common/districts/00_urban_districts.txt",
    "district_hive": "common/districts/00_urban_districts.txt",
    "district_nexus": "common/districts/00_urban_districts.txt",
    "district_generator": "common/districts/02_rural_districts.txt",
    "district_mining": "common/districts/02_rural_districts.txt",
    "district_farming": "common/districts/02_rural_districts.txt",
}
DISTRICT_VARIANTS = {  # urban districts fold into `city` (docs/starreach/economy.md), so the owner clause of each game district's potential picks the rule list
    "city": ["district_city", "district_hive", "district_nexus"],
    "generator": ["district_generator"],
    "mining": ["district_mining"],
    "farming": ["district_farming"],
}
OWNER_SCOPES = {"owner", "owner?"}


@lru_cache(maxsize=1)
def localisation() -> dict[str, str]:
    found: dict[str, str] = {}
    replaced: dict[str, str] = {}
    for path in sorted(LOCALISATION_DIR.rglob("*.yml")):
        target = replaced if "replace" in path.parts else found
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            match = LOC_LINE.match(line)
            if match:
                target[match.group(1)] = match.group(2)
    return found | replaced


def text(key: str, depth: int = 0) -> str | None:
    raw = localisation().get(key)
    if raw is None:
        return None
    if depth < 4:
        raw = LOC_REFERENCE.sub(lambda match: text(match.group(1), depth + 1) or match.group(0), raw)
    return LOC_FORMAT.sub("", raw).replace("§!", "").strip()


def num_zones_leaf(block: Any) -> triggers.Predicate:
    zone = source.named(block).get("type")
    compared = next((item for item in block if item[0] == "value"), None)
    if not isinstance(zone, str) or compared is None or cw.op_of(compared) != ">" or source.scalar(compared[1]) != 0:
        raise triggers.UnknownTrigger("num_zones")
    return triggers.has_zone_leaf([cw.Entry("zone", zone, "=")])


UPGRADED_CAPITAL_TIER = "1"  # every branch of has_upgraded_capital (scripted_triggers/01_scripted_triggers_buildings.txt:1-50) asks capital_tier >= 2; the game counts the colony shelter as tier 1, our capitalTier indexes CAPITAL_MANIFEST from 0


def upgraded_capital_leaf(raw: Any) -> triggers.Predicate:
    upgraded = triggers.comparison("capital-tier", ">=", UPGRADED_CAPITAL_TIER)
    return upgraded if triggers.truthy(raw) else triggers.negation(upgraded)


SCALAR_LEAVES = {
    "is_homeworld": lambda raw, entry_op: triggers.boolean_leaf("is-homeworld", raw),
    "num_owned_planets": lambda raw, entry_op: triggers.comparison("owned-planets", entry_op, raw),
    "has_upgraded_capital": lambda raw, entry_op: upgraded_capital_leaf(raw),
}
BLOCK_LEAVES = {"num_zones": num_zones_leaf}


def compiled(trigger: Any, where: str) -> triggers.Predicate:
    with triggers.leaf_mode(SCALAR_LEAVES, BLOCK_LEAVES):
        predicate, unknown = triggers.compile_condition(trigger)
    if predicate is None:
        raise SystemExit(f"{where}: unknown trigger {unknown}")
    return predicate


def triggered_names(entries: Any) -> list[Any]:
    found: list[Any] = []
    for key, value in source.pairs(entries):
        if key == "inline_script":
            call = inline.inline_call(value)
            if call and call[0].startswith("districts/district_triggered_name"):
                found += triggered_names(inline.expand(call[0], call[1]))
        elif key == "triggered_name":
            found.append(value)
    return found


def name_rules(district: str) -> list[dict[str, Any]]:
    block = source.named(source.parse(DISTRICT_FILES[district]))[district]
    rules = []
    for entry in triggered_names(block):
        fields = source.named(entry)
        key = fields["text"]
        rules.append({"when": compiled(fields.get("trigger", []), f"{district} {key}"), "name": text(key) or key})
    return rules


def owner_clause(district: str) -> triggers.Predicate:
    potential = source.named(source.named(source.parse(DISTRICT_FILES[district]))[district]).get("potential", [])
    scopes = [value for key, value in source.pairs(potential) if key in OWNER_SCOPES]
    scopes += [value for key, raw in source.pairs(potential) if key == "OR" for inner, value in source.pairs(raw) if inner == "AND" for scope, value in source.pairs(value) if scope in OWNER_SCOPES]
    return triggers.disjunction([compiled(scope, f"{district} potential") for scope in scopes]) if scopes else triggers.TRUE


def district_rows() -> list[dict[str, Any]]:
    return [
        {"id": ours, "variants": [{"when": owner_clause(district), "rules": name_rules(district)} for district in districts], "name": text(districts[0]) or ours}
        for ours, districts in DISTRICT_VARIANTS.items()
    ]


def zone_names() -> dict[str, str]:
    return {renames.generic(key): text(key) or renames.generic(key) for key in tables_economy.ZONE_MANIFEST}


def building_names(kept: set[str]) -> dict[str, str]:
    names: dict[str, str] = {}
    for key, _ in source.pairs(source.parse_many("common/buildings")):
        ours = renames.generic(key) if isinstance(key, str) else None
        name = text(key) if ours in kept else None
        if ours is not None and name is not None:
            names.setdefault(ours, name)
    return names


def extract_colony_names(tables: dict[str, dict[str, Any]]) -> dict[str, Any]:
    kept = {row["id"] for row in tables["economy.json"]["buildings"]}
    return {"districts": district_rows(), "zones": zone_names(), "buildings": building_names(kept)}
