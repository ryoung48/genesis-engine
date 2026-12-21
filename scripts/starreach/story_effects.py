from __future__ import annotations

import re
from functools import lru_cache
from typing import Any

import clausewitz as cw
import modifiers
import renames
import report
import source
import tables_policies
import tables_relics_events
import triggers

STATIC_DIR = "common/static_modifiers"
SCRIPTED_DIR = "common/scripted_effects"
UPPER_KEYWORDS = {"IF", "ELSE", "ELSE_IF", "LIMIT"}  # M29b
MAX_DEPTH = 4  # M29b: the mechanocalibrator stage chain ancrel.2056 -> 2061 -> 2062 -> 2063 starts FERROPHAGE_CURE
MAX_MACRO_DEPTH = 3
CAPITAL_SCOPES = {"capital_scope", "owner.capital_scope"}  # M43: create_pop_group lands on the capital there
AFTER_EVENT_PREFIXES = ("infernals.",)  # M43: the `after` block of these events runs after the chosen option (other families' after blocks are not walked here)
UNFLAG_FLAGS = {"CD_situation_trigger", "has_cd_storm_project", "has_cd_bribe_project"}  # M43: country flags the cosmic dawn situation reads (13_infernal_situations.txt:561-674); the storm and bribe results clear them (events/infernals_1_events.txt:3438-3538)
ARTIFACT_KEY = "minor_artifacts"
EVENT_KEYS = ("country_event", "fleet_event", "ship_event", "planet_event")
LATER_KEYS = EVENT_KEYS + ("situation_event", "carrier_event")  # M43d: events with a `days`/`months`/`years` delay
LATER_PREFIXES = ("infernals.",)  # M43f
LATER_EVENTS = {"infernals.2125", "infernals.2130", "infernals.2140", "infernals.2145", "infernals.2531"}  # M43d: events delivered later (state.situations.later) instead of inlined at once; delays at events/infernals_1_events.txt:4521-4645 (days 20, 15, 30) and 2140 (situation_event 2145 days 30); 2530 sends 2531 after two years (3072)
COUNTER_VARIABLES = {"red_giant_triangulation_progress", "cd_pods_var", "fractalization_accord_activation"}  # M43d: country variables that story chains count (events/infernals_1_events.txt:1797-1840) and later events compare
DAYS_PER_MONTH = 30
DAYS_PER_YEAR = 360
COUNTRY_SCOPES = {"owner", "root.owner", "prev.owner", "from.owner", "fromfrom.owner", "capital_scope.owner", "event_target:ai_empire", "controller"}  # M29b: controller
PLACE_SCOPES = {"random_system_planet": "system", "random_moon": "system", "from": "here", "fromfrom": "here"}  # M29b: where `create_archaeological_site` lands
PLANET_SCOPES = {"target.solar_system", "every_system_planet_colony", "from", "fromfrom", "fromfromfrom", "owner.capital_scope", "planet", "from.planet", "fromfrom.planet", "prev", "solar_system", "from.solar_system", "fromfrom.solar_system", "capital_scope", "root.from", "last_created_planet"}
LEADER_SCOPES = {"leader", "random_owned_leader", "every_owned_leader", "owner_leader", "root.leader"}
SYSTEM_COLONY_MODIFIERS = {"red_giant_protect_mod": "red_giant_protect_mod", "red_giant_exploit_mod": "red_giant_protect_mod"}  # M43: the modifier of the `exists` branch and the one the else branch puts on the capital (events/infernals_1_events.txt:4406-4465; 2110 names protect in its else branch)
TRANSPARENT = {"target", "hidden_effect", "immediate", "after", "root", "this", "event_target:archaeologist_leader"}
SILENT = {
    "custom_tooltip", "custom_description", "log", "set_site_progress_locked", "create_message", "tutorial", "show_notification", "save_event_target_as",
    "save_global_event_target_as", "clear_global_event_target", "set_timed_country_flag", "set_global_flag", "clear_global_flag", "set_star_flag", "remove_star_flag",
    "set_planet_flag", "remove_planet_flag", "set_archaeology_flag", "set_timed_planet_flag", "set_timed_star_flag", "prevent_anomaly", "set_visited", "set_surveyed",
    "add_stage_clues", "unlock_council_slots", "set_location", "set_timed_carrier_flag", "set_carrier_flag", "remove_carrier_flag", "change_variable", "set_variable",
    "clear_variable", "set_leader_flag", "remove_country_flag", "set_fleet_flag", "set_species_flag", "set_federation_flag", "add_experience_to_ship", "create_point_of_interest",
    "remove_point_of_interest", "create_ambient_object", "set_fleet_stance", "clear_auto_move_on_arrival", "add_seen_bypass_type", "set_hostile", "set_neutral", "set_friendly",
    "set_disabled", "set_faction_hostility", "set_black_needle_actively_hostile",
    "begin_event_chain", "end_event_chain", "response_text", "is_dialog_only", "custom_gui", "default_hide_option", "icon", "tag",  # M29b
    "create_strategic_resource_message", "set_ship_flag", "remove_ship_flag",  # M45: messages and ship flags carry no state this model reads
}
FLAG_KEYS = ("set_country_flag",)
MACROS = (
    "small_artifact_reward",
    "medium_artifact_reward",
    "large_artifact_reward",
    "great_artifact_reward",
    "add_tech_option_or_research_effect",
    "add_tech_option_no_progress_effect",
    "give_tech_no_error_effect",
)


@lru_cache(maxsize=1)
def static_blocks() -> dict[str, Any]:
    return {key: block for key, block in source.parse_many(STATIC_DIR) if isinstance(block, list) and isinstance(key, str)}


@lru_cache(maxsize=1)
def scripted_texts() -> dict[str, str]:
    found: dict[str, str] = {}
    for path in sorted((source.INSTALL / SCRIPTED_DIR).glob("*.txt")):
        text = tables_relics_events.strip_comments(path.read_text(encoding="utf-8-sig", errors="ignore"))
        for key, body in tables_relics_events.top_blocks(text):
            if key in MACROS:
                found[key] = body
    return found


@lru_cache(maxsize=None)
def event_entries(event_id: str) -> Any:
    body = tables_relics_events.events().get(event_id)
    if body is None:
        return None
    return cw.resolve_variables(cw.parse_text(body), source.global_variables())


def macro_entries(name: str, params: dict[str, str]) -> Any:
    text = scripted_texts()[name]
    for key, value in params.items():
        text = text.replace(f"${key}$", value)
    return cw.resolve_variables(cw.parse_text(text), source.global_variables())


def bare(value: Any) -> str:
    return str(value).strip('"')


TECH_LIMIT_KEYS = {"has_technology", "has_tech_option", "can_research_technology", "NOT", "AND", "OR", "NOR", "NAND"}


@lru_cache(maxsize=1)
def tech_areas() -> dict[str, str]:
    found: dict[str, str] = {}
    for key, block in source.parse_many("common/technology"):
        if isinstance(key, str) and key.startswith("tech_") and isinstance(block, list):
            area = source.named(block).get("area")
            if isinstance(area, str):
                found[renames.generic(key)] = area
    return found


def keys_of(block: Any) -> set[str]:
    found: set[str] = set()
    for key, raw in source.pairs(block):
        found.add(key)
        if isinstance(raw, list):
            found |= keys_of(raw)
    return found


def tech_only(block: Any) -> bool:
    used = keys_of(block)
    return bool(used & {"has_tech_option", "can_research_technology", "has_technology"}) and used <= TECH_LIMIT_KEYS


def tech_op(tech: str, progress: float, area: str) -> dict[str, Any]:
    return {"op": "tech", "tech": tech, "progress": progress, "area": area or tech_areas().get(tech, "")}


HOMEWORLD_FLAG = "cosmic_dawn_homeworld"  # events/infernals_1_events.txt:139 (set_carrier_flag on the capital at game start); kept in the empire ledger


def homeworld_block(block: Any) -> dict[str, Any]:  # M43d: any_owned_planet = { has_carrier_flag = cosmic_dawn_homeworld }
    return {"op": "has-flag", "value": HOMEWORLD_FLAG} if HOMEWORLD_FLAG in str(block) else {"op": "const", "value": False}


def limit_predicate(block: Any, table: str, row: str) -> dict[str, Any]:
    with triggers.leaf_mode({}, {"any_owned_planet": homeworld_block}):
        predicate = tables_policies.compiled(block, table, row, "limit")
    return predicate if predicate is not None else {"op": "const", "value": False}


def artifact_rolls(entries: Any) -> list[dict[str, Any]] | None:
    rolls = []
    for key, raw in source.pairs(entries):
        if not isinstance(raw, list) or not str(key).isdigit():
            continue
        for inner_key, inner in source.pairs(raw):
            if inner_key == "owner":
                for resource, amount in source.pairs(source.named(inner).get("add_resource", [])):
                    if resource == ARTIFACT_KEY:
                        rolls.append({"weight": int(key), "amount": source.scalar(amount)})
    return rolls or None


def macro_ops(name: str, raw: Any, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    params = {} if isinstance(raw, str) else {k: bare(v) for k, v in source.named(raw).items() if isinstance(v, str)}
    if name in ("small_artifact_reward", "medium_artifact_reward", "large_artifact_reward", "great_artifact_reward"):
        entries = macro_entries(name, params)
        for key, value in source.pairs(entries):
            for inner_key, inner in source.pairs(value):
                if inner_key in ("locked_random_list", "random_list"):
                    rolls = artifact_rolls(inner)
                    if rolls:
                        return [{"op": "artifacts", "rolls": rolls}]
        return []
    if name == "add_tech_option_or_research_effect":
        category = {"physics_research": "physics", "society_research": "society", "engineering_research": "engineering"}.get(params.get("CATEGORY", ""), "society")
        return [tech_op(renames.generic(params["TECH"]), source.scalar(params.get("PROGRESS", "0.25")), category)]
    if name == "add_tech_option_no_progress_effect":
        return [tech_op(renames.generic(params["TECH"]), 0, "")]
    return []


def modifier_ops(raw: Any, scope: str, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    fields = source.named(raw)
    name = bare(fields.get("modifier", ""))
    block = static_blocks().get(name)
    if block is None or scope != "country":
        report.unmapped_modifier(ctx["table"], ctx["row"], f"effect:add_modifier:{scope}:{name}")
        return []
    mapped = modifiers.map_modifiers(block, ctx["table"], ctx["row"])
    if not mapped:
        return []
    days = source.scalar(fields["days"]) if "days" in fields else source.scalar(fields["years"]) * 360 if "years" in fields else -1  # M46g: add_modifier durations given in years (shroud.4940 years = @distortion_accord_duration)
    return [{"op": "modifier", "modifiers": mapped, "days": days}]


def scope_of(key: str, scope: str) -> str | None:
    if key in COUNTRY_SCOPES:
        return "country"
    if key in PLANET_SCOPES:
        return "planet"
    if key in LEADER_SCOPES:
        return "leader"
    if key in TRANSPARENT or key.startswith("event_target:"):
        return scope
    return None


def lusus_ops(raw: Any) -> list[dict[str, Any]]:
    spawn = source.named(find_all(raw, "spawn_system")[0])
    guards = []
    for fleet in find_all(raw, "create_fleet"):
        for loop in find_all(fleet, "while"):
            design = source.named(find_all(loop, "create_ship")[0]).get("design")
            guards.append({"design": renames.generic(bare(design).lower().removeprefix("name_")), "count": int(source.scalar(source.named(loop)["count"]))})
    return [{
        "op": "lusus",
        "initializer": renames.generic(bare(spawn["initializer"])).replace("_", "-"),
        "min": source.scalar(spawn["min_distance"]),
        "max": source.scalar(spawn["max_distance"]),
        "guards": guards,
    }]


def delay_days(raw: Any) -> int:
    fields = source.named(raw)
    return int(source.scalar(fields.get("days"), 0) + source.scalar(fields.get("months"), 0) * DAYS_PER_MONTH + source.scalar(fields.get("years"), 0) * DAYS_PER_YEAR)


def event_ops(event_id: str, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    if ctx["depth"] >= MAX_DEPTH or event_id in ctx["seen"]:
        return []
    entries = event_entries(event_id)
    if entries is None:
        return []
    inner = {**ctx, "depth": ctx["depth"] + 1, "seen": ctx["seen"] | {event_id}}
    ops: list[dict[str, Any]] = []
    for key, raw in source.pairs(entries):
        if key == "immediate" and isinstance(raw, list):
            ops += compile_effects(raw, "country", inner)
    options = [raw for key, raw in source.pairs(entries) if key == "option" and isinstance(raw, list)]
    choices = [{"weight": ai_chance(raw), "ops": compile_effects(raw, "country", inner)} for raw in options]
    if ctx["table"] in ("discoveries", "archaeology"):
        choices = [choice for choice in choices if choice["weight"] > 0]
        if not any(choice["ops"] for choice in choices):
            choices = []
    else:
        choices = [choice for choice in choices if choice["ops"]]
    if len(choices) == 1:
        ops += choices[0]["ops"]
    elif choices:
        ops.append({"op": "pick", "options": choices})
    if event_id.startswith(AFTER_EVENT_PREFIXES) or ctx["table"] in ("discoveries", "archaeology"):
        for key, raw in source.pairs(entries):
            if key == "after" and isinstance(raw, list):
                ops += compile_effects(raw, "country", inner)
    return ops


def ai_chance(option: Any) -> float:
    chance = source.named(option).get("ai_chance")
    if isinstance(chance, list):
        return source.scalar(source.named(chance).get("base"), 1) if source.named(chance).get("base") is not None else source.scalar(source.named(chance).get("factor"), 1)
    return source.scalar(chance, 1) if isinstance(chance, str) else 1


def random_ops(block: Any, scope: str, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    branches = []
    for key, raw in source.pairs(block):
        if isinstance(raw, list) and str(key).isdigit():
            ops = compile_effects([item for item in raw if item[0] != "modifier"], scope, ctx)
            if int(key) > 0:
                branches.append({"weight": int(key), "ops": ops})
    return [{"op": "random", "branches": branches}] if any(branch["ops"] for branch in branches) else []


def if_chain(entries: list[Any], index: int, scope: str, ctx: dict[str, Any]) -> tuple[list[dict[str, Any]], int]:
    key, raw = entries[index]
    block = raw if isinstance(raw, list) else []
    limits = [item[1] for item in block if item[0] in ("limit", "LIMIT")]
    limit = limits[0] if limits else []
    when = {"op": "const", "value": True} if tech_only(limit) else limit_predicate(limit, ctx["table"], ctx["row"])
    then = compile_effects([item for item in block if item[0] not in ("limit", "LIMIT")], scope, ctx)
    other: list[dict[str, Any]] = []
    cursor = index + 1
    if cursor < len(entries) and entries[cursor][0] == "else_if":
        other, cursor = if_chain(entries, cursor, scope, ctx)
    elif cursor < len(entries) and entries[cursor][0] == "else" and isinstance(entries[cursor][1], list):
        other = compile_effects(entries[cursor][1], scope, ctx)
        cursor += 1
    if not then and not other:
        return [], cursor
    if when == {"op": "const", "value": True}:
        return then, cursor
    return [{"op": "if", "test": when, "then": then, "else": other}], cursor


def leaf_ops(key: str, raw: Any, scope: str, ctx: dict[str, Any]) -> list[dict[str, Any]] | None:
    if key in ("create_grand_herald", "create_lesser_messenger"):
        return [{"op": "create-ship", "ship": key.removeprefix("create_").replace("_","-")}]
    if key == "give_evolutionary_predator_situation_progress_and_dna" and isinstance(raw, list):  # M36: scripted_effects/biogenesis_effects.txt:123
        fields = source.named(raw)
        return [{"op": "evopred-progress", "share": bare(fields.get("AMOUNT", "small")), "amount": 0, "dna": bare(fields.get("TYPE", ""))}]
    if key == "give_evolutionary_predator_situation_progress" and isinstance(raw, list):  # M36: scripted_effects/biogenesis_effects.txt:7
        return [{"op": "evopred-progress", "share": "flat", "amount": source.scalar(source.named(raw).get("PROGRESS", "0")), "dna": ""}]
    if key in MACROS and key in scripted_texts():
        return macro_ops(key, raw, ctx)
    if key == "add_resource" and isinstance(raw, list):
        found = []
        for resource, amount in source.pairs(raw):
            if not isinstance(amount, str):
                continue
            if resource == ARTIFACT_KEY:
                found.append({"op": "artifacts", "rolls": [{"weight": 1, "amount": source.scalar(amount)}]})
            elif renames.resource(resource) is not None:
                found.append({"op": "resource", "resource": renames.resource(resource), "amount": source.scalar(amount)})
        return found
    if key in ("add_monthly_resource_mult", "add_monthly_resource_mult_if_produced") and isinstance(raw, list):
        fields = source.named(raw)
        resource = renames.resource(bare(fields.get("resource", "")))
        if resource is None or not isinstance(fields.get("value"), str):
            return []
        return [{"op": "income", "resource": resource, "mult": source.scalar(fields["value"]), "min": source.scalar(fields.get("min"), 0), "max": source.scalar(fields.get("max"), 1e9)}]
    if key == "add_modifier" and isinstance(raw, list) and scope == "planet" and bare(source.named(raw).get("modifier", "")) in SYSTEM_COLONY_MODIFIERS:  # M43: events/infernals_1_events.txt:4415-4465
        name = bare(source.named(raw)["modifier"])
        return [{"op": "colony-modifier", "modifier": renames.generic(name), "fallback": renames.generic(SYSTEM_COLONY_MODIFIERS[name])}]
    if key == "add_modifier" and isinstance(raw, list):
        return modifier_ops(raw, scope, ctx)
    if key == "add_tech_progress" and isinstance(raw, list):
        fields = source.named(raw)
        return [tech_op(renames.generic(bare(fields["tech"])), source.scalar(fields["progress"]), "")]
    if key == "give_technology" and isinstance(raw, list):  # M45: events/extreme_frontiers_events.txt:5458
        return [{"op": "grant-tech", "tech": renames.generic(bare(source.named(raw)["tech"]))}]
    if key == "add_research_option" and isinstance(raw, str):
        return [{"op": "research-option", "tech": renames.generic(bare(raw))}]
    if key == "add_random_research_option" and isinstance(raw, list):
        fields = source.named(raw)
        return [{"op": "random-tech", "area": bare(fields.get("area", "")), "tier": source.scalar(fields.get("tier"), 0), "progress": source.scalar(fields.get("add_progress"), 0)}]
    if key == "create_fleet" and isinstance(raw, list) and find_all(raw, "create_ship") and not find_all(raw, "spawn_system"):  # M43g: events/infernals_1_events.txt:3232-3270 (2531 a: NAME_Void_Champion, b: a colonizer)
        design = source.named(find_all(raw, "create_ship")[0])
        named = bare(str(design.get("design", ""))).lower()
        if named == "name_void_champion":
            return [{"op": "create-ship", "ship": "marauder-cruiser"}]
        if design.get("random_existing_design") == "colonizer":
            return [{"op": "create-ship", "ship": "colonizer"}]
        return None
    if key == "event_target:lusus_miner_station@root" and isinstance(raw, list) and find_all(raw, "set_faction_hostility"):  # M43g: events/infernals_1_events.txt:5577-5659 (infernals.2151 sets the miners neutral, option c hostile again)
        hostile = source.named(find_all(raw, "set_faction_hostility")[0]).get("set_hostile") == "yes"
        return [{"op": "lusus-hostility", "hostile": hostile}] + compile_effects(raw, scope, ctx)
    if key == "add_relic":
        relic = raw if isinstance(raw, str) else source.named(raw).get("relic", "")
        return [{"op": "relic", "relic": relic_id(bare(relic))}]
    if key == "give_specimen" and isinstance(raw, list):  # M39
        specimen = source.named(raw).get("key", "")
        if isinstance(specimen, str) and specimen != "":
            return [{"op": "specimen", "specimen": renames.generic(bare(specimen))}]
    if key == "capital_scope.solar_system" and isinstance(raw, list):  # M43: events/infernals_1_events.txt:2735-2850
        return anomaly_ops(raw)
    if key == "event_target:situation_red_giant_expansion@root" and isinstance(raw, list) and find_all(raw, "add_situation_progress"):  # M43d: events/infernals_1_events.txt:4790-4806 (if situation_progress < 1290 add 200, else_if < 1390 add 100)
        steps = [{"below": int(source.scalar(source.named(source.named(block)["limit"])["situation_progress"])), "amount": int(source.scalar(source.named(block)["add_situation_progress"]))} for name, block in raw if name in ("if", "else_if") and isinstance(block, list) and "add_situation_progress" in source.named(block)]
        rest = [item for item in raw if not (item[0] in ("if", "else_if") and isinstance(item[1], list) and "add_situation_progress" in source.named(item[1]))]
        return compile_effects(rest, scope, ctx) + [{"op": "situation-progress", "steps": steps}]
    if key == "FromFromFromFrom.Target" and isinstance(raw, list) and find_all(raw, "spawn_system"):  # M43d: events/infernals_1_events.txt:1937-2003
        return lusus_ops(raw)
    if key == "random_owned_planet" and isinstance(raw, list) and HOMEWORLD_FLAG in str(raw):  # M43d: events/infernals_1_events.txt:3427-3432
        return compile_effects([item for item in raw if item[0] not in ("limit", "LIMIT")], "country", ctx)
    if key == "change_planet_size" and isinstance(raw, str):  # M43d: events/infernals_1_events.txt:3434-3438, 3505
        return [{"op": "planet-size", "amount": int(source.scalar(raw))}]
    if key == "set_variable" and isinstance(raw, list) and bare(str(source.named(raw).get("which", ""))) in COUNTER_VARIABLES:  # M46g: set on a variable that is not set equals adding to 0 (events/shroud_events.txt:12424-12437)
        return [{"op": "flag-add", "flag": bare(str(source.named(raw)["which"])), "amount": source.scalar(source.named(raw).get("value"), 0)}]
    if key == "change_variable" and isinstance(raw, list) and bare(str(source.named(raw).get("which", ""))) in COUNTER_VARIABLES:  # M43d
        return [{"op": "flag-add", "flag": bare(str(source.named(raw)["which"])), "amount": source.scalar(source.named(raw).get("value"), 0)}]
    if key == "remove_country_flag" and isinstance(raw, str) and bare(raw) in UNFLAG_FLAGS:  # M43
        return [{"op": "unflag", "flag": bare(raw)}]
    if key == "create_pop_group" and ctx.get("capital"):  # M43: capital_scope = { create_pop_group = { species = owner } }
        return [{"op": "pops", "amount": 1}]
    if key == "while" and isinstance(raw, list) and isinstance(source.named(raw).get("count"), str) and source.named(raw)["count"].isdigit() and (find_all(raw, "create_pop_group") or find_all(raw, "remove_star_flag")):  # M43: while = { count = N create_pop_group } and while = { count = N capital_scope.solar_system = { closest_system = { remove_star_flag } } }
        inner = compile_effects([item for item in raw if item[0] != "count"], scope, ctx)
        times = int(source.scalar(source.named(raw)["count"]))
        if inner and all(op["op"] == "clear-anomaly-flags" for op in inner):
            return [{**inner[0], "count": times}]
        return inner * times if inner and all(op["op"] == "pops" for op in inner) else None
    if key == "start_situation" and isinstance(raw, list):  # M43: events/infernals_1_events.txt:2459
        return [{"op": "start-situation", "situation": bare(source.named(raw).get("type", "")).replace("_", "-")}]
    if key == "set_situation_approach" and isinstance(raw, str):  # M43: events/infernals_1_events.txt:2466
        return [{"op": "situation-approach", "approach": bare(raw).removeprefix("approach_").replace("_", "-")}]
    if key == "enable_special_project" and isinstance(raw, list):
        return [{"op": "project", "project": project_id(bare(source.named(raw).get("name", "")))}]
    if key == "create_archaeological_site" and isinstance(raw, str) and raw != "random":
        return [{"op": "site", "site": site_id(bare(raw)), "place": ctx.get("place", "nearby")}]
    if key == "zroni_digsite_spawn_effect" and isinstance(raw, list):
        return [{"op": "site", "site": site_id(bare(source.named(raw)["DIGSITE"])), "place": ctx.get("place", "nearby")}]
    if key == "add_experience" and isinstance(raw, str) and scope == "leader":
        return [{"op": "experience", "amount": source.scalar(raw)}]
    if key in FLAG_KEYS and isinstance(raw, str):
        return [{"op": "flag", "flag": bare(raw)}]
    if key == "set_timed_country_flag" and isinstance(raw, list):
        return [{"op": "flag", "flag": bare(source.named(raw).get("flag", ""))}]
    if key == "clear_deposits" and raw == "yes":  # M45
        return [] if ctx.get("place") == "system" else [{"op": "clear-deposits"}]
    if key in ("add_deposit", "set_deposit", "remove_deposit") and isinstance(raw, str):
        if ctx.get("place") == "system":  # M29b: the deposit lands on a body this chain does not hold
            return []
        return [{"op": "deposit", "deposit": renames.BLOCKERS.get(bare(raw)) or renames.generic(bare(raw)), "add": key != "remove_deposit"}]  # M45: deposit rows carry the renamed ids (tables_deposits.deposit_id)
    return None


def find_all(block: Any, name: str) -> list[Any]:
    found: list[Any] = []
    for key, raw in source.pairs(block):
        if key == name:
            found.append(raw)
        if isinstance(raw, list):
            found += find_all(raw, name)
    return found


def anomaly_ops(raw: Any) -> list[dict[str, Any]] | None:
    closest = [item for item in find_all(raw, "closest_system") if isinstance(item, list)]
    if not closest:
        return None
    spec = source.named(closest[0])
    if "min_steps" not in spec or "max_steps" not in spec or not ("remove_star_flag" in spec or ("set_star_flag" in spec and "random_system_planet" in spec)):
        return None
    steps = {"minSteps": int(source.scalar(spec["min_steps"])), "maxSteps": int(source.scalar(spec["max_steps"]))}
    if "remove_star_flag" in spec:
        flag = bare(spec["remove_star_flag"])
        return [{"op": "clear-anomaly-flags", "flag": flag, "count": 1, **steps}]
    categories = [bare(source.named(item)["category"]) for item in find_all(raw, "add_anomaly") if isinstance(item, list)]
    limit = source.named(spec["random_system_planet"])["limit"]
    excluded = sorted({renames.planet_class(bare(value)) for value in find_all(limit, "is_planet_class")})
    return [{"op": "place-anomaly", "category": renames.generic(categories[0]), "flag": bare(spec["set_star_flag"]), "excluded": excluded, **steps}]


def relic_id(key: str) -> str:
    return tables_relics_events.RELIC_IDS.get(key, renames.generic(key.removeprefix("r_")))


def site_id(key: str) -> str:
    return renames.generic(key)


def project_id(key: str) -> str:
    return key.lower().replace("_", "-")


def compile_effects(block: Any, scope: str, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    entries = [(item[0].lower() if item[0] in UPPER_KEYWORDS else item[0], item[1]) for item in block if isinstance(item, tuple)]  # M29b: IF / ELSE / LIMIT spelled in capitals
    ops: list[dict[str, Any]] = []
    index = 0
    while index < len(entries):
        key, raw = entries[index]
        index += 1
        if not isinstance(key, str):
            continue
        if key == "if" and isinstance(raw, list):
            chain, index = if_chain(entries, index - 1, scope, ctx)
            ops += chain
            continue
        if key in ("else", "else_if", "limit", "name", "ai_chance", "trigger", "exclusive_trigger", "hide_window", "allow", "tooltip"):
            continue
        if key in ("random_list", "locked_random_list") and isinstance(raw, list):
            ops += random_ops(raw, scope, ctx)
            continue
        if key in LATER_KEYS and isinstance(raw, list):
            event = bare(source.named(raw).get("id", ""))
            delay = delay_days(raw)
            if delay > 0 and (event in LATER_EVENTS or event.startswith(LATER_PREFIXES)):  # M43d, M43f: every delayed infernal event
                ops.append({"op": "later", "event": event, "days": delay})
            elif key in EVENT_KEYS and (ctx["table"] not in ("discoveries","archaeology") or (not delay and not event.startswith(("story.", "crisis.")))):
                ops += event_ops(event, ctx)
            continue
        if key == "random_situation" and isinstance(raw, list):  # M43: the limit names the situation the preceding start_situation created
            ops += compile_effects([item for item in raw if item[0] != "limit"], scope, ctx)
            continue
        if key == "every_situation" and isinstance(raw, list) and source.named(source.named(raw).get("limit", [])).get("is_situation_type") == "situation_unplugged_identity":  # M45
            ops += [{"op": "identity-shift", "amount": source.scalar(source.named(inner).get("value"))} for name, inner in raw if name == "change_variable" and isinstance(inner, list) and source.named(inner).get("which") == "var_unplugged_identity_situation_recent_events_value"]
            continue
        if key == "hidden_effect" and isinstance(raw, list):  # M43
            ops += compile_effects(raw, scope, ctx)
            continue
        if key == "begin_event_chain":  # M43
            continue
        place = PLACE_SCOPES.get(key)
        if place is not None and isinstance(raw, list):
            ops += compile_effects([item for item in raw if item[0] != "limit"], "planet", {**ctx, "place": place})
            continue
        found = leaf_ops(key, raw, scope, ctx)
        if found is not None:
            ops += found
            continue
        inner = scope_of(key, scope)
        if inner is not None and isinstance(raw, list):
            ops += compile_effects(raw, inner, {**ctx, "capital": key in CAPITAL_SCOPES})
            continue
        if key in SILENT or not isinstance(raw, (list, str)):
            continue
        if isinstance(raw, list) and key.startswith(("any_", "every_", "random_", "ordered_")):
            report.unmapped_modifier(ctx["table"], ctx["row"], f"effect:{key}")
            continue
        report.unmapped_modifier(ctx["table"], ctx["row"], f"effect:{key}")
    return ops


def compile_block(block: Any, table: str, row: str, scope: str = "country") -> list[dict[str, Any]]:
    return compile_effects(block, scope, {"table": table, "row": row, "depth": 0, "seen": frozenset()})


def compile_event(event_id: str, table: str, row: str) -> dict[str, Any]:
    entries = event_entries(event_id)
    ctx = {"table": table, "row": row, "depth": 1, "seen": frozenset({event_id})}
    if entries is None:
        return {"event": event_id, "immediate": [], "options": []}
    immediate: list[dict[str, Any]] = []
    for key, raw in source.pairs(entries):
        if key == "immediate" and isinstance(raw, list):
            immediate += compile_effects(raw, "country", ctx)
    options = []
    for key, raw in source.pairs(entries):
        if key == "option" and isinstance(raw, list):
            options.append({"weight": ai_chance(raw), "ops": compile_effects(raw, "country", ctx)})
    return {"event": event_id, "immediate": immediate, "options": options}


def walk_ops(ops: list[dict[str, Any]]) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    for op in ops:
        found.append(op)
        for nested in (op.get("then", []), op.get("else", [])):
            found += walk_ops(nested)
        for branch in op.get("branches", []) + op.get("options", []):
            found += walk_ops(branch["ops"])
    return found
