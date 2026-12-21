from __future__ import annotations

from contextlib import nullcontext
from typing import Any

import inline
import modifiers
import renames
import report
import source
import tables_economy
import tables_worlds
import triggers
import weights

DESIGNATION_FILE = "common/colony_types/00_colony_types.txt"
SECTOR_FILES = ("common/sector_types/00_core.txt", "common/sector_types/01_other.txt")
DECISION_FILES = ("common/decisions/00_resource_decisions.txt", "common/decisions/01_political_decisions.txt", "common/decisions/02_special_decisions.txt", "common/decisions/03_crime_decisions.txt", "common/decisions/05_ancient_relics_decisions.txt", "common/decisions/14_extreme_frontiers_decisions.txt")
HUMAN_ALLOW_DECISIONS = {"decision_arcology_project", "decision_penal_colony", "decision_slave_colony", "decision_resort_colony", "decision_abolish_penal_colony", "decision_abolish_slave_colony", "decision_abolish_resort_colony"}
CAPITAL_DECISIONS = {"decision_resort_colony": 1, "decision_slave_colony": 1, "decision_abolish_resort_colony": 0, "decision_abolish_slave_colony": 0}
TOOLTIP_TEXT_KEYS = ("fail_text", "text")
SECTOR_TYPES = {"core_sector": "core", "normal_sector": "outer"}
SHARED_WEIGHT_PREFIX = "colony_types/shared_weights"
PLANET_MODIFIER_PREFIX = "colony_types/colony_type_planet_modifier"
COUNT_TRIGGERS = {"num_districts": "districts", "num_free_districts": "free-districts", "num_buildings": "buildings"}
INFLUENTIAL_JOBS = {"influential_jobs_bonus_workforce_mult": ("job-output:entertainer", 1)}
ENFORCER_SLOTS_SCRIPT = "jobs/enforcers_add"


def country_type_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return triggers.literal(str(raw).strip('"') == "default")


DESIGNATION_SCALARS = {  # M50: colony_types potentials; a game here is AI-only (is_ai holds), nomads and non-default country types are absent
    "can_be_nomadic_capital_trigger": lambda raw, entry_op: triggers.literal(False),
    "carrier_is_type": lambda raw, entry_op: triggers.literal(str(raw) == "planet"),
    "is_country_type": country_type_leaf,
    "is_ai": lambda raw, entry_op: triggers.literal(triggers.truthy(raw)),
    "num_owned_planets": lambda raw, entry_op: triggers.comparison("owned-planets", entry_op, raw),
}
DESIGNATION_BLOCKS = {"FROM?": lambda block: triggers.compile_block(block), "FROM": lambda block: triggers.compile_block(block)}


def expand_weight_entries(block: Any) -> list[Any]:
    entries: list[Any] = []
    for item in source.pairs(block):
        key, raw = item
        call = inline.inline_call(raw) if key == "inline_script" else None
        if call and call[0].startswith(SHARED_WEIGHT_PREFIX):
            entries += expand_weight_entries(inline.expand(call[0], call[1]))
        else:
            entries.append(item)
    return entries


def count_term(block: Any, row: str) -> dict[str, Any] | None:
    fields = source.named(block)
    trigger = fields.get("trigger")
    kind = COUNT_TRIGGERS.get(trigger)
    parameters = source.named(fields.get("parameters", []))
    raw_type = parameters.get("type")
    if kind is None or not isinstance(raw_type, str):
        report.drop_weight_modifier("designations", f"complex_trigger_modifier:{trigger}")
        return None
    mapped = renames.DISTRICT_TYPES.get(raw_type) if kind != "buildings" else renames.generic(raw_type)
    if mapped is None:
        report.drop_weight_modifier("designations", f"{trigger}:{raw_type}")
        return None
    mult = source.scalar(fields.get("mult"), 1)
    return {"kind": kind, "id": mapped, "mult": mult}


def designation_weight(block: Any, row: str) -> dict[str, Any]:
    base = 0
    modifier_rows: list[dict[str, Any]] = []
    counts: list[dict[str, Any]] = []
    for key, raw in expand_weight_entries(block):
        if key in ("base", "weight") and isinstance(raw, str):
            base = source.scalar(raw)
        elif key == "modifier" and isinstance(raw, list):
            compiled = weights.modifier_block(raw, "designations")
            if compiled is not None:
                modifier_rows.append(compiled)
        elif key == "complex_trigger_modifier" and isinstance(raw, list):
            term = count_term(raw, row)
            if term is not None:
                counts.append(term)
    return {"base": base, "modifiers": modifier_rows, "counts": counts}


def planet_modifier_blocks(block: Any) -> list[Any]:
    found: list[Any] = []
    for key, raw in source.pairs(block):
        if key == "planet_modifier" and isinstance(raw, list):
            found.append(raw)
        elif key == "inline_script":
            call = inline.inline_call(raw)
            if call and call[0].startswith(PLANET_MODIFIER_PREFIX):
                found += planet_modifier_blocks(inline.expand(call[0], call[1]))
    return found


def designation_row(key: str, block: Any) -> dict[str, Any] | None:
    row_id = renames.DESIGNATIONS[key]
    fields = source.named(block)
    with triggers.leaf_mode(DESIGNATION_SCALARS, DESIGNATION_BLOCKS):  # M50
        potential = weights.compile_row_condition(fields.get("potential", []), "designations", row_id, "potential")
    if potential is None:
        return None
    mapped: list[dict[str, Any]] = []
    for planet_block in planet_modifier_blocks(block):
        mapped += modifiers.map_modifiers(planet_block, "designations", row_id, INFLUENTIAL_JOBS)
    for item in block:
        call = inline.inline_call(item[1]) if item[0] == "inline_script" else None
        if call and call[0] == ENFORCER_SLOTS_SCRIPT:
            mapped.append({"key": "job-slots:enforcer", "value": source.scalar(call[1]["AMOUNT"])})
    return {
        "id": row_id,
        "potential": potential,
        "modifiers": mapped,
        "weight": designation_weight(fields.get("weight_modifier", []), row_id),
    }


def extract_designations() -> dict[str, Any]:
    rows = []
    for key, block in source.parse(DESIGNATION_FILE):
        if not isinstance(block, list) or not key.startswith("col_"):
            continue
        if key in renames.DESIGNATIONS:
            row = designation_row(key, block)
            if row is not None:
                rows.append(row)
        else:
            report.exclude_row("designations", key, "special colony type, wilderness, nomad or species-pack designation outside v1")
    constants = {
        "stickiness": source.variable("stickiness"),
        "stickinessLow": source.variable("stickiness_low"),
        "zoneRural": source.variable("zone_rural"),
        "zoneUrban": source.variable("zone_urban"),
        "ruralMaxSize": source.variable("rural_max_size"),
        "ruralOverMaxSize": source.variable("rural_over_max_size"),
    }
    return {"designations": rows, "constants": [constants]}


def extract_sector_types() -> dict[str, Any]:
    rows = []
    for path in SECTOR_FILES:
        for key, block in source.parse(path):
            if key not in SECTOR_TYPES:
                continue
            scores = source.named(source.named(block).get("system_scores", []))
            rows.append({"id": SECTOR_TYPES[key], "systemScore": source.scalar(scores["base"])})
    return {"sectorTypes": rows}


def resource_amounts(block: Any) -> dict[str, float]:
    amounts: dict[str, float] = {}
    for key, raw in source.pairs(block):
        resource = "minor-artifacts" if key == "minor_artifacts" else renames.resource(key)  # M29b
        if resource and isinstance(raw, str):
            amounts[resource] = source.scalar(raw)
    return amounts


def decision_costs(block: Any, row: str) -> list[dict[str, Any]]:
    resources = source.named(block).get("resources", [])
    tiers = []
    for key, raw in source.pairs(resources):
        if key != "cost" or not isinstance(raw, list):
            continue
        gate = source.named(raw).get("trigger")
        when = triggers.compile_block(gate) if gate else triggers.TRUE
        amounts = resource_amounts([item for item in source.pairs(raw) if item[0] != "trigger"])
        tiers.append({"when": when, "resources": amounts})
    return tiers


def allow_entries(block: Any) -> list[Any]:
    entries = source.pairs(block)
    branch = next((raw for key, raw in entries if key == "else"), None)
    if branch is not None:
        return [item for item in source.pairs(branch)]
    return [item for item in entries if item[0] != "if"]


def human_allow(entries: Any) -> list[Any]:
    result: list[Any] = []
    for item in source.pairs(entries):
        key, raw = item
        if key == "if" and isinstance(raw, list):
            limit = source.named(source.named(raw).get("limit", [])).get("owner", [])
            if isinstance(limit, list) and "is_ai" in source.named(limit):
                result += human_allow([entry for entry in raw if entry[0] != "limit"])
        elif key in ("else", "ELSE") and isinstance(raw, list):
            result += human_allow(raw)
        elif key == "custom_tooltip" and isinstance(raw, list):
            result += [entry for entry in raw if entry[0] not in TOOLTIP_TEXT_KEYS]
        else:
            result.append(item)
    return result


def change_class_ops(block: Any) -> list[dict[str, Any]]:
    ops: list[dict[str, Any]] = []
    for key, raw in source.pairs(block):
        if key == "change_pc" and isinstance(raw, str):
            target = renames.planet_class(raw)
            if target:
                ops.append({"op": "change-class", "to": target})
        elif key == "hidden_effect" and isinstance(raw, list):
            ops += change_class_ops(raw)
    return ops


def enactment_days(block: Any, row: str) -> dict[str, Any]:
    fields = source.named(block).get("enactment_time")
    if fields is None:
        return {"base": 0, "modifiers": []}
    return weights.compile_weight(fields, "decisions", guarded_row=row)


REGULATION_EFFECTS = {  # M50: forceofwill_scripted_effects.txt:2562-2600 scripted effects that add or remove the planet regulation modifier
    "add_default_planet_regulation_modifier": ("add-modifier", "planet_population_control"),
    "remove_default_planet_regulation_modifier": ("remove-modifier", "planet_population_control"),
    "add_gestalt_planet_regulation_modifier": ("add-modifier", "planet_population_control_gestalt"),
    "remove_gestalt_planet_regulation_modifier": ("remove-modifier", "planet_population_control_gestalt"),
}
STOPS_GROWTH = {"planet_population_control", "planet_population_control_gestalt"}  # M50: custom_tooltip STOPS_POPULATION_GROWTH (static_modifiers/08_static_modifiers_megacorp.txt:436, 445)
STOP_GROWTH_VALUE = -10


def effect_ops(block: Any, tier: int | None) -> list[dict[str, Any]]:
    ops: list[dict[str, Any]] = change_class_ops(block)
    if tier is not None:
        ops.append({"op": "set-capital", "tier": tier})
    entries = source.pairs(block)
    branch = next((raw for key, raw in entries if key in ("else", "ELSE")), None)
    for key, raw in entries if branch is None else source.pairs(branch):
        if key in ("if", "IF"):
            continue
        if key == "hidden_effect" and isinstance(raw, list):  # M29b: relay decisions wrap the modifier
            ops += [found for found in effect_ops(raw, None) if found["op"] != "change-class"]
        elif key == "space_owner" and isinstance(raw, list):  # M45: decision_toxify_world starts the situation on the colony's owner
            ops += [{"op": "start-situation", "situation": str(source.named(value)["type"]).replace("_", "-")} for name, value in source.pairs(raw) if name == "start_situation" and isinstance(value, list)]
        elif key == "add_modifier" and isinstance(raw, list):
            fields = source.named(raw)
            mapped = renames.DECISION_MODIFIERS.get(str(fields.get("modifier", "")).strip('"'))
            if mapped:
                ops.append({"op": "add-modifier", "modifier": mapped, "days": source.scalar(fields.get("days"), -1)})
        elif key == "remove_modifier" and isinstance(raw, str):
            mapped = renames.DECISION_MODIFIERS.get(raw.strip('"'))
            if mapped:
                ops.append({"op": "remove-modifier", "modifier": mapped})
        elif key in REGULATION_EFFECTS:
            op, name = REGULATION_EFFECTS[key]
            ops.append({"op": op, "modifier": renames.DECISION_MODIFIERS[name], **({"days": -1} if op == "add-modifier" else {})})
    return ops


def owner_scopes(entries: Any) -> Any:
    flat: list[Any] = []
    for item in entries:
        if item in (("exists", "from"), ("exists", "space_owner"), ("is_same_value", "from")):
            continue
        if isinstance(item, tuple) and item[0] == "space_owner" and isinstance(item[1], list):
            flat.extend(owner_scopes(item[1]))
        else:
            flat.append(item)
    return flat


def decision_row(key: str, block: Any) -> dict[str, Any] | None:
    row_id = renames.DECISIONS[key]
    fields = source.named(block)
    human = key in HUMAN_ALLOW_DECISIONS
    with triggers.building_mode() if human else nullcontext(), triggers.variant_mode() if human else nullcontext():
        potential = weights.compile_row_condition(triggers.without_absent_flags(owner_scopes(fields.get("potential", []))), "decisions", row_id, "potential")
        if potential is not None:
            potential = triggers.conjunction([potential, *(triggers.tech_gate(tech) for tech in fields.get("prerequisites", []))])
        if potential is None:
            return None
        entries = human_allow(fields.get("allow", [])) if human else allow_entries(fields.get("allow", []))
        allow = weights.compile_row_condition(triggers.without_absent_flags(entries), "decisions", row_id, "allow")
    ops = effect_ops(fields.get("effect", []), CAPITAL_DECISIONS.get(key))
    if allow is None or not ops:
        report.exclude_row("decisions", row_id, "effect does not map to a modifier")
        return None
    return {
        "id": row_id,
        "cost": decision_costs(block, row_id),
        "enactDays": enactment_days(block, row_id),
        "potential": potential,
        "allow": allow,
        "effect": ops,
        "aiWeight": weights.compile_weight(fields.get("ai_weight", []), "decisions", guarded_row=row_id),
    }


def decision_modifier_rows() -> list[dict[str, Any]]:
    static = tables_worlds.static_modifiers()
    rows = []
    for key, ours in renames.DECISION_MODIFIERS.items():
        mapped = modifiers.map_modifiers(static.get(key, []), "decisions", ours)
        if key in STOPS_GROWTH:
            mapped.append({"key": "pop-growth", "value": STOP_GROWTH_VALUE})
        for variant in tables_economy.capital_variants():
            if variant["modifier"] == ours and variant["stability"]:
                mapped.append({"key": "stability", "value": variant["stability"]})
        rows.append({"id": ours, "modifiers": mapped})
    return rows


def extract_decisions() -> dict[str, Any]:
    rows = []
    for path in DECISION_FILES:
        for key, block in source.parse(path):
            if key in renames.DECISIONS and isinstance(block, list):
                row = decision_row(key, block)
                if row is not None:
                    rows.append(row)
            elif key.startswith("decision_") and isinstance(block, list):
                report.exclude_row("decisions", key, "effect needs a system outside v1 (growth stop, expulsion, robot assembly, gestalt or always-off)")
    return {"decisions": rows, "modifiers": decision_modifier_rows()}
