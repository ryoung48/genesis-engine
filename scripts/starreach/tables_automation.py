from __future__ import annotations

from typing import Any

import renames
import report
import source
import tables_ai_budget
import triggers

TABLE = "automation"
AUTOMATION_DIR = "common/colony_automation"
DESIGNATION_FILE = "common/colony_types/00_colony_types.txt"
RULES_FILE = "common/game_rules/00_rules.txt"
DEFINES = {
    "upgradeScoreMult": "AI_UPGRADE_SCORE_MULT",
    "zoneSwapMinBuildWeight": "AI_ZONE_SWAP_MIN_BUILD_WEIGHT",
    "districtOpportunityFactor": "AI_DISTRICT_MAX_OPPORTUNITY_COST_FACTOR",
    "districtOpportunityFalloff": "AI_DISTRICT_OPPORTUNITY_COST_FALLOFF",
    "districtOpportunitySlots": "AI_DISTRICT_MAX_FREE_SLOTS_FOR_OPPORTUNITY_COST",
    "districtAlternativeWeight": "AI_DISTRICT_MIN_HYPOTHETICAL_WEIGHT",
    "buildingOpportunityFactor": "AI_BUILDING_MAX_OPPORTUNITY_COST_FACTOR",
    "buildingOpportunityFalloff": "AI_BUILDING_OPPORTUNITY_COST_FALLOFF",
    "buildingOpportunitySlots": "AI_BUILDING_MAX_FREE_SLOTS_FOR_OPPORTUNITY_COST",
    "buildingAlternativeWeight": "AI_BUILDING_MIN_HYPOTHETICAL_WEIGHT",
    "districtPreference": "COLONY_AUTOMATION_DISTRICT_PREFERENCE",
    "zoneSwapAffinityDelta": "AI_ZONE_SPECIALIZATION_AFFINITY_DELTA",
    "zoneSwapBuildingLossPenalty": "AI_ZONE_SWAP_BUILDING_LOSS_PENALTY",
    "zoneSwapRatchetMult": "AI_ZONE_SWAP_RATCHET_MULT",
}
RULES = {
    "unemploymentThreshold": "building_automation_unemployment_threshold",
    "civiliansThreshold": "building_automation_civilians_threshold",
}


def automation_id(key: str) -> str:
    return key.removeprefix("automate_").removesuffix("_planet").replace("_", "-")


def available_predicate(block: Any, row: str) -> dict[str, Any] | None:
    with triggers.leaf_mode({}, {"has_monthly_income": tables_ai_budget.income_block}):
        predicate, unknown = triggers.compile_condition(triggers.without_absent_flags(block))
    if predicate is None:
        report.drop_row(TABLE, row, "available", unknown or "?")
    return predicate


def building_entries(block: Any, row: str, kept: set[str]) -> list[dict[str, Any]]:
    entries = []
    for key, raw in source.pairs(block):
        fields = source.named(raw)
        building = fields.get("building")
        if not isinstance(building, str):
            continue
        ours = renames.generic(building.strip())
        entry_row = f"{row}:{key}"
        if ours not in kept:
            report.exclude_row(TABLE, entry_row, f"{ours} is not an extracted building")
            continue
        with triggers.building_mode():
            predicate = available_predicate(fields.get("available", []), entry_row)
        if predicate is None:
            report.zero_weight(TABLE, entry_row)
            continue
        entries.append({"building": ours, "available": predicate, "planetLimit": source.scalar(fields.get("planet_limit"), 0)})
    return entries


def automation_row(key: str, block: Any, kept: set[str]) -> dict[str, Any] | None:
    fields = source.named(block)
    row = automation_id(key)
    predicate = available_predicate(fields.get("available", []), row)
    if predicate is None:
        return None
    if triggers.is_const(predicate, False):
        report.exclude_row(TABLE, row, "designation is not built (resort, penal, fortress, habitat, wilderness, slave or Betharian)")
        return None
    district_names = [item for item in fields.get("prio_districts", []) if isinstance(item, str)]
    zone_names = [item for item in fields.get("prio_zones", []) if isinstance(item, str)]
    return {
        "id": row,
        "available": predicate,
        "districts": [renames.DISTRICT_TYPES[name] for name in district_names if name in renames.DISTRICT_TYPES],
        "zones": [renames.generic(name) for name in zone_names if renames.generic(name) in renames.ZONES],
        "buildings": building_entries(fields.get("buildings", []), row, kept),
    }


def affinity_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(DESIGNATION_FILE):
        if key not in renames.DESIGNATIONS or not isinstance(block, list):
            continue
        sets = source.named(source.named(block).get("ai_building_set_affinity", []))
        rows.append({"designation": renames.DESIGNATIONS[key], "sets": {name: source.scalar(value) for name, value in sets.items()}})
    return rows


def constants() -> dict[str, Any]:
    result = {name: source.define(define) for name, define in DEFINES.items()}
    rules = source.named(source.parse(RULES_FILE))
    for name, rule in RULES.items():
        result[name] = source.scalar(source.named(rules[rule])["base"])
    return result


def extract_automation(tables: dict[str, Any]) -> dict[str, Any]:
    kept = {row["id"] for row in tables["economy.json"]["buildings"]}
    rows = []
    for relative in sorted(path.relative_to(source.INSTALL).as_posix() for path in (source.INSTALL / AUTOMATION_DIR).glob("*.txt")):
        for key, block in source.parse(relative):
            if isinstance(block, list) and key.startswith("automate_"):
                row = automation_row(key, block, kept)
                if row is not None:
                    rows.append(row)
    return {"automations": rows, "affinities": affinity_rows(), "constants": [constants()]}
