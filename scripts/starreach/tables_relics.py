from __future__ import annotations

import re
from collections import Counter
from typing import Any

import modifiers
import output
import renames
import report
import source
import story_effects
import tables_archaeology
import tables_policies
import tables_relics_events
import triggers

RELIC_FILES = ("common/relics/relics.txt", "common/relics/grand_archive_relics.txt")
ARTIFACT_FILE = "common/artifact_actions/artifact_actions.txt"
SITE_EVENT_FILES = ("events/ancient_relics_arcsite_events_1.txt", "events/ancient_relics_arcsite_events_2.txt")
COOLDOWN_MODIFIER = "relic_activation_cooldown"
DEFAULT_WEIGHT = 100
ARTIFACT_RESOURCE = "minor_artifacts"
STORED_RESOURCE_MAX = ("common/strategic_resources/00_strategic_resources.txt", ARTIFACT_RESOURCE)
GUARDIAN_SOURCES = {"r_dragon_trophy": "guardians-dragon"}
OUT_OF_SCOPE = {
    "r_celestial_tear": "Astral Planes",
    "r_daedalus_seal": "Astral Planes",
    "r_ever_spinning_top": "Astral Planes",
    "r_infinity_root": "Astral Planes",
    "r_plasmic_core": "Astral Planes",
    "r_time_crystal": "Astral Planes",
    "r_continuum": "Astral Planes",
    "r_eternal_throne": "Astral Planes",
    "r_the_tempest_invocator": "Cosmic Storms",
    "r_weather_manipulator": "Cosmic Storms",
}
RELIC_ID_OVERRIDES = tables_relics_events.RELIC_IDS
COST_RESOURCES = {"unity": "unity", "energy": "energy", "food": "food", "minerals": "minerals", "alloys": "alloys"}
ARTIFACT_IDS = {
    "artifact_proclaim_religious_finding": "proclaim-faith",
    "artifact_proclaim_superiority": "proclaim-superiority",
    "artifact_celebrate_diversity": "celebrate-diversity",
    "artifact_sell_collector": "sell-to-collector",
}
DOCUMENTED_CONSTANTS = {"stealBase": 10, "stealNothing": 100, "stealDespoilerFactor": 15}


def strip_comments(text: str) -> str:
    return tables_relics_events.strip_comments(text)


def artifact_payout() -> int:
    amounts: Counter[int] = Counter()
    for file in SITE_EVENT_FILES:
        text = (source.INSTALL / file).read_text(encoding="utf-8-sig", errors="ignore")
        for amount in re.findall(r"add_resource\s*=\s*\{\s*minor_artifacts\s*=\s*(\d+)\s*\}", text):
            amounts[int(amount)] += 1
    return amounts.most_common(1)[0][0]


def stock_cap() -> int:
    file, key = STORED_RESOURCE_MAX
    return source.scalar(source.named(source.named(source.parse(file))[key])["max"])


def walk(block: Any, name: str) -> list[Any]:
    found: list[Any] = []
    for key, raw in source.pairs(block):
        if key == name:
            found.append(raw)
        if isinstance(raw, list):
            found += walk(raw, name)
    return found


def cooldown_days(effect: Any) -> int:
    for block in walk(effect, "add_modifier"):
        fields = source.named(block)
        if str(fields.get("modifier", "")).strip('"') == COOLDOWN_MODIFIER:
            return source.scalar(fields.get("days"), 0)
    return 0


def passive_rows(block: Any, row: str) -> list[dict[str, Any]]:
    rows = []
    for raw in tables_policies.blocks_named(block, "triggered_country_modifier"):
        predicate = tables_policies.compiled(source.named(raw).get("potential", []), "relics", row, "potential")
        if predicate is None or triggers.is_const(predicate, False):
            continue
        mapped = modifiers.map_modifiers([item for item in raw if item[0] != "potential"], "relics", row)
        if mapped:
            rows.append({"when": predicate, "modifiers": mapped})
    return rows


def activation_predicate(block: Any, row: str) -> dict[str, Any]:
    rest = [item for item in source.pairs(block) if item[0] != "inline_script"]
    predicate = tables_policies.compiled(rest, "relics", row, "possible")
    return predicate if predicate is not None else {"op": "const", "value": True}


def costs_of(fields: dict[str, Any], row: str) -> dict[str, float]:
    cost = source.named(source.named(fields.get("resources", [])).get("cost", []))
    found: dict[str, float] = {}
    for resource, raw in cost.items():
        ours = COST_RESOURCES.get(resource)
        if ours is None or not isinstance(raw, str):
            if resource != "multiplier":
                report.unmapped_modifier("relics", row, f"cost:{resource}")
            continue
        found[ours] = source.scalar(raw)
    return found


def relic_source(key: str, row_id: str, granted: dict[str, str]) -> str:
    if row_id in granted:
        return "archaeology"
    return GUARDIAN_SOURCES.get(key, "event")


def relic_row(key: str, block: Any, granted: dict[str, str]) -> dict[str, Any]:
    row_id = RELIC_ID_OVERRIDES.get(key, renames.generic(key.removeprefix("r_")))
    fields = source.named(block)
    effect = fields.get("active_effect", [])
    ops = story_effects.compile_block(effect, "relics", row_id)
    timed = [op for op in ops if op["op"] == "modifier"]
    return {
        "id": row_id,
        "source": relic_source(key, row_id, granted),
        "site": granted.get(row_id, ""),
        "costs": costs_of(fields, row_id),
        "durationDays": source.scalar(fields.get("activation_duration"), 0),
        "cooldownDays": cooldown_days(effect),
        "score": source.scalar(fields.get("score"), 0),
        "stealable": source.scalar(fields.get("can_be_stolen"), True),
        "passive": passive_rows(block, row_id),
        "active": [entry for op in timed for entry in op["modifiers"]],
        "ops": [op for op in ops if op["op"] != "modifier"],
        "activation": activation_predicate(fields.get("possible", []), row_id),
        "weight": tables_policies.weight(fields.get("ai_weight"), DEFAULT_WEIGHT, row_id, "relics"),
    }


def extract_relics(sites: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    site_rows = sites if sites is not None else tables_archaeology.site_rows()
    granted = tables_archaeology.site_relics(site_rows)
    rows = []
    for key, block in relic_entries():
        if key in OUT_OF_SCOPE:
            report.exclude_row("relics", renames.generic(key), f"{OUT_OF_SCOPE[key]} is out of scope (user decision, 2026-12-16)")
            continue
        rows.append(relic_row(key, block, granted))
    constants = {"archSites": len(site_rows), "archRelicSites": len(set(granted.values())), "archChance": len(set(granted.values())) / len(site_rows), **DOCUMENTED_CONSTANTS}
    return {"relics": output.sorted_rows(rows), "constants": [constants]}


def relic_entries() -> list[tuple[str, Any]]:
    found = []
    for file in RELIC_FILES:
        for key, block in source.parse(file):
            if isinstance(block, list) and isinstance(key, str) and key.startswith("r_"):
                found.append((key, block))
    return found


def split_weight(block: Any) -> tuple[Any, int, list[dict[str, Any]]]:
    kept: list[Any] = []
    minimum = 0
    ceilings: list[dict[str, Any]] = []
    for item in block:
        key, raw = item
        if key != "modifier" or not isinstance(raw, list):
            kept.append(item)
            continue
        fields = source.named(raw)
        stock = source.named(fields.get("has_resource", []))
        compare = source.named(fields.get("resource_stockpile_compare", []))
        factor = source.scalar(fields.get("factor"))
        if stock.get("type") == ARTIFACT_RESOURCE and factor == 0:
            minimum = source.scalar(stock["amount"])
        elif factor == 0 and stock.get("type") is not None:
            ceilings.append({"resource": renames.resource(stock["type"]), "amount": source.scalar(stock["amount"])})
        elif factor == 0 and compare:
            ceilings.append({"resource": renames.resource(compare["resource"]), "amount": source.scalar(compare["value"])})
        elif compare:
            report.drop_weight_modifier("artifacts", "resource_stockpile_compare")
        else:
            kept.append(item)
    return kept, minimum, ceilings


def cooldown_of(allow: Any) -> str | None:
    names = [str(raw).strip('"') for raw in walk(allow, "has_modifier")]
    return names[0] if names else None


def cooldown_length(effect: Any, cooldown: str | None) -> int:
    for block in walk(effect, "add_modifier"):
        fields = source.named(block)
        if str(fields.get("modifier", "")).strip('"') == cooldown:
            return source.scalar(fields.get("days"), 0)
    return 0


def artifact_row(key: str, block: Any) -> dict[str, Any] | None:
    row_id = ARTIFACT_IDS.get(key, renames.generic(key.removeprefix("artifact_")))
    fields = source.named(block)
    cost = source.scalar(source.named(source.named(fields.get("resources", [])).get("cost", [])).get(ARTIFACT_RESOURCE))
    if cost is None:
        report.exclude_row("artifacts", row_id, "no minor artifact cost (display-only row)")
        return None
    potential = tables_policies.compiled(fields.get("potential", []), "artifacts", row_id, "potential")
    if potential is None:
        return None
    if triggers.is_const(potential, False):
        report.exclude_row("artifacts", row_id, "potential is false (excluded DLC or trait)")
        return None
    effect = fields.get("effect", [])
    ops = story_effects.compile_block(effect, "artifacts", row_id)
    allow = fields.get("allow", [])
    cooldown = cooldown_of(allow)
    kept, minimum, ceilings = split_weight(fields.get("ai_weight", []))
    timed = [op for op in ops if op["op"] == "modifier"]
    rest = [op for op in ops if op["op"] != "modifier"]
    if not ops:
        report.exclude_row("artifacts", row_id, "effect has no modelled consequence")
        return None
    return {
        "id": row_id,
        "potential": potential,
        "cost": cost,
        "cooldownDays": max(cooldown_length(effect, cooldown), max((op["days"] for op in timed), default=0)),
        "modifiers": [entry for op in timed for entry in op["modifiers"]],
        "ops": rest,
        "aiMinStock": minimum,
        "aiCeilings": ceilings,
        "weight": tables_policies.weight(kept, DEFAULT_WEIGHT, row_id, "artifacts"),
    }


def extract_artifacts() -> dict[str, Any]:
    rows = []
    for key, block in source.parse(ARTIFACT_FILE):
        if isinstance(block, list) and isinstance(key, str) and key.startswith("artifact_"):
            row = artifact_row(key, block)
            if row is not None:
                rows.append(row)
    constants = {"perStage": artifact_payout(), "stockCap": stock_cap()}
    return {"actions": output.sorted_rows(rows), "constants": [constants]}
