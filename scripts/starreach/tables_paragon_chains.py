from __future__ import annotations

import re
from contextlib import contextmanager
from typing import Any, Iterator

import renames
import report
import source
import story_effects
import tables_enclaves
import tables_origin_chains as chains
import tables_situations_m26 as m26

TABLE = "paragons"
LEADER_EVENT_FILE = "paragon.41234"
PROJECT_FILE = "common/special_projects/01_projects_paragon.txt"
ORIGIN_EVENT_FILE = "events/origin_events_paragon.txt"
BEHOLDER_EVENTS = ("paragon.3", "paragon.4", "paragon.5", "paragon.10", "paragon.11", "paragon.15", "paragon.20", "paragon.25", "paragon.26", "paragon.30", "paragon.1", "paragon.102")
AZARYN_EVENTS = tuple(f"paragon.{number}" for number in (202, 204, 206, 208, 210, 212, 214, 216, 218, 220, 222, 224, 226, 228, 230, 232, 235, 240, 241, 260, 261, 265, 270, 272, 273, 275, 280))
EXAKEIDES_EVENTS = tuple(f"paragon.{number}" for number in (3100, 3104, 3105, 3110, 3114, 3115, 3116, 3117, 3120, 3121, 3122, 3123, 3125, 3126, 3127, 3130, 3131, 3132, 3135, 3140, 3141, 3144, 3145, 3146, 3147, 3148, 3160))
CHAIN_LEGENDS = {"beholder": "paragon.1", "azaryn": "paragon.228", "exakeides": "paragon.3115"}
EVENT_LEGEND = {"paragon.1": "beholder", "paragon.228": "azaryn", "paragon.3115": "exakeides", "paragon.3116": "exakeides", "paragon.3160": "exakeides"}
TRANSPARENT = {"random_planet_within_border", "random_system_within_border", "random_owned_fleet", "random_system_planet", "random_owned_planet", "solar_system"}
PLANET_KEYS = {"planet", "capital_scope", "owner.capital_scope"}
LEGEND_TARGETS = {"event_target:beholder_leader": "beholder", "event_target:azaryn_leader": "azaryn", "event_target:legendary_lost_leader": "exakeides"}
SIDE_TARGETS = {"keram_the_blorg", "hask_guttra", "jynn_apprentice", "beryllia"}
STUDIED_PLANETS = 3  # the three site projects of paragon.3120-3132; the chain counter planets_studied completes at 3 (event_chains/paragon_events chain definition)
PROJECT_KEYS = {
    "BEFRIENDING_BEHOLDER_PRESAPIENTS", "WHISPER_TEMPLE_STUDY", "WHISPER_TEMPLE_ENERGY", "UNKNOWN_COMMS_PROJECT", "AZARYNS_BACTERIA_PROJECT", "AZARYNS_RAFFLESIA_PROJECT",
    "NUCLEUS_SAMPLE_STOLEN", "LEGENDARY_LEADER_FIRST_PROJECT", "LEGENDARY_LEADER_RESUSCITATION", "LEGENDARY_LEADER_STUDY_RELIC_PROJECT", "LEGENDARY_LEADER_VOLCANO_PLANET_PROJECT",
    "LEGENDARY_LEADER_HOSTILE_PLANET_PROJECT", "LEGENDARY_LEADER_SHIP_PLANET_PROJECT", "LEGENDARY_LEADER_OPEN_WORMHOLE_PROJECT", "LEGENDARY_LEADER_SABOTAGE_FLEET_PROJECT",
    "LYSATOR_PIRATE_TREASURE", "NONA_LOST_CONVOY", "XONDAR_VALUABLE_ALLOYS", "PARAGON_ORIGIN_SPIRITUALIST_PROJECT", "PARAGON_ORIGIN_AUTHORITARIAN_PROJECT",
    "PARAGON_ORIGIN_PACIFIST_PROJECT", "PARAGON_ORIGIN_MATERIALIST_PROJECT",
}
SUCCESS_EVENT = re.compile(r"'id', '(paragon\.\d+)'\)(?:, \('days', '(\d+)'\))?")
EVENT_HEAD = re.compile(r"^(\w+_event)\s*=\s*\{[^{}]*?\bid\s*=\s*(paragon\.\d+)", re.MULTILINE | re.DOTALL)
NAMES_CACHE: dict[str, str] = {}


def lines_of(block: Any) -> list[Any]:
    return [item for item in block if isinstance(item, tuple)]


def leader_class(fields: dict[str, Any]) -> str:
    return str(fields.get("class", fields.get("CLASS", "official"))).strip('"')


def saved_target(raw: Any) -> str:
    match = re.search(r"'save_event_target_as', '(\w+)'", str(raw))
    return match.group(1) if match else ""


def trait_list(block: Any) -> list[str]:
    return [chains.trait_id(source.named(value)["trait"] if isinstance(value, list) else value) for key, value in lines_of(block) if key in ("add_trait", "remove_trait")]


def hook(key: str, raw: Any, row: str, context: dict[str, Any]) -> list[dict[str, Any]] | None:
    legend = context.get("legend")
    if key == "ruler" and isinstance(raw, list):
        return chains.ops_of(raw, row, {**context, "legend": "ruler"})
    if key == "add_event_chain_counter" and isinstance(raw, list):
        return [{"op": "flag-add", "flag": str(source.named(raw)["counter"]), "amount": source.scalar(source.named(raw).get("amount"), 1)}]
    if key in LEGEND_TARGETS and isinstance(raw, list):
        return chains.ops_of(raw, row, {**context, "legend": LEGEND_TARGETS[key]})
    if (key in PLANET_KEYS or (key.startswith("event_target:") and key.endswith(("planet", "planet_governed")))) and isinstance(raw, list):
        return chains.ops_of(raw, row, {**context, "planet": True})
    if key == "add_modifier" and context.get("planet"):
        report.unmapped_modifier(TABLE, row, f"effect:add_modifier:planet:{source.named(raw).get('modifier') if isinstance(raw, list) else raw}")
        return []
    if key in TRANSPARENT and isinstance(raw, list) and ("enable_special_project" in str(raw) or "add_deposit" in str(raw)):
        return chains.ops_of([item for item in raw if item[0] != "limit"], row, context)
    if key == "create_leader" and isinstance(raw, list):
        if context.get("creates"):
            return []
        fields = source.named(raw)
        age = source.scalar(fields.get("set_age"), 30)
        return [
            {
                "op": "leader-grant",
                "target": saved_target(raw),
                "class": leader_class(fields),
                "level": int(source.scalar(fields.get("skill"), 1)),
                "age": int(age),
                "immortal": source.scalar(fields.get("immortal"), False) is True,
                "traits": [],
            }
        ]
    if key.startswith("event_target:") and key.removeprefix("event_target:") in SIDE_TARGETS and isinstance(raw, list):
        return [{"op": "leader-grant-traits", "target": key.removeprefix("event_target:"), "traits": trait_list(raw)}]
    if legend and key in ("add_trait", "remove_trait"):
        name = source.named(raw).get("trait") if isinstance(raw, list) else raw
        return [{"op": "legend-trait", "legend": legend, "trait": chains.trait_id(name), "add": key == "add_trait"}]
    if legend and key == "add_experience" and isinstance(raw, str):
        return [{"op": "legend-xp", "legend": legend, "amount": source.scalar(raw)}]
    if legend and key == "remove_all_negative_traits":
        return [{"op": "legend-clean", "legend": legend}]
    if legend and key == "clone_leader":
        return [{"op": "legend-hire", "legend": legend}]
    if legend and key == "kill_leader":
        return [{"op": "legend-release", "legend": legend}]
    if key == "remove_relic" and isinstance(raw, str):
        return [{"op": "relic-drop", "relic": story_effects.relic_id(story_effects.bare(raw))}]
    if key == "switch" and isinstance(raw, list) and ("trigger", "has_relic") in [(item[0], item[1]) for item in lines_of(raw)]:
        return [{"op": "relic-upgrade", "steps": relic_steps(raw)}]
    if key == "change_variable" and isinstance(raw, list):
        fields = source.named(raw)
        return [{"op": "flag-add", "flag": str(fields["which"]).strip('"'), "amount": source.scalar(fields.get("value"), 0)}]
    if key == "set_variable" and isinstance(raw, list):
        fields = source.named(raw)
        return [{"op": "flag-add", "flag": str(fields["which"]).strip('"'), "amount": 0}] if source.scalar(fields.get("value"), 0) == 0 else []
    if key == "set_global_flag" and isinstance(raw, str):
        return [{"op": "flag", "flag": raw}]
    if key == "remove_global_flag" and isinstance(raw, str):
        return [{"op": "clear-flag", "flag": raw}]
    if key == "start_situation" and isinstance(raw, list):
        return [{"op": "situation", "type": m26.situation_type(str(source.named(raw)["type"]))}]
    if key in ("create_fleet", "create_ship", "create_country", "create_species", "create_pop_group"):
        return []
    return None


def relic_steps(block: Any) -> list[dict[str, str]]:
    steps = []
    for name, body in lines_of(block):
        if name == "trigger" or not isinstance(body, list):
            continue
        removed = next((story_effects.relic_id(story_effects.bare(value)) for key, value in lines_of(body) if key == "remove_relic"), "")
        added = next((story_effects.relic_id(story_effects.bare(value)) for key, value in lines_of(body) if key == "add_relic"), "")
        steps.append({"from": removed, "to": added})
    return steps


@contextmanager
def registered() -> Iterator[None]:
    chains.LEAF_HOOKS.insert(0, hook)
    try:
        with m26.leaves():
            yield
    finally:
        chains.LEAF_HOOKS.remove(hook)


def event_gate(event: str) -> None:
    chains.TRIGGER_OVERRIDES[event] = []


def event_ids(path: str) -> list[str]:
    text = (source.INSTALL / path).read_text(encoding="utf-8-sig", errors="ignore")
    return [event for kind, event in EVENT_HEAD.findall(re.sub(r"#.*", "", text)) if kind != "situation_event"]


def leader_events() -> dict[str, dict[str, Any]]:
    entries = story_effects.event_entries(LEADER_EVENT_FILE)
    immediate = next(value for key, value in entries if key == "immediate")
    owned = next(value for key, value in immediate if key == "random_owned_leader")
    switch = next(value for key, value in owned if key == "switch")
    found: dict[str, dict[str, Any]] = {}
    for flag, body in lines_of(switch):
        if flag == "trigger":
            continue
        rolls = next(value for key, value in lines_of(body) if key == "random_list")
        events = []
        idle = 0.0
        for weight, branch in lines_of(rolls):
            ids = re.findall(r"'id', '(paragon\.\d+)'", str(branch))
            if ids:
                events.append({"event": ids[0], "weight": float(source.scalar(weight))})
            else:
                idle = float(source.scalar(weight))
        found[renames.generic(flag)] = {"legend": renames.generic(flag), "events": events, "idle": idle}
    return found


def follow_events(rows: dict[str, dict[str, Any]]) -> dict[str, str]:
    legend_of: dict[str, str] = {}
    for legend, row in rows.items():
        for entry in row["events"]:
            legend_of[entry["event"]] = legend
    legend_of.update({"paragon.40111": legend_of["paragon.40110"], "paragon.40211": legend_of["paragon.40210"], "paragon.40921": legend_of["paragon.40920"]})
    return legend_of


def project_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(PROJECT_FILE):
        if key != "special_project" or not isinstance(block, list):
            continue
        fields = source.named(block)
        name = str(fields.get("key", "")).strip('"')
        if name not in PROJECT_KEYS:
            continue
        cost = tables_enclaves.project_cost(fields)
        days = source.scalar(fields.get("days_to_research"), 0)
        department = tables_enclaves.DEPARTMENTS.get(str(fields.get("tech_department", "")), "physics")
        success = [{"event": found.group(1), "days": int(found.group(2) or 0)} for found in SUCCESS_EVENT.finditer(str(fields.get("on_success", "")))]
        rows.append({"id": story_effects.project_id(name), "shipRole": tables_enclaves.ship_role(fields), "department": department, "cost": cost, "days": days if cost <= 0 else 0, "success": success})
    return rows


def project_chain_rows() -> list[dict[str, Any]]:
    return [{"id": row["id"], "department": row["department"], "days": row["days"], "cost": row["cost"], "costPerLevel": 0, "story": True, "shipRole": row["shipRole"]} for row in project_rows()]


def merged(ops: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grants = {op["target"]: op for op in walk(ops) if op["op"] == "leader-grant"}
    for op in walk(ops):
        if op["op"] == "leader-grant-traits" and op["target"] in grants:
            grants[op["target"]]["traits"] = op["traits"]
    return ops


def walk(ops: list[dict[str, Any]]) -> list[dict[str, Any]]:
    found = []
    for op in ops:
        found.append(op)
        for key in ("then", "else", "ops"):
            if isinstance(op.get(key), list):
                found += walk(op[key])
        for branch in op.get("branches", []) + op.get("options", []):
            found += walk(branch["ops"])
    return found


def prune(ops: list[dict[str, Any]]) -> list[dict[str, Any]]:
    kept = []
    for op in ops:
        for key in ("then", "else"):
            if isinstance(op.get(key), list):
                op[key] = prune(op[key])
        if op["op"] == "when" and not op["then"] and not op["else"]:
            continue
        kept.append(op)
    return kept


def studied(ops: list[dict[str, Any]]) -> None:
    for op in walk(ops):
        if op["op"] == "when" and any(inner["op"] == "schedule" and inner["event"] == "paragon.3135" for inner in op["then"]):
            op["test"] = {"op": "flag-compare", "flag": "planets_studied", "cmp": ">=", "value": STUDIED_PLANETS}


def compile_event(event: str, legend: str) -> dict[str, Any]:
    event_gate(event)
    legend = legend or EVENT_LEGEND.get(event, "")
    built = chains.event_row(event, {"legend": legend, "creates": event in CHAIN_LEGENDS.values()} if legend else {})
    for field in ("immediate", "after"):
        built[field] = prune(merged(built[field]))
        studied(built[field])
    for option in built["options"]:
        option["ops"] = prune(merged(option["ops"]))
        studied(option["ops"])
    return built


def hire_ops(event: str, legend: str) -> list[dict[str, Any]]:
    entries = story_effects.event_entries(event)
    for key, option in lines_of(entries):
        if key == "option" and ("tag", "hire_leader") in [(item[0], item[1]) for item in lines_of(option)]:
            return [op for op in chains.ops_of([item for item in option if item[0] != "hidden_effect"], event, {}) if op["op"] != "leader-grant"]
    return []


def legend_rows() -> list[dict[str, Any]]:
    from tables_paragons import names, trait_id

    lookup = names()
    rows = []
    for legend, event in CHAIN_LEGENDS.items():
        entries = story_effects.event_entries(event)
        immediate = next(value for key, value in entries if key == "immediate")
        create = next(value for key, value in walk_blocks(immediate) if key == "create_leader")
        fields = source.named(create)
        trait_block = lines_of(fields["traits"]) if "traits" in fields else []
        effect = [item for key, value in lines_of(fields.get("effect", [])) if key == "add_trait" for item in [value]]
        ordered = [trait_id(value) for _, value in trait_block] + [trait_id(source.named(value)["trait"]) for value in effect if isinstance(value, list)]
        ethic = str(fields.get("background_ethic", "")).strip('"')
        rows.append(
            {
                "id": legend,
                "name": lookup[str(fields["name"]).strip('"')],
                "class": leader_class(fields),
                "level": int(source.scalar(fields["skill"])),
                "age": int(source.scalar(fields.get("set_age"), 0)),
                "immortal": source.scalar(fields.get("immortal"), False) is True,
                "ethic": renames.ETHICS.get(ethic, "") if ethic else "",
                "traits": ordered,
            }
        )
    return rows


def walk_blocks(entries: Any) -> Iterator[tuple[str, Any]]:
    for key, value in lines_of(entries):
        yield key, value
        if isinstance(value, list):
            yield from walk_blocks(value)


def extract_chains() -> dict[str, Any]:
    follows = leader_events()
    legend_of = follow_events(follows)
    events: list[dict[str, Any]] = []
    with registered():
        for event, legend in sorted(legend_of.items()):
            events.append(compile_event(event, legend))
        for event in BEHOLDER_EVENTS + AZARYN_EVENTS + EXAKEIDES_EVENTS:
            events.append(compile_event(event, ""))
        for event in event_ids(ORIGIN_EVENT_FILE):
            events.append(compile_event(event, ""))
        hires = {legend: hire_ops(row["event"], legend) for legend, row in {renames.generic(r["flag"]): r for r in renowned_events()}.items()}
    unique = {row["id"]: row for row in events}
    for row in unique.values():
        if not any(row[field] for field in ("immediate", "after")) and all(not option["ops"] for option in row["options"]):
            report.exclude_row(TABLE, row["id"], "the event carries no modelled effect (portrait, notification or ship scripting only)")
    return {"events": sorted(unique.values(), key=lambda row: row["id"]), "projects": project_rows(), "followups": list(follows.values()), "legends": legend_rows(), "hires": hires}


def renowned_events() -> list[dict[str, str]]:
    from tables_paragons import RENOWNED_EVENTS

    return [{"flag": re.search(r"'GLOBAL_EVENT_TARGET', '(renowned_\w+)'", str(story_effects.event_entries(event))).group(1), "event": event} for event in RENOWNED_EVENTS]
