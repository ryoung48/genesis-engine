from __future__ import annotations

import re
from typing import Any

import clausewitz as cw
import modifiers
import renames
import report
import source
import story_effects
import tables_deposits
import tables_enclaves
import tables_situations_m26 as m26
import triggers
import weights

TABLE = "origin-chains"
SPAWN_FILE = "common/scripted_effects/federations_event_effects.txt"
PROJECT_FILE = "common/special_projects/00_projects_federations.txt"
LADDER_FILE = "common/scripted_effects/first_contact_dlc_effects.txt"
DOORSTEP_EVENTS = ("origin.1001", "origin.1000", "origin.1005", "origin.1010", "origin.1011", "origin.1013", "origin.1015", "origin.1020", "origin.1021", "origin.1025", "origin.1035", "origin.1040", "origin.1050")
FOTD_EVENTS = ("origin.6000", "origin.6005", "origin.6006", "origin.6010", "origin.6011", "origin.6012", "origin.6015", "origin.6020", "origin.6025")
SPAWN_EFFECTS = {"spawn_shattered_ring_guaranteed_1_effect": 1, "spawn_shattered_ring_guaranteed_2_effect": 2}
BLOCKER_EFFECT = "shattered_ring_blocker_effect"
COLONIZE_EVENT = "origin.3155"
YEAR_DAYS = 360
CRASH_TARGET = "crashsite"
TEXT_FLAGS = {f"{prefix}{index}" for prefix in ("base", "end") for index in range(1, 5)}
SCOPED = {"owner", "root", "capital_scope", "solar_system", "hidden_effect", "this", "from", "random_owned_pop_group", "random_megastructure"}
IGNORED = {
    "custom_tooltip", "save_event_target_as", "set_site_progress_locked", "exile_leader_as", "clear_global_event_target", "set_faction_hostility", "set_fleet_stance",
    "set_aggro_range", "set_aggro_range_measure_from", "set_location", "set_owner", "create_ship", "set_fleet_flag", "name", "add_timeline_event", "save_global_event_target_as",
    "set_megastructure_flag", "set_star_flag", "set_planet_flag", "create_message", "tooltip", "trigger", "allow", "ai_chance", "limit", "specimen", "create_fleet",
}
LEADER_TARGETS = {"event_target:fotd_Leader": "offered", "event_target:fotd_Leader_accepted": "hired"}
DISTRICTS = {"district_generator": "generator", "district_mining": "mining", "district_farming": "farming"}
TRAITS = {
    "leader_trait_substance_abuser": "substance-abuser",
    "leader_trait_stubborn": "stubborn",
    "leader_trait_adaptable": "adaptable",
    "leader_trait_arrested_development": "arrested-development",
    "leader_trait_fotd_scientist": "fotd-scientist",
    "leader_trait_fotd_commander": "fotd-commander",
}
LADDERS = {
    "terraforming_tech": "add_terraforming_tech",
    "unity_tech": "add_unity_tech",
    "cloaking_tech": "add_cloaking_tech",
    "laser_tech": "add_laser_tech",
    "mining_tech": "add_mining_tech",
    "building_tech": "add_building_tech",
}
COST_FLAGS = ("slowed_science_ships", "slowed_first_contact", "support_speratists", "stop_communing_with_shroud", "have_no_voice")
DEFICIT_FLAGS = {
    "mineral_seperatist_deficit": "minerals",
    "food_seperatist_deficit": "food",
    "energy_seperatist_deficit": "energy",
    "alloy_seperatist_deficit": "alloys",
    "consumer_goods_seperatist_deficit": "consumer-goods",
}
TRIGGER_OVERRIDES: dict[str, list[tuple[str, Any]]] = {
    "origin.6000": [("has_origin", "origin_fear_of_the_dark"), ("NOT", [("has_country_flag", "angered_seperatists")])],
    "origin.6010": [],
    "origin.1050": [],
}
UNMODELLED_AVAILABILITY = "any_system"
DEFICIT_STAGE = "has_deficit_situation_stage"
UNBUILT_COSTS = ("leave_federation", "break_defensive_pact", "break_migration_pact")
STOCK_COMPARE = "resource_stockpile_compare"
SUPPORT_TRIGGER = "support_seperatist_deficit_trigger"
SUCCESS_EVENT = re.compile(r"'id', '(origin\.\d+)'\)(?:, \('days', '(\d+)'\))?")


def ctx_of(row: str, place: str) -> dict[str, Any]:
    return {"table": TABLE, "row": row, "depth": 0, "seen": frozenset(), "place": place}


def entry(key: str, value: Any) -> Any:
    return cw.Entry(key, value, "=")


def predicate(block: Any, row: str, field: str) -> dict[str, Any]:
    return m26.predicate(block, row, field, triggers.FALSE)


def trait_id(name: Any) -> str:
    return TRAITS.get(str(name), renames.generic(str(name).removeprefix("leader_trait_")))


def limit_of(block: Any) -> Any:
    return next((value for key, value in block if key == "limit" and isinstance(value, list)), [])


def leader_traits(entries: Any) -> tuple[list[str], list[str]]:
    has: list[str] = []
    lacks: list[str] = []
    for key, value in source.pairs(entries):
        if key in ("has_trait", "has_trait_tier1or2"):
            has.append(trait_id(value if isinstance(value, str) else source.named(value).get("TRAIT")))
        elif key == "NOT" and isinstance(value, list):
            inner_has, inner_lacks = leader_traits(value)
            lacks += inner_has
            has += inner_lacks
        elif key in ("AND", "OR", "NOR") and isinstance(value, list):
            inner_has, inner_lacks = leader_traits(value)
            has += inner_has
            lacks += inner_lacks
    return has, lacks


def delay_of(raw: Any) -> dict[str, Any]:
    fields = source.named(raw)
    return {"op": "schedule", "event": str(fields["id"]), "days": int(source.scalar(fields.get("days"), 0)), "random": int(source.scalar(fields.get("random"), 0))}


def vermin_op(items: list[tuple[str, Any]], created: Any) -> dict[str, Any] | None:
    if source.named(created).get("type") != "amoeba":
        return None
    count = 1
    at = "gateway"
    for key, value in items:
        if key != "last_created_country":
            continue
        text = str(value)
        loop = re.search(r"'count', '(\d+)'", text)
        if loop:
            count = int(loop.group(1))
        if "root.capital_scope" in text:
            at = "capital"
    return {"op": "vermin", "count": count, "at": at}


def available(raw: Any) -> list[Any]:
    return [item for item in raw if not (item[0] == "modifier" and UNMODELLED_AVAILABILITY in str(item[1]))]


def chance_op(block: Any, row: str, context: dict[str, Any]) -> list[dict[str, Any]]:
    branches = []
    for chance, raw in source.pairs(block):
        if not (isinstance(raw, list) and isinstance(source.scalar(chance), (int, float))):
            continue
        gated = [item for item in available(raw) if item[0] == "modifier"]
        deficit = any(DEFICIT_STAGE in str(item) for item in gated)
        pseudo = [entry("base", str(chance))] + [entry("modifier", triggers.without_absent_flags(m26.unwrap(item[1]))) for item in gated if DEFICIT_STAGE not in str(item)]
        weight = weights.compile_weight(pseudo, TABLE, 0, row)
        if weight["base"] <= 0:
            continue
        flags = {name for name in UNBUILT_COSTS if name in str(raw)}
        if flags:
            report.exclude_row(TABLE, f"{row}:{sorted(flags)[0]}", "the cost breaks a defensive pact, migration pact or federation membership; this model has no operation that ends them")
            continue
        branches.append({"weight": weight, "deficit": deficit, "ops": ops_of([item for item in raw if item[0] != "modifier"], row, context)})
    if not branches or all(not branch["ops"] for branch in branches):
        return []
    return [{"op": "chance", "branches": branches}]


def timed_modifier(raw: Any, row: str) -> list[dict[str, Any]]:
    fields = source.named(raw)
    name = story_effects.bare(fields.get("modifier", ""))
    block = story_effects.static_blocks().get(name)
    mapped = modifiers.map_modifiers(block, TABLE, row) if block is not None else []
    if not mapped:
        report.unmapped_modifier(TABLE, row, f"effect:add_modifier:{name}")
        return []
    days = source.scalar(fields.get("days"), 0) or source.scalar(fields.get("years"), 0) * YEAR_DAYS or -1
    return [{"op": "modifier", "modifiers": mapped, "days": days}]


def stock_needs(allow: Any) -> list[dict[str, Any]]:
    needs = []
    for key, value in source.pairs(allow):
        if key != STOCK_COMPARE or not isinstance(value, list):
            continue
        fields = source.named(value)
        compare = next(raw for name, raw in value if name == "value")
        needs.append({"resource": renames.resource(str(fields["resource"])), "amount": source.scalar(str(compare)), "perDecade": "decades_since_game_start" in str(fields.get("mult", ""))})
    return needs


def if_ops(items: list[tuple[str, Any]], index: int, row: str, context: dict[str, Any]) -> tuple[list[dict[str, Any]], int]:
    chain = []
    other: list[dict[str, Any]] = []
    key, raw = items[index]
    chain.append((limit_of(raw), ops_of([item for item in raw if item[0] != "limit"], row, context)))
    index += 1
    while index < len(items) and items[index][0] in ("else_if", "else"):
        kind, branch = items[index]
        index += 1
        inner = ops_of([item for item in branch if item[0] != "limit"], row, context)
        if kind == "else_if":
            chain.append((limit_of(branch), inner))
        else:
            other = inner
    if "has_tech_option" in str(chain[0][0]):
        return chain[0][1], index
    for condition, body in reversed(chain):
        if "has_trait" in str(condition):
            has, lacks = leader_traits(condition)
            other = [{"op": "leader-if", "has": has, "lacks": lacks, "then": body, "else": other, "legend": context.get("legend", "")}]  # M42b
        else:
            other = [{"op": "when", "test": predicate(condition, row, "if limit"), "then": body, "else": other}]
    return other, index


LEAF_HOOKS: list[Any] = []  # M42b: the Paragons chains register leaf handlers that run before the origin ones


def leaf_ops(key: str, raw: Any, row: str, context: dict[str, Any]) -> list[dict[str, Any]] | None:
    for hook in LEAF_HOOKS:  # M42b
        hooked = hook(key, raw, row, context)
        if hooked is not None:
            return hooked
    if key in ("country_event", "ship_event", "planet_event", "fleet_event", "carrier_event") and isinstance(raw, list):
        return [delay_of(raw)]
    if key == "set_country_flag" and isinstance(raw, str):
        return [] if raw in TEXT_FLAGS else [{"op": "flag", "flag": story_effects.bare(raw).split("@")[0]}]
    if key == "set_timed_country_flag" and isinstance(raw, list):
        fields = source.named(raw)
        return [{"op": "timed-flag", "flag": story_effects.bare(fields["flag"]), "days": int(source.scalar(fields["days"], 0))}]
    if key == "remove_country_flag" and isinstance(raw, str):
        return [] if raw in TEXT_FLAGS else [{"op": "clear-flag", "flag": raw}]
    if key == "while" and isinstance(raw, list) and "remove_district" in str(raw):
        district = next(DISTRICTS[str(value)] for name, value in raw if name == "remove_district" and str(value) in DISTRICTS)
        return [{"op": "remove-districts", "district": district, "count": int(source.scalar(source.named(raw)["count"], 1))}]
    if key == "add_planet_devastation":
        return [{"op": "devastate", "amount": source.scalar(raw)}]
    if key == "enable_special_project" and isinstance(raw, list):
        return [{"op": "project", "project": story_effects.project_id(story_effects.bare(source.named(raw)["name"]))}]
    if key == "create_archaeological_site" and isinstance(raw, str):
        return [{"op": "site", "site": story_effects.site_id(story_effects.bare(raw)), "place": "here"}]
    if key == "random_system_planet" and isinstance(raw, list) and "save_event_target_as" in str(raw):
        return [{"op": "pick-target", "key": CRASH_TARGET}]
    if key == "spawn_megastructure":
        return [{"op": "gateway"}]
    if key == "create_leader" and isinstance(raw, list):
        fields = source.named(raw)
        return [{"op": "leader-offer", "class": str(fields["class"]), "level": int(source.scalar(fields["skill"], 1)), "traits": []}]
    if key == "clone_leader":
        return [{"op": "leader-hire"}]
    if key == "kill_leader":
        return [{"op": "leader-kill", "which": context.get("leader", "offered")}]
    if key in ("add_trait", "remove_trait"):
        return [{"op": "leader-trait", "trait": trait_id(source.named(raw).get("trait") if isinstance(raw, list) else raw), "add": key == "add_trait"}]
    if key == "kill_single_pop":
        return [{"op": "kill-pop"}]
    if key == "give_technology":
        name = source.named(raw).get("tech") if isinstance(raw, list) else raw
        return [{"op": "grant-tech", "tech": renames.generic(str(name).removeprefix("tech_"))}]
    if key == "add_modifier" and isinstance(raw, list):
        return timed_modifier(raw, row)
    if key == "support_seperatist_deficit_effect":
        return [{"op": "support", "mult": -6, "source": "flag"}]
    if key == "seperatist_help_player_deficit_effect":
        return [{"op": "support", "mult": 24, "source": "deficit"}]
    if key == "add_fotd_tech":
        return [{"op": "ladder", "progress": False}]
    if key == "add_fotd_tech_progress":
        return [{"op": "ladder", "progress": True}]
    if key == "fotd_tech_cost":
        return [{"op": "cost-ladder"}]
    if key == "add_resource" and isinstance(raw, list) and "decades" in str(source.named(raw).get("mult", "")):
        name = next(name for name, value in raw if name != "mult")
        return [{"op": "decade-resource", "resource": renames.resource(name), "amount": source.scalar(source.named(raw)[name]), "minDecades": 1, "maxDecades": 5}]
    return None


def ops_of(entries: Any, row: str, context: dict[str, Any]) -> list[dict[str, Any]]:
    items = [item for item in entries if isinstance(item, tuple) and isinstance(item[0], str)]
    ops: list[dict[str, Any]] = []
    index = 0
    while index < len(items):
        key, raw = items[index]
        if key == "if" and isinstance(raw, list):
            chained, index = if_ops(items, index, row, context)
            ops += chained
            continue
        index += 1
        if key in ("random_list", "locked_random_list") and isinstance(raw, list):
            ops += chance_op(raw, row, context)
        elif key == "create_country" and isinstance(raw, list):
            found = vermin_op(items, raw)
            if found:
                ops.append(found)
        elif key == "last_created_leader" and isinstance(raw, list):
            added = [trait_id(source.named(value)["trait"]) for name, value in raw if name == "add_trait" and isinstance(value, list)]
            for op in reversed(ops):
                if op["op"] == "leader-offer":
                    op["traits"] = added
                    break
        elif key in LEADER_TARGETS and isinstance(raw, list):
            ops += ops_of(raw, row, {**context, "leader": LEADER_TARGETS[key]})
        elif key in ("last_created_country", "create_country") or key in TEXT_FLAGS:
            continue
        else:
            found = leaf_ops(key, raw, row, context)
            if found is not None:
                ops += found
            elif key in IGNORED:
                continue
            elif (key in SCOPED or key.startswith("event_target:")) and isinstance(raw, list):
                ops += ops_of(raw, row, context)
            else:
                story = story_effects.leaf_ops(key, raw, "country", ctx_of(row, "nearby"))
                if story is not None:
                    ops += story
                elif isinstance(raw, (list, str)):
                    report.unmapped_modifier(TABLE, row, f"effect:{key}")
    return ops


def option_rows(block: Any, row: str, context: dict[str, Any] | None = None) -> list[dict[str, Any]]:  # M42b
    rows = []
    for option in [value for name, value in block if name == "option" and isinstance(value, list) and not any(item[0] == "is_dialog_only" and item[1] == "yes" for item in value)]:  # M42b: dialogue-only options carry no effect and are never picked
        gate = next((value for name, value in option if name == "trigger" and isinstance(value, list)), None)
        allow = next((value for name, value in option if name == "allow" and isinstance(value, list)), None)
        rest = [item for item in allow if item[0] not in (STOCK_COMPARE, SUPPORT_TRIGGER)] if allow is not None else []
        conditions = [predicate(item, row, "option condition") for item in (gate, rest or None) if item is not None]
        rows.append(
            {
                "weight": story_effects.ai_chance(option),
                "when": triggers.conjunction(conditions) if len(conditions) > 1 else (conditions[0] if conditions else triggers.TRUE),
                "needs": stock_needs(allow) if allow is not None else [],
                "needsSupport": allow is not None and any(item[0] == SUPPORT_TRIGGER for item in allow),
                "ops": ops_of(option, row, context or {}),
            }
        )
    return rows


def event_gate(entries: Any, event: str) -> dict[str, Any]:
    if event in TRIGGER_OVERRIDES:
        block = [entry(key, value) for key, value in TRIGGER_OVERRIDES[event]]
        return predicate(block, event, "event trigger") if block else triggers.TRUE
    gate = next((value for key, value in entries if key == "trigger" and isinstance(value, list)), None)
    return predicate(gate, event, "event trigger") if gate is not None else triggers.TRUE


def event_row(event: str, context: dict[str, Any] | None = None) -> dict[str, Any]:  # M42b: a context carries the legend an event belongs to
    entries = story_effects.event_entries(event)
    immediate = next((value for key, value in entries if key == "immediate" and isinstance(value, list)), [])
    after = next((value for key, value in entries if key == "after" and isinstance(value, list)), [])
    return {
        "id": event,
        "when": event_gate(entries, event),
        "immediate": ops_of(immediate, event, context or {}),
        "options": option_rows(entries, event, context or {}),
        "after": ops_of(after, event, context or {}),
        "once": any(key == "fire_only_once" and value == "yes" for key, value in entries),  # M42b
    }


def chain_events() -> list[dict[str, Any]]:
    with m26.leaves():
        return [event_row(event) for event in DOORSTEP_EVENTS + FOTD_EVENTS]


def ladder_rows() -> list[dict[str, Any]]:
    rows = []
    for flag, name in LADDERS.items():
        for progress in (False, True):
            block = next(value for key, value in source.parse(LADDER_FILE) if key == name + ("_progress" if progress else ""))
            rungs = [(key, value) for key, value in next(value for key, value in block if key == "switch") if key != "trigger"]
            ops: list[dict[str, Any]] = []
            for rung, body in reversed(rungs):
                effects = story_effects.compile_block(body, TABLE, f"{flag}:{rung}")
                ops = effects if rung == "default" else [{"op": "if", "test": {"op": "has-technology", "value": renames.generic(rung.removeprefix("tech_"))}, "then": effects, "else": ops}]
            rows.append({"flag": flag, "progress": progress, "ops": ops})
    return rows


def cost_rows() -> list[dict[str, Any]]:
    block = next(value for key, value in source.parse(LADDER_FILE) if key == "fotd_tech_cost")
    switch = next(value for key, value in block if key == "switch")
    rows = []
    for flag, body in switch:
        if flag in COST_FLAGS:
            rows.append({"flag": flag, "ops": ops_of(body, f"fotd_tech_cost:{flag}", {})})
        elif flag != "trigger":
            report.exclude_row(TABLE, f"fotd-cost-{flag}", "pact and federation relations have no break operation in this model; the branch's weight is also 0 since its availability test is not modelled")
    return rows


def spawn_planets(effect: str) -> list[dict[str, Any]]:
    block = next(value for key, value in source.parse(SPAWN_FILE) if key == effect)
    planets = []
    for key, value in block:
        if key != "spawn_planet" or not isinstance(value, list):
            continue
        fields = source.named(value)
        init = source.named(fields.get("init_effect", []))
        delay = source.named(init["carrier_event"])["days"] if "carrier_event" in init else 0
        planets.append(
            {
                "class": renames.planet_class(str(fields["class"]).strip('"')),
                "angle": source.scalar(fields["orbit_angle"]),
                "orbit": source.scalar(fields["orbit_distance"]),
                "colonize": "init_effect" in fields,
                "colonizeDays": int(source.scalar(delay, 0)),
            }
        )
    return planets


def blocker_rows() -> list[dict[str, Any]]:
    block = next(value for key, value in source.parse(SPAWN_FILE) if key == BLOCKER_EFFECT)
    rows: list[dict[str, Any]] = []
    for key, value in block:
        if key == "while" and isinstance(value, list):
            branches = next(inner for name, inner in value if name == "random_list")
            pool = [tables_deposits.deposit_id(str(deposit)) for _, branch in branches if isinstance(branch, list) for name, deposit in branch if name == "add_deposit"]
            rows.append({"deposit": "", "pool": pool, "count": int(source.scalar(source.named(value)["count"]))})
        elif key == "add_deposit" and isinstance(value, str):
            rows.append({"deposit": tables_deposits.deposit_id(value), "pool": [], "count": 1})
    return rows


def colonize_size() -> int:
    immediate = next(value for key, value in story_effects.event_entries(COLONIZE_EVENT) if key == "immediate")
    group = next(value for key, value in immediate if key == "create_pop_group")
    return int(source.scalar(source.named(group)["size"]))


def project_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(PROJECT_FILE):
        if key != "special_project" or not isinstance(block, list):
            continue
        fields = source.named(block)
        name = str(fields.get("key", "")).strip('"')
        if name not in ("A_CLOSER_LOOK_PROJECT", "THE_GATEWAY_CANNON_PROJECT"):
            continue
        success = [{"event": found.group(1), "days": int(found.group(2) or 0)} for found in SUCCESS_EVENT.finditer(str(fields["on_success"]))]
        rows.append({"id": story_effects.project_id(name), "shipRole": tables_enclaves.ship_role(fields), "department": tables_enclaves.DEPARTMENTS[str(fields["tech_department"])], "cost": tables_enclaves.project_cost(fields), "success": success})
    return rows


def project_chain_rows() -> list[dict[str, Any]]:
    return [{"id": row["id"], "department": row["department"], "days": 0, "cost": row["cost"], "costPerLevel": 0, "story": True, "shipRole": row["shipRole"]} for row in project_rows()]


def extract_origin_chains() -> dict[str, Any]:
    return {
        "constants": [{"yearDays": YEAR_DAYS, "ringColonyPops": colonize_size()}],
        "events": chain_events(),
        "projects": project_rows(),
        "ringSections": [{"slot": slot, "planets": spawn_planets(effect)} for effect, slot in SPAWN_EFFECTS.items()],
        "ringBlockers": blocker_rows(),
        "ladders": ladder_rows(),
        "costs": cost_rows(),
        "deficits": [{"flag": flag, "resource": resource} for flag, resource in DEFICIT_FLAGS.items()],
    }
