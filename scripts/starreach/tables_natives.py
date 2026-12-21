from __future__ import annotations

import re
from typing import Any

import output
import source

INITIALIZERS = "common/solar_system_initializers/pre_ftl_initializers.txt"
EFFECTS = "common/scripted_effects/pre_ftl_scripted_effects.txt"
PROGRESS_FILE = "common/situations/03_AI_empire_situations.txt"
VARIABLES = "common/scripted_variables/05_scripted_variables_first_contact_dlc.txt"
MISSIONS = "common/observation_station_missions/00_missions.txt"
SCRIPT_VALUES = "common/script_values/00_script_values.txt"
ARMY_FILE = "common/armies/02_event_armies.txt"
FIRST_CONTACT_DIR = "common/first_contact"
FIRST_CONTACT_EVENTS = ("events/first_contact_events.txt", "events/first_contact_dlc_events.txt")
AWARENESS_EVENTS = "events/pre_ftl_awareness_events.txt"
AWARENESS_EFFECTS = "common/scripted_effects/first_contact_dlc_effects.txt"
TRIGGERS = "common/scripted_triggers/02_scripted_triggers_first_contact_dlc.txt"
SITUATION_EVENTS = "events/first_contact_dlc_situation_events.txt"
SHIP_SIZES = "common/ship_sizes/00_ship_sizes.txt"
ON_ACTIONS = "common/on_actions/00_on_actions.txt"

AGES = ("stone_age", "bronze_age", "iron_age", "late_medieval_age", "renaissance_age", "steam_age", "industrial_age", "machine_age", "atomic_age", "early_space_age")
ERA_TRIGGERS = {"pre_ftl_ancient_era": "ancient", "pre_ftl_medieval_era": "medieval", "pre_ftl_victorian_era": "victorian", "pre_ftl_modern_era": "modern"}
GROWTH_VARIABLES = {
    "stone_age": None,
    "bronze_age": "ancient_or_medieval_era_growth",
    "iron_age": "ancient_or_medieval_era_growth",
    "late_medieval_age": "ancient_or_medieval_era_growth",
    "renaissance_age": "ancient_or_medieval_era_growth",
    "steam_age": "victorian_era_growth",
    "industrial_age": "victorian_era_growth",
    "machine_age": "machine_age_growth",
    "atomic_age": "atomic_age_growth",
    "early_space_age": "early_space_age_growth",
}
RATE_VARIABLES = {
    "stone_age": "early_progress_rate",
    "bronze_age": "early_progress_rate",
    "iron_age": "early_progress_rate",
    "late_medieval_age": "early_progress_rate",
    "renaissance_age": "mid_progress_rate",
    "steam_age": "mid_progress_rate",
    "industrial_age": "mid_progress_rate",
    "machine_age": "mid_progress_rate",
    "atomic_age": "late_progress_rate",
    "early_space_age": "late_progress_rate",
}
ARMY_KEYS = {"primitive_army": "primitive", "industrial_army": "industrial", "postatomic_army": "postatomic"}
TEMPLATE_KINDS = {
    "pre_ftl_init_01": ("standard", "pre-ftl", "M23"),
    "pre_ftl_hive_init_01": ("standard", "hive", "M23"),
    "pre_ftl_deneb_system": ("deneb", "pre-ftl", "M23"),
    "pre_ftl_init_sol": ("sol", "pre-ftl", "excluded"),
    "sanctuary_system": ("sanctuary", "pre-ftl", "M24"),
    "pre_ftl_shattered_ring": ("shattered-ring", "pre-ftl", "M24"),
    "pre_ftl_inf_init_01": ("infernal", "pre-ftl", "M43"),
    "pre_ftl_inf_hive_init_01": ("infernal", "hive", "M43"),
}
ORIGINS = (
    ("default", "pre_ftl_default"),
    ("mechanists", "pre_ftl_mechanists"),
    ("life-seeded", "pre_ftl_life_seeded"),
    ("ocean-paradise", "pre_ftl_ocean_paradise"),
    ("subterranean", "pre_ftl_subterranean"),
)
DAYS_PER_YEAR = 360
ROUTE_DEPTH = 8
# Engine rules (not in the files, labelled in docs/starreach/natives.md): invasionPowerRatio (AI landing ratio, the same 1.5 as ai/war/campaign),
# nativeLossShare (share of native pops killed by a landing).
# Defending armies per native world, counted in the 4.6.2 save of 2205 (every native world of an era has the same number).
ARMY_COUNTS = {"primitive": 3, "industrial": 6, "postatomic": 6}
DOCUMENTED = {
    "invasionPowerRatio": 1.5,
    "nativeLossShare": 0.5,
}


def blocks(entries: Any, key: str) -> list[Any]:
    return [value for name, value in entries if name == key and isinstance(value, list)]


def first(entries: Any, key: str) -> Any:
    found = blocks(entries, key)
    return found[0] if found else []


def number(raw: Any, default: float = 0) -> Any:
    value = source.scalar(raw, default)
    return value if isinstance(value, (int, float)) and not isinstance(value, bool) else default


def walk_all(entries: Any, key: str, found: list[Any]) -> None:
    if not isinstance(entries, list):
        return
    for item in entries:
        if not isinstance(item, tuple):
            continue
        name, value = item
        if name == key and isinstance(value, list):
            found.append(value)
        walk_all(value, key, found)


def find_value(entries: Any, key: str) -> Any:
    if not isinstance(entries, list):
        return None
    for item in entries:
        if not isinstance(item, tuple):
            continue
        name, value = item
        if name == key and isinstance(value, str):
            return value
        inner = find_value(value, key)
        if inner is not None:
            return inner
    return None


def top_blocks(path: str) -> dict[str, Any]:
    return {key: block for key, block in source.parse(path) if isinstance(key, str) and isinstance(block, list)}


def age_weights(effect: Any) -> list[dict[str, Any]]:
    lists: list[Any] = []
    walk_all(effect, "random_list", lists)
    rows = []
    for name, value in lists[0]:
        age = find_value(value, "set_pre_ftl_age")
        if age is not None:
            rows.append({"age": age, "weight": number(name)})
    return rows


def template_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in top_blocks(INITIALIZERS).items():
        if key.startswith("@") or key not in TEMPLATE_KINDS:
            continue
        fields = source.named(block)
        odds = source.named(fields.get("usage_odds", []))
        modifiers = []
        for modifier in blocks(fields.get("usage_odds", []), "modifier"):
            text = str(modifier)
            for condition, name in (("has_infernals", "infernals"), ("is_fe_cluster", "fallen-cluster"), ("has_first_contact_dlc", "first-contact"), ("has_federations_dlc", "federations")):
                if condition in text:
                    modifiers.append(name)
            if "has_star_flag" in text:
                modifiers.append("max-one")
        kind, population, status = TEMPLATE_KINDS[key]
        line = source.INSTALL.joinpath(INITIALIZERS).read_text(encoding="utf-8-sig", errors="replace").split(f"\n{key} = {{")[0].count("\n") + 2
        rows.append(
            {
                "id": key.replace("_", "-"),
                "key": key,
                "line": line,
                "kind": kind,
                "population": population,
                "status": status,
                "base": number(odds.get("base")) if key not in ("sanctuary_system", "pre_ftl_shattered_ring") else source.variable("spawn_system_common" if key == "sanctuary_system" else "spawn_system_slightlycommon"),
                "maxInstances": number(fields.get("max_instances")),
                "primitiveSystem": source.scalar(fields.get("primitive_system"), False) is True,
                "conditions": sorted(set(modifiers)),
                "star": source.scalar(fields.get("class"), ""),
            }
        )
    return rows


def effect_block(name: str) -> Any:
    return top_blocks(EFFECTS)[name]


def origin_rows() -> list[dict[str, Any]]:
    block = effect_block("select_pre_ftl_origin")
    lists: list[Any] = []
    walk_all(block, "random_list", lists)
    entries = lists[0]
    weights: dict[str, float] = {}
    for name, value in entries:
        text = str(value)
        for origin, flag in ORIGINS:
            if flag in text:
                weights.setdefault(origin, number(name))
    return [{"id": origin, "weight": weights[origin], "flag": flag} for origin, flag in ORIGINS]


def draw_rows() -> dict[str, Any]:
    early = age_weights(effect_block("create_early_pre_ftl_empire"))
    late = age_weights(effect_block("create_late_pre_ftl_empire"))
    pick_lists: list[Any] = []
    walk_all(effect_block("create_pre_ftl_empire"), "random_list", pick_lists)
    picks = {("late" if "create_late_pre_ftl_empire" in str(value) else "early"): number(name) for name, value in pick_lists[0]}
    return {"pickEarly": picks["early"], "pickLate": picks["late"], "early": early, "late": late}


def era_rows() -> dict[str, str]:
    triggers = top_blocks(TRIGGERS)
    eras: dict[str, str] = {}
    for key, era in ERA_TRIGGERS.items():
        found: list[Any] = []
        walk_all(triggers[key], "has_pre_ftl_age", found)
        text = str(triggers[key])
        for age in AGES:
            if f"'{age}'" in text:
                eras[age] = era
    return eras


def awareness_gain() -> dict[str, float]:
    body = source.INSTALL.joinpath(AWARENESS_EFFECTS).read_text(encoding="utf-8-sig", errors="replace").split("\nadd_age_based_awareness_effect = {")[1].split("\nsubtract_age_based_awareness_effect")[0]
    result: dict[str, float] = {}
    for era_key, era in ERA_TRIGGERS.items():
        part = body.split(f"{era_key} = yes")[1]
        quiet, gain = [int(weight) for weight in re.findall(r"^\t\t\t(\d+) = \{", part, re.MULTILINE)[:2]]
        result[era] = gain / (quiet + gain)
    return result


def awareness_decay() -> dict[str, float]:
    body = source.INSTALL.joinpath(AWARENESS_EFFECTS).read_text(encoding="utf-8-sig", errors="replace").split("\nsubtract_age_based_awareness_effect = {")[1].split("\n}\n")[0]
    result: dict[str, float] = {}
    for era_key, era in ERA_TRIGGERS.items():
        part = body.split(f"{era_key} = yes")[1]
        lose, keep = [int(weight) for weight in re.findall(r"^\t\t\t(\d+) = \{", part, re.MULTILINE)[:2]]
        result[era] = lose / (lose + keep)
    return result


def awareness_sources() -> list[dict[str, Any]]:
    text = source.INSTALL.joinpath(AWARENESS_EVENTS).read_text(encoding="utf-8-sig", errors="replace")
    rows = []
    for part in re.split(r"\n(?=\w+_event = \{|event = \{)", text):
        event = re.search(r"\bid = (awareness\.\d+)", part)
        amount = re.search(r"AWARENESS = (\d+)", part)
        if event and amount:
            line = text[: text.index(part)].count("\n") + 1
            rows.append({"id": event.group(1), "amount": int(amount.group(1)), "line": line})
    return rows


def age_rows() -> list[dict[str, Any]]:
    eras = era_rows()
    army_for = army_rows()
    rows = []
    for index, age in enumerate(AGES):
        growth = GROWTH_VARIABLES[age]
        rows.append(
            {
                "id": age.replace("_", "-"),
                "flag": age,
                "index": index,
                "era": eras[age],
                "pops": source.variable(f"{age}_pops"),
                "growth": source.variable(growth) if growth else 0,
                "rate": source.file_variable(PROGRESS_FILE, RATE_VARIABLES[age]),
                "army": army_for.get(age, ""),
                "armies": ARMY_COUNTS.get(army_for.get(age, ""), 0),
            }
        )
    return rows


def army_rows() -> dict[str, str]:
    found: dict[str, str] = {}
    for key, block in top_blocks(ARMY_FILE).items():
        if key not in ARMY_KEYS:
            continue
        text = str(block)
        for age in AGES:
            if f"'{age}'" in text:
                found[age] = ARMY_KEYS[key]
    return found


def army_stats() -> list[dict[str, Any]]:
    blocks_by_key = top_blocks(ARMY_FILE)
    rows = []
    for key, kind in ARMY_KEYS.items():
        fields = source.named(blocks_by_key[key])
        rows.append({"id": kind, "key": key, "damage": number(fields["damage"]), "health": number(fields["health"]), "morale": number(fields["morale"])})
    return rows


def progress_constants() -> dict[str, Any]:
    situation = top_blocks(PROGRESS_FILE)["pre_ftl_tech_progress_situation"]
    stages = source.named(first(situation, "stages"))
    end = number(source.named(next(iter(stages.values()))).get("end"))
    monthly = first(situation, "monthly_progress")
    multipliers: dict[str, float] = {}
    for block in blocks(monthly, "modifier"):
        fields = source.named(block)
        if "mult" in fields:
            multipliers.setdefault(str(fields.get("desc")), number(fields["mult"]))
    mult_by_desc = {str(source.named(block).get("desc")): number(source.named(block).get("mult")) for block in blocks(monthly, "modifier") if "mult" in source.named(block)}
    awareness = {str(source.named(block).get("desc")): number(source.named(block)["add"]) for block in blocks(monthly, "modifier") if "add" in source.named(block) and str(source.named(block).get("desc")).startswith("awareness_")}
    events = top_blocks(SITUATION_EVENTS)
    text = source.INSTALL.joinpath(SITUATION_EVENTS).read_text(encoding="utf-8-sig", errors="replace")
    gate = text.split("id = preftl.5\n")[1].split("\n}\n")[0]
    odds = [int(weight) for weight in re.findall(r"^\t\t\t(\d+) = ", gate, re.MULTILINE)[:3]]
    breakthrough = text.split("id = preftl.10\n")[1].split("\n}\n")[0]
    setback = text.split("id = preftl.15\n")[1].split("\n}\n")[0]
    return {
        "stageEnd": end,
        "awarenessLow": awareness["awareness_low"],
        "awarenessPartial": awareness["awareness_partial"],
        "awarenessHigh": awareness["awareness_high"],
        "awarenessFull": awareness["awareness_full"],
        "acquiredTechMult": mult_by_desc["acquired_tech"],
        "breakthroughMult": 2.0,
        "setbackMult": 0.25,
        "earlyGameMult": 0.5,
        "openEnlightenmentMult": 3.0,
        "gateNothing": odds[0],
        "gateBreakthrough": odds[1],
        "gateSetback": odds[2],
        "breakthroughMonths": [int(months) for months in re.findall(r"months = (\d+)", breakthrough)],
        "setbackMonths": [int(months) for months in re.findall(r"months = (\d+)", setback)],
        "setbackMinProgress": int(re.search(r"situation_progress >= (\d+)", setback).group(1)),
        "initialProgressMax": 1900,
        "initialProgressMaxEarlySpace": 960,
    }


def mission_rows() -> tuple[list[dict[str, Any]], float]:
    blocks_by_key = top_blocks(MISSIONS)
    spy = source.named(top_blocks(SCRIPT_VALUES)["pre_ftl_spy_network_mult"])
    rows = []
    for key in ("passive_observation", "specimen_collection", "no_observation"):
        produced: list[Any] = []
        walk_all(blocks_by_key[key], "produces", produced)
        research = next((number(source.named(entry).get("society_research")) for entry in produced if "society_research" in source.named(entry)), 0)
        rows.append({"id": key.replace("_", "-"), "key": key, "societyResearch": research, "scaled": key != "no_observation", "weight": number(source.named(first(blocks_by_key[key], "ai_weight")).get("weight"), 0)})
    return rows, number(spy.get("base"))


def station_cost() -> dict[str, Any]:
    text = source.INSTALL.joinpath(SHIP_SIZES).read_text(encoding="utf-8-sig", errors="replace")
    body = text.split("\nobservation_station = {")[1].split("\n}\n")[0]
    return {"minerals": source.variable("civilian_station_cost"), "upkeepEnergy": int(re.search(r"upkeep = \{\s*energy = (\d+)", body).group(1))}


def contact_stages() -> list[dict[str, Any]]:
    rows = []
    for path in sorted((source.COMMON / "first_contact").glob("0[0-2]_*.txt")):
        relative = str(path.relative_to(source.INSTALL)).replace("\\", "/")
        text = path.read_text(encoding="utf-8-sig", errors="replace")
        for key, block in top_blocks(relative).items():
            fields = source.named(block)
            line = text.count("\n", 0, text.index(f"\n{key} = {{")) + 2
            events = []
            for entry in blocks(block, "stage_event"):
                stage = source.named(entry)
                weight_block = first(entry, "event_weight")
                base = number(source.named(weight_block).get("weight"))
                modifier_weights = [number(source.named(m).get("weight")) for m in blocks(weight_block, "modifier") if "weight" in source.named(m)]
                events.append({"event": str(stage["event"]).replace(".", "-"), "key": str(stage["event"]), "weight": base if base > 0 else (max(modifier_weights) if modifier_weights else 1)})
            rows.append({"id": key.replace("_", "-"), "key": key, "file": path.name, "line": line, "difficulty": number(fields.get("difficulty")), "events": events})
    return rows


def event_targets() -> dict[str, list[str]]:
    found: dict[str, list[str]] = {}
    for path in FIRST_CONTACT_EVENTS:
        text = source.INSTALL.joinpath(path).read_text(encoding="utf-8-sig", errors="replace")
        for part in re.split(r"\n(?=\w+ = \{\n\tid = )", text):
            event = re.search(r"\tid = (first_contact\.\d+)", part)
            if event is None:
                continue
            targets = list(dict.fromkeys(re.findall(r"set_first_contact_stage = (\w+)", part)))
            found.setdefault(event.group(1), targets)
    return found


def observation_pulse() -> dict[str, Any]:
    text = source.INSTALL.joinpath(ON_ACTIONS).read_text(encoding="utf-8-sig", errors="replace")
    body = text.split("\non_monthly_pulse_pre_ftl_observation = {")[1].split("\n}\n")[0]
    entries = re.findall(r"^\t\t(\d+) = ([\w.]+)", body, re.MULTILINE)
    weights = {event: int(weight) for weight, event in entries}
    return {
        "total": sum(weights.values()),
        "plague": weights["preftl.2000"],
        "singularity": weights["preftl.2100"],
        "nwo": weights["preftl.2166"],
        "gateCooldownDays": 1800,
        "gateMonthlyWeight": 5,
    }


CONTACT_PATHS = {
    "proactive": ("base_contact_set", "default_stage_1", "default_stage_2", "default_end_stage_proactive"),
    "cautious": ("base_contact_set", "default_stage_1", "default_stage_2", "default_end_stage_cautious"),
    "hostile": ("base_contact_set", "default_hostile_ship_stage", "default_end_stage_hostile_with_crew"),
    "same-species": ("base_contact_set", "default_stage_1", "default_end_stage_same_species"),
    "hostile-same-species": ("base_contact_set", "default_end_stage_hostile_same_species"),
    "both-machines": ("base_contact_set", "default_stage_1", "default_end_stage_both_machines"),
    "both-hive-minds": ("base_contact_set", "default_stage_1", "default_end_stage_both_hive_minds"),
}


def contact_paths(stages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    difficulty = {row["key"]: row["difficulty"] for row in stages}
    return [{"id": name, "stages": [stage.replace("_", "-") for stage in path], "difficulties": [difficulty[stage] for stage in path]} for name, path in CONTACT_PATHS.items()]


def contact_constants() -> dict[str, Any]:
    names = (
        "FIRST_CONTACT_DICE_ROLL_MIN", "FIRST_CONTACT_DICE_ROLL_MAX", "FIRST_CONTACT_LOWER_INSIGHT_SCORE", "FIRST_CONTACT_HIGHER_INSIGHT_SCORE",
        "FIRST_CONTACT_LOWER_INSIGHT_REWARD", "FIRST_CONTACT_HIGHER_INSIGHT_REWARD", "FIRST_CONTACT_DISCOVERY_SCORE", "FIRST_CONTACT_DISCOVERY_DAYS", "FIRST_CONTACT_DISCOVERY_DAYS_AI",
    )
    constants = {output.camel(name.removeprefix("FIRST_CONTACT_")): source.define(name) for name in names}
    constants["firstStage"] = source.define("FIRST_CONTACT_FIRST_STAGE")
    return constants


def extract_natives() -> dict[str, Any]:
    missions, spy_base = mission_rows()
    stages = contact_stages()
    constants: dict[str, Any] = {
        **progress_constants(),
        **DOCUMENTED,
        "popGroupSize": source.define("POP_BULK_UNIT_SIZE"),
        "upliftCost": source.define("UPLIFT_COST_BASE"),
        "upliftInfluence": source.define("INFLUENCE_ADD_UPLIFTED_SPECIES"),
        "spyNetworkBase": spy_base,
        "stationCost": station_cost()["minerals"],
        "stationUpkeepEnergy": station_cost()["upkeepEnergy"],
        "presapientChancePercent": number(source.named(top_blocks(SCRIPT_VALUES)["presapient_spawn_chance"]).get("base")),
        "daysPerYear": DAYS_PER_YEAR,
    }
    constants["awarenessLowLimit"] = source.define("AWARENESS_LOW_LIMIT")
    constants["awarenessPartialLimit"] = source.define("AWARENESS_PARTIAL_LIMIT")
    constants["awarenessHighLimit"] = source.define("AWARENESS_HIGH_LIMIT")
    constants["awarenessMax"] = source.define("AWARENESS_MAX")
    constants["decayMinAwareness"] = 10
    constants["pulse"] = observation_pulse()
    constants["gainPerEra"] = awareness_gain()
    constants["decayPerEra"] = awareness_decay()
    return {
        "ages": age_rows(),
        "templates": template_rows(),
        "origins": origin_rows(),
        "draw": draw_rows(),
        "armies": army_stats(),
        "missions": missions,
        "awarenessSources": awareness_sources(),
        "contactStages": stages,
        "contactPaths": contact_paths(stages),
        "contactEvents": [{"id": key.replace(".", "-"), "key": key, "next": [target.replace("_", "-") for target in targets]} for key, targets in sorted(event_targets().items())],
        "contact": [contact_constants()],
        "constants": [constants],
    }
