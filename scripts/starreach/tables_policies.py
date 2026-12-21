from __future__ import annotations

from typing import Any

from contextlib import contextmanager
from typing import Any, Iterator

import clausewitz as cw
import modifiers
import output
import renames
import report
import source
import tables_community
import tables_traditions
import triggers
import weights

POLICY_FILES = {
    "common/policies/00_policies.txt": None,
    "common/policies/02_policies_grand_archive.txt": {"space_fauna_growth"},
    "common/policies/05_policies_nomads.txt": {"nomad_border_policy", "nomad_deterrence"},
    "common/policies/06_policies_fleets_and_starbases.txt": {"fleet_doctrine", "weapon_preference", "defense_preference", "defense_platform_protocols"},
}
CONTACT_FLAG = "has_encountered_other_empire"  # set by story.7 (events/story_events.txt:1907) on first contact with a default country, and on contact with a fallen empire (on_action_events_1.txt:3431)
CONTACT_TYPES = ("default", "fallen_empire", "awakened_fallen_empire")
PREFERRED_FLAG = "preferred_"  # game_start.140 rolls each preference and the option's on_enabled raises this flag (06_policies_fleets_and_starbases.txt:5)
EXTRA_PEER_OPS = {"is-subject", "has-policy-flag"}
POLICY_CONSTANTS = {"has_nomads_dlc": True}  # the Nomads DLC is in scope (BRIEF)
FREED_TRIGGERS = ("has_country_flag", "is_homicidal")  # tradition constants that would hide the preference flags and the homicidal civics
EDICT_FILES = ("common/edicts/00_edicts.txt", "common/edicts/01_campaigns.txt")  # M57b
PERPETUAL = -1
DEFAULT_POLICY_WEIGHT = 100
NO_WEIGHT_BLOCK = 0
SIZE_MULTIPLIER = "value:edict_size_effect"
UNSUPPORTED_RESOURCES = {"living-metal"}
STATIC_MODIFIER_FILE = "common/static_modifiers/00_static_modifiers.txt"
EDICT_DEFINES = ("NUM_TRADITIONS_FOR_EDICTS",)
POLICY_DEFINES = ("POLICY_YEARS",)
POTENTIAL_OVERRIDES = {
    "refugees": {"op": "not", "arg": {"op": "gestalt", "value": True}},
    "artificial-intelligence-policy": triggers.conjunction([
        {"op": "not", "arg": {"op": "gestalt", "value": True}},
        triggers.disjunction([
            {"op": "has-technology", "value": "synthetic-workers"},
            {"op": "has-technology", "value": "sapient-ai"},
        ]),
    ]),
}


def bare_tokens(block: Any) -> list[str]:
    return [item for item in block if isinstance(item, str)] if isinstance(block, list) else []


def blocks_named(block: Any, name: str) -> list[Any]:
    return [raw for key, raw in source.pairs(block) if key == name]


def resource_stock_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    compared = next(item for item in block if item[0] == "amount")
    ours = renames.resource(str(fields["type"]))
    if ours is None or ours in UNSUPPORTED_RESOURCES:
        raise triggers.UnknownTrigger(f"has_resource:{fields['type']}")
    return {"op": "has-resource", "resource": ours, "cmp": cw.op_of(compared), "value": source.scalar(compared[1])}


EDICT_SCALARS = {
    "has_active_tradition": triggers.active_tradition_leaf,
    "has_edict": lambda raw, entry_op: {"op": "has-edict", "value": renames.generic(raw)},
}
EDICT_BLOCKS = {"has_resource": resource_stock_leaf}


def compiled(block: Any, table: str, row: str, field: str) -> dict[str, Any] | None:
    if table == "policies":
        with policy_mode():
            return weights.compile_row_condition(tables_traditions.normalize(block), table, row, field)
    with triggers.leaf_mode(EDICT_SCALARS, EDICT_BLOCKS):  # M57b
        return weights.compile_row_condition(tables_traditions.normalize(block), table, row, field)


def country_flag_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    name = str(raw).strip(chr(34))
    if name == CONTACT_FLAG:
        return {"op": "any-peer", "scope": "any-contact", "arg": triggers.disjunction([{"op": "country-type", "value": kind} for kind in CONTACT_TYPES])}
    if name.startswith(PREFERRED_FLAG):
        return {"op": "has-policy-flag", "value": renames.generic(name)}
    return tables_community.country_flag_leaf(raw, entry_op)


def monthly_income_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    compared = next(item for item in block if item[0] == "value")
    ours = renames.resource(str(fields["resource"]))
    if ours is None:
        raise triggers.UnknownTrigger(f"has_monthly_income:{fields['resource']}")
    return {"op": "income", "resource": ours, "cmp": cw.op_of(compared), "value": source.scalar(compared[1])}


def stockpile_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    compared = next(item for item in block if item[0] == "value")
    ours = renames.resource(str(fields["resource"]))
    if ours is None:
        raise triggers.UnknownTrigger(f"resource_stockpile_compare:{fields['resource']}")
    return {"op": "has-resource", "resource": ours, "cmp": cw.op_of(compared), "value": source.scalar(compared[1])}


def communications_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    if (entry_op, source.scalar(raw)) not in ((">", 0), (">=", 1)):
        raise triggers.UnknownTrigger("num_communications")
    return {"op": "any-peer", "scope": "any-contact", "arg": triggers.TRUE}


def owned_species_leaf(block: Any) -> dict[str, Any]:
    if source.pairs(block) and {key for key, _ in source.pairs(block)} == {"NOT"}:  # scripted has_encountered_other_species: a second species that is not the founder's and is not mechanical
        return {"op": "multi-species", "value": True}
    return tables_community.species_leaf(block)


def border_pops_leaf(block: Any) -> dict[str, Any]:
    if set(source.named(block)) - {"always", "any_owned_pop_group"}:  # the traditions normaliser has already turned any_owned_pop_group into always
        raise triggers.UnknownTrigger("any_planet_within_border")
    return {"op": "has-pre-sapients", "value": True}


def relative_power_leaf(block: Any) -> dict[str, Any]:
    return tables_community.relative_power_leaf([cw.Entry("who", "prev", "=") if item[0] == "who" else item for item in block])  # inside any_neighbor_country / any_relation the policy owner is root, the community scope's prev


POLICY_SCALARS = {
    "has_country_flag": country_flag_leaf,
    "has_valid_ai_personality": lambda raw, entry_op: triggers.boolean_leaf("valid-personality", raw),
    "has_ai_expansion_plan": lambda raw, entry_op: triggers.boolean_leaf("has-expansion-plan", raw),
    "num_rivals": lambda raw, entry_op: triggers.comparison("num-rivals", entry_op, raw),
    "num_waystation_pacts": lambda raw, entry_op: triggers.comparison("num-waystation-pacts", entry_op, raw),
    "has_communications": lambda raw, entry_op: {"op": "relation", "who": tables_community.relation_who(raw), "check": "contact", "value": True},
    "has_policy_flag": lambda raw, entry_op: {"op": "has-policy-flag", "value": renames.generic(raw)},
    "has_global_flag": lambda raw, entry_op: triggers.TRUE if str(raw) == "game_started" else triggers.global_flag_leaf(raw),
    "num_communications": communications_leaf,
    "has_crisis_perk": lambda raw, entry_op: triggers.FALSE,  # menace perks need the player crisis menace economy (tables_community has_menace_perk)
}


POLICY_BLOCKS = {
    "relative_power": relative_power_leaf,
    "overlord?": tables_community.overlord_scope_leaf,
    "any_owned_species": owned_species_leaf,
    "any_planet_within_border": border_pops_leaf,
    "has_monthly_income": monthly_income_leaf,
    "resource_stockpile_compare": stockpile_leaf,
}


@contextmanager
def policy_mode() -> Iterator[None]:
    added = EXTRA_PEER_OPS - tables_community.PEER_OPS
    tables_community.PEER_OPS |= added
    tables_community.CONTACT_OPS |= added
    saved = dict(tables_traditions.CONSTANT_TRIGGERS)
    for key in FREED_TRIGGERS:
        tables_traditions.CONSTANT_TRIGGERS.pop(key, None)
    tables_traditions.CONSTANT_TRIGGERS.update(POLICY_CONSTANTS)
    try:
        with tables_community.community_mode(), triggers.leaf_mode(POLICY_SCALARS, POLICY_BLOCKS):
            yield
    finally:
        tables_community.PEER_OPS -= added
        tables_community.CONTACT_OPS -= added
        tables_traditions.CONSTANT_TRIGGERS.clear()
        tables_traditions.CONSTANT_TRIGGERS.update(saved)


def ai_weight_block(fields: dict[str, Any]) -> Any:
    return next((raw for key, raw in fields.items() if key.lower() == "ai_weight"), None)


def weight(block: Any, default: float, row: str, table: str) -> dict[str, Any]:
    if not isinstance(block, list):
        return {"base": default, "modifiers": []}
    with policy_mode():
        found = tables_traditions.weight_of(block, row, table)
    if table == "policies" and not any(key in ("weight", "base", "factor") for key, _ in source.pairs(block)):
        found["base"] = DEFAULT_POLICY_WEIGHT  # 00_policies.txt:7 "Base AI-weight is 100, if unchanged"
    return found


def conversions(block: Any) -> dict[str, float]:
    found: dict[str, float] = {}
    for key, raw in source.pairs(block):
        if key == "set_trade_conversions" and isinstance(raw, list):
            for resource, amount in source.pairs(raw):
                ours = renames.resource(resource)
                if ours is not None and isinstance(amount, str):
                    found[ours] = source.scalar(amount)
        elif isinstance(raw, list):
            found.update(conversions(raw))
    return found


def option_row(group_id: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    name = fields["name"]
    row_id = f"{group_id}/{renames.generic(name)}"
    potential = compiled(fields.get("potential", []), "policies", row_id, "potential")
    valid = compiled(fields.get("valid", []), "policies", row_id, "valid")
    if potential is None or valid is None:
        return None
    mapped = modifiers.map_modifiers(fields.get("modifier", []), "policies", row_id)
    flags = [renames.generic(flag) for flag in bare_tokens(fields.get("policy_flags", []))]
    flags += [renames.generic(raw) for key, raw in source.pairs(fields.get("on_enabled", [])) if key == "set_country_flag" and str(raw).startswith(PREFERRED_FLAG)]
    trade = conversions(fields.get("on_enabled", []))
    return {
        "id": renames.generic(name),
        "potential": potential,
        "valid": valid,
        "neutral": not source.pairs(fields.get("modifier", [])),
        "flags": flags,
        "conversions": trade,
        "modifiers": mapped,
        "weight": weight(ai_weight_block(fields), NO_WEIGHT_BLOCK, f"{group_id}/{renames.generic(name)}", "policies"),  # saves: an option without an ai_weight block loses to every weighted option
    }


def group_row(key: str, block: Any) -> dict[str, Any] | None:
    group_id = renames.generic(key)
    fields = source.named(block)
    potential = POTENTIAL_OVERRIDES.get(group_id) or compiled(fields.get("potential", []), "policies", group_id, "potential")
    allow = compiled(fields.get("allow", []), "policies", group_id, "allow")
    if potential is None or allow is None:
        return None
    options = [row for raw in blocks_named(block, "option") if (row := option_row(group_id, raw)) is not None]
    if not any(row["modifiers"] or row["flags"] or row["conversions"] for row in options):
        report.exclude_row("policies", group_id, "no option compiles with a mapped modifier, flag or conversion")
        return None
    return {"id": group_id, "potential": potential, "allow": allow, "options": options}


def extract_policies() -> dict[str, Any]:
    groups = []
    for file, only in POLICY_FILES.items():
        for key, block in source.parse(file):
            if isinstance(block, list) and isinstance(key, str) and (only is None or key in only):
                row = group_row(key, block)
                if row is not None:
                    groups.append(row)
    return {
        "groups": output.sorted_rows(groups),
        "constants": [{output.camel(name): source.define(name) for name in POLICY_DEFINES}],
    }


def resource_amounts(blocks: list[Any]) -> tuple[dict[str, float], bool] | None:
    amounts: dict[str, float] = {}
    sized = False
    for block in blocks:
        for resource, raw in source.pairs(block):
            if resource == "multiplier":
                sized = sized or raw == SIZE_MULTIPLIER
                continue
            ours = renames.resource(resource)
            if ours is None or ours in UNSUPPORTED_RESOURCES or not isinstance(raw, str):
                return None
            amounts[ours] = amounts.get(ours, 0) + source.scalar(raw)
    return amounts, sized


def edict_row(key: str, block: Any) -> dict[str, Any] | None:
    row_id = renames.generic(key)
    fields = source.named(block)
    if source.scalar(fields.get("length")) != PERPETUAL:
        report.exclude_row("edicts", row_id, "timed edict")
        return None
    resources = source.named(fields.get("resources", []))
    cost = resource_amounts(blocks_named(fields.get("resources", []), "cost"))
    upkeep = resource_amounts(blocks_named(fields.get("resources", []), "upkeep"))
    if not resources or cost is None or upkeep is None:
        report.exclude_row("edicts", row_id, "cost in a resource or script value Starreach does not have")
        return None
    mapped = modifiers.map_modifiers(fields.get("modifier", []), "edicts", row_id)
    if not mapped:
        report.exclude_row("edicts", row_id, "no mapped modifier")
        return None
    prerequisites = [{"op": "has-technology", "value": renames.generic(tech)} for tech in fields.get("prerequisites", []) if isinstance(tech, str)]
    for name, group in source.pairs(fields.get("prerequisites", [])):  # M57b: ship edicts list `OR = { tech tech }`
        if name == "OR" and isinstance(group, list):
            prerequisites.append(triggers.disjunction([{"op": "has-technology", "value": renames.generic(tech)} for tech in group if isinstance(tech, str)]))
    potential = compiled(fields.get("potential", []), "edicts", row_id, "potential")
    allow = compiled(fields.get("allow", []), "edicts", row_id, "allow")
    if potential is None or allow is None:
        return None
    return {
        "id": row_id,
        "potential": triggers.conjunction([potential, *prerequisites]),
        "allow": allow,
        "cost": cost[0],
        "upkeep": upkeep[0],
        "sized": cost[1] and upkeep[1],
        "modifiers": mapped,
        "weight": weight(fields.get("ai_weight"), DEFAULT_POLICY_WEIGHT, row_id, "edicts"),
    }


def extract_edicts() -> dict[str, Any]:
    rows = []
    for file in EDICT_FILES:
        for key, block in source.parse(file):
            if isinstance(block, list) and isinstance(key, str) and not key.startswith("@"):
                row = edict_row(key, block)
                if row is not None:
                    rows.append(row)
    constants = {output.camel(name): source.define(name) for name in EDICT_DEFINES}
    constants["edictSizeEffect"] = source.scalar(source.named(source.named(source.parse("common/script_values/00_script_values.txt"))["edict_size_effect"])["base"])  # :619-623
    constants["edictFundBase"] = source.scalar(source.named(source.named(source.parse(STATIC_MODIFIER_FILE))["empire_base"])["country_edict_fund_add"])  # empire_base :15
    return {"edicts": output.sorted_rows(rows), "constants": [constants]}
