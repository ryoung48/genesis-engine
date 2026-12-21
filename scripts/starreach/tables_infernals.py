from __future__ import annotations

from typing import Any

import modifiers
import story_effects
import renames
import source
import tables_deposits
import tables_infernals_world

TABLE = "infernals"
STATIC_FILE = "common/static_modifiers/24_static_modifiers_infernals.txt"
TRAIT_FILE = "common/traits/16_infernals_traits.txt"
TRAIT_KEYS = ("trait_pyroclastic", "trait_crucible_community", "trait_unbreakable_resolve", "trait_shell_slag", "trait_robot_assembly_slag")  # their effects are read by INFERNALS, so the species table keeps them without a static modifier
STABILITY_LIMIT = 15  # common/inline_scripts/pop_categories/social_classes_triggered_modifiers_no_happiness.txt:218 ("up to +15 per planet"); the engine's planet_stability_add_with_limit is not in the files, localisation/english/infernals_l_english.yml:19 repeats "Max: +15"
STAGE_MODIFIERS = ("red_giant_stage_1", "red_giant_stage_2", "red_giant_stage_3", "red_giant_stage_4", "red_giant_stage_5", "red_giant_protect_mod", "red_giant_exploit_mod", "red_giant_exploded", "red_giant_exploded_mitigated", "red_giant_calmed_mod", "crisis_conduit_buff", "entropy_crystals_deficit")
COLONY_UNITY_KEY = ("planet_jobs_unity_produces_mult", "unity-output")  # unmapped in modifiers.MODIFIER_MAP; the economy reads unity-output for every unity flow of a colony scope (economy/index.ts outputKeys)
RED_GIANT = {
    "dawnStartDays": 1,  # events/infernals_1_events.txt:137 (country_event infernals.2500 days = 1)
    "startDays": 45,  # events/infernals_1_events.txt:130 (country_event infernals.45 days = 45)
    "findCauseInvestigation": 2,  # events/infernals_1_events.txt:1590-1601 (monthly, approach find_the_cause)
    "reassureInvestigation": 0.5,  # same lines (approach reassure_public)
}


def stage_rows() -> list[dict[str, Any]]:
    static = {key: block for key, block in source.parse(STATIC_FILE) if isinstance(key, str) and isinstance(block, list)}
    return [{"id": renames.generic(key), "modifiers": modifiers.map_modifiers(static[key], TABLE, renames.generic(key)) + extra_unity(static[key])} for key in STAGE_MODIFIERS]


def extra_unity(block: Any) -> list[dict[str, Any]]:
    fields = source.named(block)
    return [{"key": COLONY_UNITY_KEY[1], "value": source.scalar(fields[COLONY_UNITY_KEY[0]])}] if COLONY_UNITY_KEY[0] in fields else []


def triggered(block: Any) -> list[dict[str, Any]]:
    return [source.named(raw) for key, raw in source.pairs(block) if key == "triggered_planet_growth_habitability_modifier" and isinstance(raw, list)]


def potential_of(fields: dict[str, Any]) -> dict[str, Any]:
    return source.named(fields.get("potential", []))


def trait_constants() -> dict[str, Any]:
    blocks = {key: block for key, block in source.parse(TRAIT_FILE) if isinstance(key, str) and isinstance(block, list)}
    pyroclastic = triggered(blocks["trait_pyroclastic"])[0]
    slag = source.number(source.global_variables()["shell_slag_trait_resource_production"])
    return {
        "pyroclastic": {"class": renames.planet_class(potential_of(pyroclastic)["is_planet_class"]), "growth": source.scalar(pyroclastic["logistic_growth_mult"])},  # 16_infernals_traits.txt:241-248 (trait at :197)
        "crucible": {"edictFund": source.scalar(source.named(source.named(blocks["trait_crucible_community"])["country_modifier"])["country_edict_fund_add"])},  # :269-271
        "unbreakable": {"stability": source.number(source.global_variables()["unbreakable_resolve_stability"]), "limit": STABILITY_LIMIT},  # 09_scripted_variables_infernals.txt:10
        "slag": {"resource": renames.resource("sr_living_metal"), "output": slag},  # 09_scripted_variables_infernals.txt:11, 16_infernals_traits.txt:162-166, :189-193
    }


TUNNEL_DEPOSIT_FILE = "common/deposits/15_infernals_deposits.txt"
TUNNEL_DEPOSIT = "d_cd_ancient_tunnels"


def tunnel_jobs() -> list[dict[str, Any]]:
    block = next(raw for key, raw in source.parse(TUNNEL_DEPOSIT_FILE) if key == TUNNEL_DEPOSIT)
    rows = []
    for raw in [value for key, value in source.pairs(block) if key == "triggered_planet_modifier" and isinstance(value, list)]:
        fields = source.named(raw)
        flag = source.named(fields.get("potential", [])).get("has_carrier_flag")
        if flag is None:
            continue
        mapped = modifiers.map_modifiers([item for item in raw if item[0] not in ("potential", "mult")], TABLE, TUNNEL_DEPOSIT)
        rows.append({"flag": str(flag), "modifiers": mapped})  # 15_infernals_deposits.txt:128-151, each scaled by cd_pods_var
    return rows


STORY_EVENTS = ("infernals.2520", "infernals.2121", "infernals.2122", "infernals.2151", "infernals.2125", "infernals.2130", "infernals.2140", "infernals.2145", "infernals.2531")  # the sleepers chain starts with a country event spawned by the situation's stage 3 event (events/infernals_1_events.txt:2652-2662); its ops come from the event itself, its 120-day delay from the spawn op; the Lusus chain events (2121 and 2122 station destroyed, 2151 guards destroyed, 2125/2130/2140/2145 the delayed answers, events/infernals_1_events.txt:4473-5500) are fired by the watcher or delivered later
INIT_FILE = "common/solar_system_initializers/infernals_system_initializers.txt"
START_EVENT = "infernals.10"
SIZE_EVENT = "infernals.85"
SIZE_VARIABLE = "red_giant_progress"
HOME_INITIALIZER = "red_giant_start"
tables_infernals_world.register()


def event_ops(event: str) -> list[dict[str, Any]]:
    ctx = {"table": TABLE, "row": "events", "depth": 0, "seen": frozenset()}
    return story_effects.event_ops(event, ctx)


def later_events(ops: list[dict[str, Any]]) -> list[str]:
    return [op["event"] for op in ops if op["op"] == "later"]


def event_rows() -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    pending = list(STORY_EVENTS)
    while pending:
        event = pending.pop(0)
        if any(row["id"] == event for row in rows):
            continue
        rows.append({"id": event, "ops": event_ops(event)})
        pending += later_events(rows[-1]["ops"])
    return rows


def variable_steps(block: Any, name: str) -> dict[str, float]:
    found: dict[str, float] = {}
    for key in ("divide_variable", "change_variable"):
        for raw in story_effects.find_all(block, key):
            fields = source.named(raw)
            if fields.get("which") == name and "value" in fields:
                found[key] = source.scalar(fields["value"])
    return found


def planet_flags() -> list[dict[str, str]]:
    home = source.named(source.parse(INIT_FILE))[HOME_INITIALIZER]
    rows = []
    for raw in [value for key, value in source.pairs(home) if key == "planet" and isinstance(value, list)]:
        fields = source.named(raw)
        for flag in story_effects.find_all(fields.get("init_effect", []), "set_planet_flag"):
            rows.append({"flag": str(flag), "class": renames.planet_class(str(fields["class"]))})
    return rows


def start_rows() -> dict[str, Any]:
    entries = story_effects.event_entries(START_EVENT)
    origin = next(block for block in story_effects.find_all(entries, "if") if isinstance(block, list) and "origin_red_giant" in str(block))
    star = story_effects.find_all(origin, "capital_star")[0]
    inner = [{"flag": str(source.named(source.named(planet)["limit"])["has_planet_flag"]), "deposit": tables_deposits.deposit_id(source.named(planet)["add_deposit"])} for planet in story_effects.find_all(star, "random_system_planet")]
    return {"star": tables_deposits.deposit_id(source.named(star)["set_deposit"]), "inner": inner}


TRIGGER_FILE = "common/scripted_triggers/08_scripted_triggers_infernals.txt"


def civics_of(limit: Any) -> list[str]:
    triggers = {key: block for key, block in source.parse(TRIGGER_FILE) if isinstance(key, str) and isinstance(block, list)}
    found = []
    for key, raw in source.pairs(limit):
        if key == "has_valid_civic":
            found.append(renames.generic(str(raw)))
        elif key in triggers:
            found += civics_of(triggers[key])
        elif isinstance(raw, list):
            found += civics_of(raw)
    return found


def civic_start() -> list[dict[str, Any]]:
    entries = story_effects.event_entries(START_EVENT)
    ctx = {"table": TABLE, "row": "start", "depth": 0, "seen": frozenset({START_EVENT})}
    rows = []
    for block in [value for key, value in source.pairs(source.named(entries)["immediate"]) if key == "if" and isinstance(value, list)]:
        limit = source.named(block).get("limit", [])
        civics = civics_of(limit)
        if not civics or "has_origin" in str(limit):
            continue
        body = [item for item in block if item[0] not in ("limit", "if")]
        rows.append({"civics": civics, "ops": story_effects.compile_effects(body, "country", ctx)})  # events/infernals_1_events.txt:23-113 (the world forger neighbour rerolls at :27-63 are the nested ifs left out here)
    return rows


def size_row() -> dict[str, float]:
    steps = variable_steps(story_effects.event_entries(SIZE_EVENT), SIZE_VARIABLE)
    return {"divisor": steps["divide_variable"], "base": steps["change_variable"]}  # events/infernals_1_events.txt:1584-1594 (progress / 15 + 50)


def extract_infernals() -> dict[str, Any]:
    return {"stages": stage_rows(), "events": event_rows(), "planets": planet_flags(), "start": start_rows(), "size": size_row(), "civicStart": civic_start(), "constants": [{"redGiant": RED_GIANT, "traits": trait_constants(), "tunnelJobs": tunnel_jobs()}]}
