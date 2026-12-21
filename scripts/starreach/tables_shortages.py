from __future__ import annotations

import re
from typing import Any

import modifiers
import output
import renames
import report
import source
import tables_buildings
import tables_economy
import triggers
import weights
from source import cw

SITUATION_FILE = "common/situations/02_deficit_situations.txt"
SCRIPT_VALUES_FILE = "common/script_values/00_script_values.txt"
STATIC_MODIFIER_FILE = "common/static_modifiers/09_static_modifiers_deficit.txt"
PROGRESS_VALUE = "deficit_situation_progress_value"
BAILOUT_SCALING = "bailout_scaling_factor"
DEFAULTED_MODIFIER = "country_defaulted"
TABLE = "shortages"
SITUATIONS = {
    "situation_energy_deficit": "energy",
    "situation_mineral_deficit": "minerals",
    "situation_food_deficit": "food",
    "situation_consumer_goods_deficit": "consumer-goods",
    "situation_alloys_deficit": "alloys",
    "situation_rare_crystals_deficit": "lattice-crystals",
    "situation_volatile_motes_deficit": "volatile-particulates",
    "situation_exotic_gases_deficit": "nebular-gas",
}
APPROACH_PREFIX = "deficit_approach_"
ARCHETYPE_KEYS = {
    "biological_pop_happiness": ("biological", "happiness"),
    "lithoid_pop_happiness": ("lithoid", "happiness"),
    "biological_logistic_growth_mult": ("biological", "pop-growth"),
    "lithoid_logistic_growth_mult": ("lithoid", "pop-growth"),
    "lithoid_pop_bonus_workforce_mult": ("lithoid", "job-output:all"),
}
RESEARCH_AREAS = {"physicist": "physics", "biologist": "society", "engineer": "engineering"}
EXTRA_KEYS: dict[str, list[tuple[str, float]]] = {
    **{f"pop_calculator_{name}_bonus_workforce_mult": [(f"job-output:researcher:{area}", 1)] for name, area in RESEARCH_AREAS.items()},
    **{f"pop_{name}_bonus_workforce_mult": [(f"job-output:researcher:{area}", 1)] for name, area in RESEARCH_AREAS.items()},
    "pop_artisan_bonus_workforce_mult": [("job-output:artisan", 1)],
    "pop_artisan_drone_bonus_workforce_mult": [("job-output:artisan", 1)],
    "pop_foundry_bonus_workforce_mult": [("job-output:metallurgist", 1)],
    "pop_fabricator_bonus_workforce_mult": [("job-output:metallurgist", 1)],
    "bonus_pop_growth_mult": [("pop-growth", 1)],
    "diplo_weight_economy_mult": [("diplomatic-weight:economy", 1)],
    "planet_pop_assembly_reduction": [("assembly-speed", -1)],
    "planet_researchers_produces_mult": [("job-output:researcher", 1)],
    "weapon_type_energy_weapon_damage_mult": [("weapon-damage", 1)],
    "country_influence_produces_mult": [("influence-mult", 1)],
    "country_cost_mult": [("building-cost", 1), ("district-cost", 1), ("ship-cost", 1), ("army-cost", 1), ("outpost-cost", 1)],
    **{key: [(ours, 1)] for key, (_, ours) in ARCHETYPE_KEYS.items()},
}
UNMODELLED_KEYS = {"planet_structures_cost_mult"}
BUILDING_UPKEEP = re.compile(r"^planet_buildings_(?P<resource>[a-z_]+?)_upkeep_mult$")
JOB_KEY = re.compile(r"^job-(output|upkeep|trade-upkeep):(?P<job>[a-z:-]+)$")
JOB_TRADE_UPKEEP = re.compile(r"^planet_(?P<job>[a-z_]+?)_trade_upkeep_add$")
DOCUMENTED_CONSTANTS = {
    "defaultedYears": 10,
    "defaultedShipLossShare": 0.5,
}
NON_MODIFIER_FIELDS = {"icon"}


def blocks(entries: Any, key: str) -> list[Any]:
    return [value for name, value in entries if name == key and isinstance(value, list)]


def first_block(entries: Any, key: str) -> Any:
    found = blocks(entries, key)
    return found[0] if found else []


def number_of(raw: Any) -> float:
    return source.scalar(raw, 0)


def rewrite(entries: Any, approach: bool) -> Any:
    if not isinstance(entries, list) or all(isinstance(item, str) for item in entries):
        return entries
    rewritten = []
    for item in entries:
        key, child = item
        op = cw.op_of(item)
        if key == "is_catalytic_empire":
            rewritten.append(cw.Entry("always", "no" if child == "yes" else "yes", op))
        elif key == "any_owned_species":
            rewritten.append(cw.Entry("always", "yes", op))
        elif key == "any_owned_planet" and any(flag in str(child) for flag in triggers.MODELLED_CARRIER_FLAGS):  # M43d: kept for triggers.without_absent_flags
            rewritten.append(cw.Entry(key, child, op))
        elif key == "any_owned_planet":
            habitat = approach and source.named(child).get("is_planet_class") == "pc_habitat"
            rewritten.append(cw.Entry("always", "yes" if habitat else "no", op))
        else:
            rewritten.append(cw.Entry(key, rewrite(child, approach), op))
    return rewritten


def predicate_of(block: Any, row: str, field: str, approach: bool = False) -> dict[str, Any]:
    compiled = weights.compile_row_condition(rewrite(triggers.without_absent_flags(block), approach), TABLE, row, field)
    return compiled if compiled is not None else triggers.FALSE


def entries_of(key: str, raw: Any) -> list[dict[str, Any]]:
    value = source.scalar(raw)
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return []
    if key in UNMODELLED_KEYS:
        return []
    if key in EXTRA_KEYS:
        return [{"key": ours, "value": value * scale} for ours, scale in EXTRA_KEYS[key]]
    trade = JOB_TRADE_UPKEEP.match(key)
    if trade:
        job = tables_buildings.job_ref(trade.group("job"), tables_economy.JOB_NAMES)
        return [{"key": f"job-trade-upkeep:{job}", "value": value}] if job is not None else []
    upkeep = tables_buildings.JOB_UPKEEP_KEY.match(key)
    if upkeep and "_" not in upkeep.group("job"):
        name = upkeep.group("job")
        targets = tables_buildings.RESEARCH_JOBS if name in ("researcher", "researchers") else (tables_buildings.job_ref(name, tables_economy.JOB_NAMES),)
        if all(target is not None for target in targets):
            return [{"key": f"job-upkeep:{target}", "value": value} for target in targets]
    building = BUILDING_UPKEEP.match(key)
    if building:
        resource = renames.resource(building.group("resource"))
        return [{"key": f"building-upkeep:{resource}", "value": value}] if resource == "energy" else []
    added = modifiers.job_add_entry(key)
    if added is not None:
        return [{"key": added[0], "value": value * added[1]}]
    found = modifiers.lookup(key)
    return [{"key": found[0], "value": value * found[1]}] if found is not None else []


def known(key: str) -> bool:
    match = JOB_KEY.match(key)
    return match is None or match.group("job") in tables_economy.JOB_MANIFEST or match.group("job") in ("all", "worker", "specialist", "trade", "researcher")


def mapped(pairs: list[tuple[str, str]], row: str) -> list[dict[str, Any]]:
    total: dict[str, float] = {}
    for key, raw in pairs:
        if modifiers.is_noise(key):
            continue
        entries = [entry for entry in entries_of(key, raw) if known(entry["key"])]
        if not entries:
            report.unmapped_modifier(TABLE, row, key)
        for entry in entries:
            total[entry["key"]] = round(total.get(entry["key"], 0) + entry["value"], 6)
    return [{"key": key, "value": value} for key, value in total.items()]


def scalar_pairs(block: Any) -> list[tuple[str, str]]:
    return [(key, raw) for key, raw in source.pairs(block) if isinstance(raw, str) and key not in NON_MODIFIER_FIELDS]


def effect_rows(when: dict[str, Any], block: Any, row: str) -> list[dict[str, Any]]:
    if triggers.is_const(when, False):
        return []
    pairs = scalar_pairs(block)
    rows = []
    for archetype in sorted({ARCHETYPE_KEYS[key][0] for key, _ in pairs if key in ARCHETYPE_KEYS}):
        rows.append({"when": when, "archetype": archetype, "modifiers": mapped([(key, raw) for key, raw in pairs if ARCHETYPE_KEYS.get(key, ("", ""))[0] == archetype], row)})
    rows.append({"when": when, "archetype": "", "modifiers": mapped([(key, raw) for key, raw in pairs if key not in ARCHETYPE_KEYS], row)})
    return [item for item in rows if item["modifiers"]]


def container_rows(block: Any, row: str, approach: bool) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for key, raw in block:
        if key == "modifier" and isinstance(raw, list):
            rows += effect_rows(triggers.TRUE, raw, row)
        elif key == "triggered_modifier" and isinstance(raw, list):
            nested = first_block(raw, "modifier")
            body = nested if nested else [item for item in raw if item[0] != "potential"]
            rows += effect_rows(predicate_of(first_block(raw, "potential"), row, "potential", approach), body, row)
    return rows


def stage_blocks(situation: Any) -> list[tuple[str, Any]]:
    return [(name, value) for name, value in source.pairs(first_block(situation, "stages")) if isinstance(value, list)]


def ai_weight(block: Any, stages: list[str]) -> tuple[float, list[dict[str, Any]]]:
    weight = first_block(block, "ai_weight")
    bonuses = []
    for modifier in blocks(weight, "modifier"):
        fields = source.named(modifier)
        if fields.get("current_stage") in stages:
            bonuses.append({"stage": stages.index(fields["current_stage"]), "add": number_of(fields.get("add"))})
    return number_of(source.named(weight).get("base")), bonuses


def script_block(name: str) -> Any:
    return source.named(source.parse(SCRIPT_VALUES_FILE))[name]


def progress_constants() -> dict[str, float]:
    value = {name: number_of(raw) for name, raw in source.pairs(script_block(PROGRESS_VALUE)) if isinstance(raw, str)}
    scaling = script_block(BAILOUT_SCALING)
    adds = [number_of(raw) for name, raw in source.pairs(scaling) if name == "add" and isinstance(raw, str)]
    return {
        "progressBase": value["base"],
        "progressMult": value["mult"],
        "progressMax": value["max"],
        "bailoutYearsPerStep": number_of(source.named(scaling)["divide"]),
        "bailoutScaleBase": adds[-1],
        "bailoutScaleMax": number_of(source.named(scaling)["max"]),
    }


def defaulted_modifiers() -> list[dict[str, Any]]:
    block = source.named(source.parse(STATIC_MODIFIER_FILE))[DEFAULTED_MODIFIER]
    return mapped(scalar_pairs(block), DEFAULTED_MODIFIER)


def extract_shortages() -> dict[str, Any]:
    rows = [{"id": resource, "situation": key.replace("_", "-")} for key, resource in SITUATIONS.items()]
    return {
        "resources": output.sorted_rows(rows),
        "defaulted": [{"modifiers": defaulted_modifiers()}],
        "constants": [{**progress_constants(), **DOCUMENTED_CONSTANTS}],
    }
