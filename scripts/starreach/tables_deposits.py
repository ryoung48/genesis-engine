from __future__ import annotations

from functools import lru_cache
from typing import Any

import output
import renames
import report
import source
import tables_technology
import weights

DEPOSIT_FILES = {
    "district": "common/deposits/01_planetary_deposits.txt",
    "orbital": "common/deposits/01_orbital_deposits.txt",
    "strategic": "common/deposits/02_sr_deposits.txt",
    "nanite": "common/deposits/13_machine_age_deposits.txt",  # M27: only the nanite harvester deposits
    "infernal": "common/deposits/15_infernals_deposits.txt",  # M43d: only the two star deposits of the red giant (the rest of the file is placed by event scripts)
}
EVENT_PLACED_DEPOSITS = ("d_galvanic_living_metal",)
INFERNAL_STAR_DEPOSITS = ("d_red_giant_unstable", "d_red_giant_dm", "d_volcanic_mineral_layers", "d_volcanic_stable_plateaus", "d_galvanic_living_metal")  # M43e: the last two are added to every colonizable body by hyperthermia_galaxy_effect (infernals_effects.txt:213-214)
NANITE_PREFIX = "d_nanite_harvester_deposit"
NULL_FILE = "common/deposits/00_null_deposit.txt"
BLOCKER_FILE = "common/deposits/01_blocker_deposits.txt"
SCRIPTED_BLOCKER_FILE = "common/deposits/07_federations_deposits.txt"  # ORIGINS24: shattered_ring_blocker_effect (federations_event_effects.txt 1858); drop weight 0, placed only by the origin's ring sections
SCRIPTED_BLOCKERS = (
    "d_segment_rubble_1", "d_segment_rubble_1_small", "d_segment_rubble_2", "d_segment_rubble_3", "d_segment_rubble_4",
    "d_sr_diurnal_regulator", "d_sr_vacuum_fields", "d_sr_ring_gyros", "d_sr_power_grid", "d_decrepit_tunnels_2", "d_malfunctioning_reactor",
)
DISTRICT_FILES = ("common/districts/00_urban_districts.txt", "common/districts/02_rural_districts.txt")
DISTRICT_KEYS = {"district_city": "city", "district_generator": "generator", "district_mining": "mining", "district_farming": "farming"}
DEPOSIT_DEFINES = (
    "MIN_BLOCKED_DEPOSITS", "MIN_UNBLOCKED_DEPOSITS", "DEPOSIT_USED_CATEGORY_WEIGHT",
    "COLONY_DEPOSITS_FIXED_BASE", "COLONY_DEPOSITS_RANDOM_BASE", "COLONY_DEPOSITS_FIXED_FROM_SIZE",
    "COLONY_DEPOSITS_RANDOM_FROM_SIZE", "NON_COLONY_DEPOSITS_FIXED_BASE", "NON_COLONY_DEPOSITS_RANDOM_BASE",
    "NON_COLONY_DEPOSITS_FIXED_FROM_SIZE", "NON_COLONY_DEPOSITS_RANDOM_FROM_SIZE", "RESOURCE_ABUNDANCE_DEFAULT",
)
STATIONS = {
    "shipclass_mining_station": "mining",
    "shipclass_research_station": "research",
    "shipclass_observation_station": "observation",
}
CATEGORIES = {
    "deposit_cat_energy": "energy",
    "deposit_cat_mineral": "minerals",
    "deposit_cat_minerals": "minerals",
    "deposit_cat_food": "food",
    "deposit_cat_rare_resource": "rare",
    "deposit_cat_blockers_natural": "blocker",
}
DISTRICT_MAX = {
    "district_generator_max_add": "generator",
    "district_mining_max_add": "mining",
    "district_farming_max_add": "farming",
}
PRODUCED = {"orbital_mining_deposits", "orbital_research_deposits"}
PLANET_KILLER_DEPOSITS = {"d_minerals_6": "shattered", "d_society_10": "shielded"}  # M32 deposits written only by planet killers (potential = always no in the files)
RESOURCE_FILE = "common/strategic_resources/00_strategic_resources.txt"
NOMAD_TECH_PREFIX = "tech_nomads_"


def prerequisite_techs(block: Any) -> list[str]:
    found: list[str] = []
    for item in block:
        if isinstance(item, str):
            found.append(item)
        elif isinstance(item[1], list):
            found += prerequisite_techs(item[1])
    return [tech for tech in found if tech.startswith("tech_") and not tech.startswith(NOMAD_TECH_PREFIX)]


def gating_techs(made: dict[str, float]) -> list[str]:
    stockpiles = stockpile_prerequisites()
    return sorted({tech for resource in made for tech in stockpiles.get(resource, [])})


@lru_cache(maxsize=1)
def stockpile_prerequisites() -> dict[str, list[str]]:
    rows: dict[str, list[str]] = {}
    for key, block in source.parse(RESOURCE_FILE):
        ours = renames.resource(key)
        if ours is None or not isinstance(block, list):
            continue
        entries = source.named(block).get("prerequisites")
        if isinstance(entries, list):
            rows[ours] = [tables_technology.tech_id(tech) for tech in prerequisite_techs(entries)]
    return rows


def deposit_id(key: str) -> str:
    return renames.BLOCKERS.get(key) or renames.generic(key)


def produced(block: Any) -> dict[str, float]:
    result = {}
    for key, value in source.pairs(source.named(block).get("produces", [])):
        resource = renames.resource(key)
        if resource and isinstance(value, str):
            result[resource] = source.scalar(value)
    return result


def district_max(block: Any) -> dict[str, float]:
    result = {}
    for key, value in source.pairs(source.named(block).get("planet_modifier", [])):
        if key in DISTRICT_MAX and isinstance(value, str):
            result[DISTRICT_MAX[key]] = source.scalar(value)
    return result


def category_of(fields: dict[str, Any], kind: str) -> str:
    raw = fields.get("category")
    if raw in CATEGORIES:
        return CATEGORIES[raw]
    return {"orbital": "orbital", "strategic": "rare"}.get(kind, "other")


def deposit_row(key: str, block: Any, kind: str) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = deposit_id(key)
    potential = weights.compile_row_condition(fields.get("potential", []), "deposits", row_id, "potential")
    if potential is None:
        return None
    resources = fields.get("resources", [])
    made = produced(resources)
    return {
        "id": row_id,
        "kind": kind,
        "category": category_of(fields, kind),
        "colonizable": fields.get("is_for_colonizable") == "yes",
        "station": STATIONS.get(fields.get("station", "")),
        "produces": made,
        "prerequisites": gating_techs(made),
        "districtMax": district_max(block),
        "weight": weights.compile_weight(fields.get("drop_weight", "1"), "deposits", 1),
        "potential": potential,
    }


def null_row() -> dict[str, Any]:
    block = source.named(source.parse(NULL_FILE))["d_null_deposit"]
    row = deposit_row("d_null_deposit", block, "null")
    row["id"] = "null"
    return row


def district_caps() -> dict[str, Any]:
    caps = {}
    for path in DISTRICT_FILES:
        for key, block in source.parse(path):
            if key in DISTRICT_KEYS and isinstance(block, list):
                fields = source.named(block)
                if "min_for_deposits_on_planet" in fields:
                    caps[DISTRICT_KEYS[key]] = {
                        "min": source.scalar(fields["min_for_deposits_on_planet"]),
                        "max": source.scalar(fields["max_for_deposits_on_planet"]),
                    }
    return caps


def extract_deposits() -> dict[str, Any]:
    rows = [null_row()]
    for kind, path in DEPOSIT_FILES.items():
        for key, block in source.parse(path):
            if key.startswith("d_") and isinstance(block, list) and (kind != "nanite" or key.startswith(NANITE_PREFIX)) and (kind != "infernal" or key in INFERNAL_STAR_DEPOSITS):
                row = deposit_row(key, block, kind)
                if row is not None and key in PLANET_KILLER_DEPOSITS:
                    row["potential"] = {"op": "planet-class", "value": PLANET_KILLER_DEPOSITS[key]}  # M32 weight is 0, so generation never draws it
                if row is not None and key in EVENT_PLACED_DEPOSITS:
                    row["potential"] = {"op": "const", "value": True}  # M43g: drop_weight is 0 (15_infernals_deposits.txt:406), so generation never draws it; infernals.10 adds it to a galvanic capital
                if row is not None:
                    rows.append(row)
    constants = {output.camel(name): source.define(name) for name in DEPOSIT_DEFINES}
    for name in ("deposit_chance_high", "deposit_chance_med", "deposit_chance_low", "deposit_chance_high_rare",
                 "deposit_chance_med_rare", "deposit_chance_low_rare", "deposit_chance_gaia_bonus",
                 "deposit_chance_planet_type_bonus"):
        constants[output.camel(name)] = source.variable(name)
    caps = [{"id": district, **limits} for district, limits in district_caps().items()]
    return {"deposits": output.sorted_rows(rows), "districtCaps": caps, "constants": [constants]}


def blocking_buildings(entries: Any) -> list[str]:
    found = []
    for key, value in source.pairs(entries):
        if key == "has_building" and isinstance(value, str):
            found.append(renames.generic(value))
        elif isinstance(value, list):
            found.extend(blocking_buildings(value))
    return found


def clear_rules(fields: dict[str, Any]) -> tuple[bool, list[str]]:
    condition = fields.get("can_be_cleared")
    if condition is None:
        return True, []
    if ("always", "no") in condition:
        return False, []
    return True, sorted(set(blocking_buildings(condition)))


def blocker_row(key: str, block: Any) -> dict[str, Any] | None:
    if key in {"d_decrepit_dwellings", "d_collapsed_burrows", "d_failing_infrastructure"}:  # placed only by the start effects; weight 0 is never drawn, and prune.py drops rows whose potential is false
        return blocker_fields(key, block, {"op": "const", "value": True}, {"base": 0, "modifiers": []})
    fields = source.named(block)
    drop = fields.get("drop_weight")
    if drop is None or source.scalar(source.named(drop).get("weight", "0")) in (0, None):
        return None
    row_id = deposit_id(key)
    potential = weights.compile_row_condition(fields.get("potential", []), "blockers", row_id, "potential")
    if potential is None:
        return None
    return blocker_fields(key, block, potential, weights.compile_weight(drop, "blockers"))


def blocker_fields(key: str, block: Any, potential: dict[str, Any], weight: dict[str, Any]) -> dict[str, Any]:
    fields = source.named(block)
    modifier = source.named(fields.get("planet_modifier", []))
    cost = {
        renames.resource(k): source.scalar(v)
        for k, v in source.pairs(source.named(fields.get("resources", [])).get("cost", []))
        if renames.resource(k)
    }
    clearable, blocked_by = clear_rules(fields)
    return {
        "id": deposit_id(key),
        "potential": potential,
        "weight": weight,
        "districtCapAdd": source.scalar(modifier.get("planet_max_districts_add", "0")),
        "clearCost": cost,
        "clearDays": source.scalar(fields.get("time", "-1")),
        "prerequisites": [renames.generic(tech) for tech in fields.get("prerequisites", [])],
        "createsPops": key in {"d_decrepit_dwellings", "d_collapsed_burrows"},
        "weightedSwap": fields.get("use_weights_for_blocker_swap_types") == "yes",
        "swapAll": fields.get("all_blocker_swap_types") == "yes",
        "swapTypes": [deposit_id(name) for name in fields.get("blocker_swap_types", [])],
        "clearable": clearable,
        "clearBlockedByBuildings": blocked_by,
    }


def scripted_blocker_rows() -> list[dict[str, Any]]:
    wanted = set(SCRIPTED_BLOCKERS)
    weight = {"base": 0, "modifiers": []}
    return [blocker_fields(key, block, {"op": "const", "value": True}, weight) for key, block in source.parse(SCRIPTED_BLOCKER_FILE) if key in wanted and isinstance(block, list)]


def extract_blockers() -> dict[str, Any]:
    rows = []
    for key, block in source.parse(BLOCKER_FILE):
        if key.startswith("d_") and isinstance(block, list):
            row = blocker_row(key, block)
            if row is None:
                if source.named(block).get("drop_weight") is not None:
                    report.exclude_row("blockers", key, "random drop_weight is 0")
                continue
            rows.append(row)
    rows += scripted_blocker_rows()  # ORIGINS24
    constants = {output.camel(name): source.define(name) for name in ("MIN_BLOCKED_DEPOSITS", "MIN_UNBLOCKED_DEPOSITS")}
    constants["popBulkUnitSize"] = source.define("POP_BULK_UNIT_SIZE")
    script = source.named(source.parse("common/inline_scripts/deposits/ai_weight_pop_creating_blocker.txt"))
    constants["popBlockerWeight"] = source.scalar(source.named(script["ai_weight"])["weight"])
    constants["blockerHigh"] = source.file_variable(BLOCKER_FILE, "blocker_high")
    constants["blockerLow"] = source.file_variable(BLOCKER_FILE, "blocker_low")
    return {"blockers": output.sorted_rows(rows), "constants": [constants]}

