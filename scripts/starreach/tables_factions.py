from __future__ import annotations

from typing import Any

import clausewitz as cw
import inline
import output
import renames
import report
import source
import tables_traditions
import triggers
import weights

FACTION_TYPES = ("imperialist", "isolationist", "progressive", "prosperity", "supremacist", "technologist", "totalitarian", "traditionalist", "xenoist")
FACTION_DIR = "common/pop_faction_types"
DEMAND_DIR = "common/inline_scripts/pop_faction_types/demands"
VARIABLES = ("faction_base_output", "media_conglomerate_multiplier", "promote_suppress_faction_unity_cost", "faction_promoted_attraction_mult", "faction_suppressed_attraction_mult", "fanatic_faction_suppressed_attraction_mult", "promote_suppress_faction_ai_unity_reserve")
DEFINES = ("POP_FACTION_APPROVAL_VERY_LOW", "POP_FACTION_APPROVAL_LOW", "POP_FACTION_APPROVAL_BASE", "POP_FACTION_APPROVAL_HIGH", "POP_FACTION_APPROVAL_VERY_HIGH", "LOW_HAPPINESS", "HIGH_HAPPINESS", "POP_FACTION_MIN_POTENTIAL_MEMBERS", "POP_FACTION_MIN_POTENTIAL_MEMBERS_FRACTION", "POP_FACTION_CREATION_COOLDOWN", "POP_FACTION_DESTRUCTION_DELAY", "POP_ETHOS_MIN_ATTRACTION", "BASE_POLITICAL_POWER")
BAND_MODIFIERS = {
    "approvalVeryLowHappiness": "faction_approval_very_low",
    "approvalLowHappiness": "faction_approval_low",
    "approvalHighHappiness": "faction_approval_high",
    "approvalVeryHighHappiness": "faction_approval_very_high",
}
DOCUMENTED_CONSTANTS = {"demandScale": 100, "aiSuppressSupport": 0.25, "outputPopsUnit": 7, "gameStartDays": 3600}
DIVERGENCE_DEFINES = ("POP_ETHOS_DIVERGENCE_INTERVAL", "POP_ETHOS_DIVERGENCE_RATE_MULT", "POP_ETHOS_DIVERGENCE_SIZE_CHANGE_MIN", "POP_ETHOS_DIVERGENCE_SIZE_CHANGE_MAX")
DAYS_PER_MONTH = 30
GLOBAL_DEMAND_IDS = {
    "faction_demand_HAPPY_WE_RULE": "ruler-shares-ethic",
    "faction_demand_HATE_RULER_ETHICS": "ruler-opposed-ethic",
    "faction_demand_ACCEPTABLE_RULER_ETHICS": "ruler-diverges",
    "faction_demand_REPRESENTED_ON_COUNCIL": "council-representation",
}
ETHIC_FLAGS = {
    "is_pacifist": "pacifist",
    "is_militarist": "militarist",
    "is_materialist": "materialist",
    "is_egalitarian": "egalitarian",
    "is_authoritarian": "authoritarian",
    "is_xenophobe": "xenophobe",
}
CONSTANT_FALSE = {"has_force_of_will_dlc", "is_faction_extorted", "is_faction_valid"}
CONSTANT_TRUE = {"is_faction_allowed"}
RESOLUTION_PREFIX = "galcom_resolution_passed_"


def entry(key: str, value: Any) -> cw.Entry:
    return cw.Entry(key, value, "=")


def constant(value: bool) -> cw.Entry:
    return entry("always", "yes" if value else "no")


def ethic_pair(base: str, raw: Any) -> cw.Entry:
    present = entry("OR", [entry("has_ethic", f"ethic_{base}"), entry("has_ethic", f"ethic_fanatic_{base}")])
    return present if triggers.truthy(raw) else entry("NOT", [present])


def block_has_key(block: Any, names: tuple[str, ...]) -> bool:
    pairs = source.pairs(block)
    return any(key in names or block_has_key(raw, names) for key, raw in pairs)


def leader_ethic(block: Any) -> str | None:
    ethic = next((raw for key, raw in block if key == "has_ethic" and isinstance(raw, str)), None)
    return ethic if block_has_key(block, ("is_councilor", "is_ruler")) else None


def rewrite(block: Any, in_ruler: bool = False) -> Any:
    if not isinstance(block, list):
        return block
    if not all(isinstance(item, tuple) for item in block):
        return block
    result: list[Any] = []
    for item in block:
        key, raw = item
        if key == "ruler?" and isinstance(raw, list):
            result.append(entry("AND", rewrite(raw, True)))
        elif in_ruler and key == "has_ethic":
            result.append(entry("ruler_has_ethic", raw))
        elif in_ruler and key == "switch":
            result.append(entry("ruler_ethic_in_empire", "yes"))
        elif in_ruler and key == "exists":
            continue
        elif key == "any_owned_leader" and isinstance(raw, list) and leader_ethic(raw) is not None:
            result.append(entry("council_has_ethic", leader_ethic(raw)))
        elif key == "has_country_flag" and isinstance(raw, str) and raw.startswith(RESOLUTION_PREFIX):
            result.append(entry("resolution_flag", raw[len(RESOLUTION_PREFIX):]))
        elif key in ETHIC_FLAGS:
            result.append(ethic_pair(ETHIC_FLAGS[key], raw))
        elif key in CONSTANT_FALSE:
            result.append(constant(triggers.truthy(raw) is False))
        elif key in CONSTANT_TRUE:
            result.append(constant(triggers.truthy(raw)))
        elif key == "ideology?":
            result.append(constant(False))
        else:
            result.append(cw.Entry(key, rewrite(raw, in_ruler), cw.op_of(item)))
    return result


def compile_part(block: Any, table: str, row: str, field: str) -> dict[str, Any] | None:
    return weights.compile_row_condition(tables_traditions.normalize(rewrite(block)), table, row, field)


def expanded_demands(name: str) -> list[Any]:
    found: list[Any] = []
    for key, value in source.parse(f"{DEMAND_DIR}/{name}.txt"):
        if key == "demand" and isinstance(value, list):
            found.append(value)
        elif key == "inline_script":
            call = inline.inline_call(value)
            if call is not None:
                found += [block for inner, block in inline.expand(call[0], call[1]) if inner == "demand" and isinstance(block, list)]
    return found


def demand_id(faction: str, fields: dict[str, Any]) -> str:
    title = str(fields.get("title", "")).strip(chr(34))
    if title == "LABEL_NA":
        title = str(fields.get("unfulfilled_title", "")).strip(chr(34))
    return GLOBAL_DEMAND_IDS.get(title) or renames.generic(title.lower())


def demand_row(faction: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = f"{faction}/{demand_id(faction, fields)}"
    potential = compile_part(fields.get("potential", []), "faction-demands", row_id, "potential")
    trigger = compile_part(fields.get("trigger", []), "faction-demands", row_id, "trigger")
    if potential is None or trigger is None:
        return None
    if triggers.is_const(potential, False):
        report.exclude_row("faction-demands", row_id, "potential reads a flag or relation Starreach does not model")
        return None
    return {
        "id": demand_id(faction, fields),
        "potential": potential,
        "trigger": trigger,
        "fulfilled": source.scalar(fields["fulfilled_effect"]),
        "unfulfilled": source.scalar(fields["unfulfilled_effect"]),
        "council": fields.get("council_demand") == "yes",
    }


def leader_weight(block: Any) -> dict[str, Any]:
    base = 100.0
    classes: dict[str, float] = {}
    for key, raw in source.pairs(block):
        if key == "base":
            base = source.scalar(raw)
        elif key == "modifier":
            fields = source.named(raw)
            if "leader_class" in fields and "factor" in fields:
                classes[fields["leader_class"]] = source.scalar(fields["factor"])
    return {"base": base, "classFactors": classes}


def faction_row(name: str) -> dict[str, Any] | None:
    block = source.named(source.parse(f"{FACTION_DIR}/00_{name}.txt"))[name]
    fields = source.named(block)
    ethic = renames.ethic_id(fields["guiding_ethic"])
    potential = compile_part(fields.get("is_potential", []), "factions", name, "potential")
    if ethic is None or potential is None:
        return None
    demands = [row for raw in expanded_demands(name) if (row := demand_row(name, raw)) is not None]
    return {
        "id": name,
        "ethic": ethic,
        "potential": potential,
        "attraction": source.scalar(source.named(fields["attraction"])["base"]),
        "leader": leader_weight(fields["leader"]),
        "demands": sorted(demands, key=lambda row: row["id"]),
    }


def static_modifiers() -> dict[str, Any]:
    named: dict[str, Any] = {}
    for path in ("common/static_modifiers/00_static_modifiers.txt", "common/static_modifiers/04_static_modifiers_factions.txt"):
        named.update(source.named(source.parse(path)))
    return named


def modifier_value(table: dict[str, Any], name: str, key: str) -> Any:
    return source.scalar(source.named(table[name])[key])


def extract_factions() -> dict[str, Any]:
    rows = [row for name in FACTION_TYPES if (row := faction_row(name)) is not None]
    table = static_modifiers()
    constants: dict[str, Any] = {output.camel(name): source.variable(name) for name in VARIABLES}
    constants.update({output.camel(name): source.define(name) for name in DEFINES})
    constants.update({field: modifier_value(table, name, "pop_happiness") for field, name in BAND_MODIFIERS.items()})
    constants["governmentAttraction"] = modifier_value(table, "pop_happiness_positive", "pop_government_ethic_attraction")
    constants["promotedAttraction"] = modifier_value(table, "promoted_xenophile", "pop_ethic_xenophile_attraction_mult")
    constants["suppressedAttraction"] = modifier_value(table, "suppressed_xenophile", "pop_ethic_xenophile_attraction_mult")
    constants["suppressedApproval"] = modifier_value(table, "suppressed_faction", "faction_approval")
    constants["gameStartOutput"] = modifier_value(table, "game_start", "pop_factions_produces_mult")
    constants.update(DOCUMENTED_CONSTANTS)
    interval, rate, low, high = (source.define(name) for name in DIVERGENCE_DEFINES)
    constants["ethicsDrift"] = round(rate * (low + high) / 2 * DAYS_PER_MONTH / interval, 6)
    return {"factions": output.sorted_rows(rows), "constants": [constants]}
