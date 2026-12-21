from __future__ import annotations

import re
from contextlib import nullcontext
from typing import Any, Callable

import output
import renames
import report
import source
import tables_shortages
import tables_situations_m26 as m26
import triggers
from source import cw

SITUATION_DIR = "common/situations"
README_FILE = "99_README_SITUATIONS.txt"
TOP_LEVEL = re.compile(r"^([a-z_0-9]+) = \{", re.MULTILINE)
TABLE = "situations"
APPROACH_PREFIX = re.compile(r"^(deficit_approach_|approach_revolt_|approach_)")
BUILT_FILES = {"02_deficit_situations.txt"}
BUILT_KEYS = {"situation_planetary_revolt", "situation_machine_uprising"}
M23_KEYS = ("pre_ftl_tech_progress_situation", "situation_observation_insight", "situation_pre_ftl_plague", "situation_pre_ftl_singularity", "situation_pre_ftl_nwo")  # M23
BUILT_KEYS |= set(M23_KEYS)  # M23
BUILT_KEYS.add("situation_nomad_economy")  # M38e: stages by section weight over the reserve share, approaches and modifiers are read by nomads/economy
EXCLUDED_FILES = {
    "06_astral_planes_situations.txt": "Astral Planes DLC is out of scope (user, 2026-12-16)",
    "07_cosmic_storms_situations.txt": "Cosmic Storms DLC is out of scope (user, 2026-12-16)",
    "16_forceofwill_situations.txt": "Willpower and Force of Will are out of scope (user, 2026-12-16)",
}
FILE_MILESTONES = {
    "01_narrative_situations.txt": "M26",
    "01_overlord_situations.txt": "M26",
    "01_toxoid_situations.txt": "M26",
    "02_strategic_situations.txt": "M26",
    "03_AI_empire_situations.txt": "M26",
    "03_origin_situations.txt": "M46",
    "04_first_contact_dlc_situations.txt": "M23",
    "05_paragon_situations.txt": "M42",
    "08_machine_age_situations.txt": "M40",
    "11_grand_archive_situations.txt": "M39",
    "12_biogenesis_situations.txt": "M36",
    "12_unplugged_situations.txt": "M45",
    "13_extreme_frontiers_situations.txt": "M45",
    "13_infernal_situations.txt": "M43",
    "13_shroud_situations.txt": "M46",
    "14_nomads_situations.txt": "M38",
}
KEY_MILESTONES = {
    "pre_ftl_tech_progress_situation": "M23",
    "situation_synth_queen_doomclock": "M41",
    "situation_synth_queen_player_facing": "M41",
    "situation_paperclips": "M41",
}
IGNORED = {"custom_tooltip", "log_error", "limit", "tooltip", "save_event_target_as", "save_global_event_target_as", "owned_planet_list_tooltip", "random_events", "events", "modifier", "icon", "icon_background", "trigger", "name", "ai_chance", "text", "response_text", "hidden_trigger"}
EXTRA_WALK: dict[str, Callable[[Any, dict[str, Any]], list[dict[str, Any]]]] = {}  # M25: effect keys other tables turn into ops (tables_distant_stars)
EXTRA_PRIOR: dict[str, Callable[[Any, dict[str, Any]], list[dict[str, Any]] | None]] = {}  # M43d: like EXTRA_WALK but tried before the built-in keys, and None leaves the key to them (tables_infernals_world)
CURRENT = {"key": ""}  # M43d: the situation or event whose ops are being walked
BRANCH: dict[str, Any] = {"group": 0, "branch": 0, "weight": 0, "target": False, "next": 0}  # M26: random_list branch and target scope of the op being walked
EVENT_KEYS = {"situation_event", "country_event", "carrier_event", "planet_event", "fleet_event", "pop_event", "leader_event", "ship_event", "system_event", "galactic_object_event"}
FLAG_KEYS = {"set_situation_flag": False, "set_timed_situation_flag": True, "set_country_flag": False, "set_timed_country_flag": True, "set_timed_carrier_flag": True, "set_carrier_flag": False}
NATIVE_CHECKS = {"has_actual_deficit", "resource_income_compare", "has_negative_income_with_stockpile"}
NATIVE_VALUES = {"deficit_situation_progress_value"}
NATIVE_TOTALS = {"situation_planetary_revolt": "revolt", "situation_machine_uprising": "uprising", "situation_unplugged_identity": "identity"}
NATIVE_TOTALS.update({key: "natives" for key in M23_KEYS})  # M23: progress runs in actors/primitives (NATIVE_PROGRESS, NATIVE_SITUATIONS)
PLAYER_ONLY = {"is_difficulty", "is_ai"}


def blocks(entries: Any, key: str) -> list[Any]:
    return [value for name, value in entries if name == key and isinstance(value, list)]


def first_block(entries: Any, key: str) -> Any:
    found = blocks(entries, key)
    return found[0] if found else []


def section_weight(raw: Any) -> float:
    return number_of(source.named(raw).get("base")) if isinstance(raw, list) else number_of(raw)


def number_of(raw: Any, default: float = 0) -> float:
    value = source.scalar(raw, default)
    return value if isinstance(value, (int, float)) and not isinstance(value, bool) else default


def scripted_effect_names() -> set[str]:
    names: set[str] = set()
    for path in sorted((source.COMMON / "scripted_effects").glob("*.txt")):
        names |= set(TOP_LEVEL.findall(path.read_text(encoding="utf-8-sig", errors="replace")))
    return names


def locations() -> dict[str, tuple[str, int]]:
    found: dict[str, tuple[str, int]] = {}
    for path in sorted((source.COMMON / "situations").glob("*.txt")):
        if path.name == README_FILE:
            continue
        text = path.read_text(encoding="utf-8-sig", errors="replace")
        for match in TOP_LEVEL.finditer(text):
            found[match.group(1)] = (path.name, text.count("\n", 0, match.start()) + 1)
    return found


def status_of(key: str, file: str) -> str:
    if key in BUILT_KEYS or file in BUILT_FILES:
        return "built"
    if key in m26.M26_STATUS:
        return m26.M26_STATUS[key]
    if file in EXCLUDED_FILES:
        return "excluded"
    return KEY_MILESTONES.get(key) or FILE_MILESTONES[file]


def guard_of(block: Any, built: bool) -> dict[str, Any]:
    if not built or not block:
        return triggers.TRUE
    predicate, _ = triggers.compile_condition(triggers.without_absent_flags(tables_shortages.rewrite(block, False)))
    return predicate if predicate is not None else triggers.FALSE


def conjunction(left: dict[str, Any], right: dict[str, Any]) -> dict[str, Any]:
    if triggers.is_const(left, True):
        return right
    if triggers.is_const(right, True):
        return left
    return triggers.conjunction([left, right])


def op_row(kind: str, name: str, guard: dict[str, Any], amount: float = 0, scaled: bool = False, days: float = 0, floor: float = 0, cap: float = 0) -> dict[str, Any]:
    return {"op": kind, "name": name, "amount": amount, "scaled": scaled, "days": days, "floor": floor, "cap": cap, "guard": guard, "group": BRANCH["group"], "branch": BRANCH["branch"], "weight": BRANCH["weight"], "target": BRANCH["target"]}


def days_of(block: Any) -> float:
    fields = source.named(block)
    if "days" in fields:
        return number_of(fields["days"])
    if "months" in fields:
        return number_of(fields["months"]) * 30  # M43d: TABLES.eventRules daysPerYear 360 / 12 months
    if "years" in fields:
        return number_of(fields["years"]) * 360
    return 0


def resource_ops(block: Any, guard: dict[str, Any]) -> list[dict[str, Any]]:
    fields = source.named(block)
    scaled = "mult" in fields
    rows = []
    for name, raw in source.pairs(block):
        resource = renames.resource(name) if isinstance(raw, str) else None
        if resource is not None:
            rows.append(op_row("add-resource", resource, guard, number_of(raw), scaled))
    return rows


def walk(entries: Any, guard: dict[str, Any], built: bool, scripted: set[str], found: list[dict[str, Any]], unmodelled: list[str]) -> None:
    previous: dict[str, Any] | None = None
    for key, value in source.pairs(entries) if isinstance(entries, list) else []:
        prior = EXTRA_PRIOR[key](value, guard) if key in EXTRA_PRIOR else None
        if prior is not None:
            found.extend(prior)
            continue
        if key in ("if", "else_if", "else"):
            limit = guard_of(first_block(value, "limit"), built)
            if key == "else" and previous is not None:
                inner = conjunction(guard, triggers.negation(previous))
            else:
                inner = conjunction(guard, limit)
            previous = limit
            walk(value, inner, built, scripted, found, unmodelled)
        elif key == "add_resource" and isinstance(value, list):
            found.extend(resource_ops(value, guard))
        elif key == "add_modifier" and isinstance(value, list):
            found.append(op_row("add-modifier", str(source.named(value).get("modifier", "")), guard, days=days_of(value)))
        elif key == "start_situation" and isinstance(value, list):
            found.append(op_row("start-situation", str(source.named(value).get("type", "")), guard))
        elif key == "destroy_situation":
            found.append(op_row("destroy", "", guard))
        elif key == "add_situation_progress":
            found.append(op_row("add-progress", "", guard, amount=number_of(value) if isinstance(value, str) else number_of(source.named(value).get("value"))))
        elif key == "add_monthly_resource_mult" and isinstance(value, list):
            fields = source.named(value)
            resource = renames.resource(str(fields.get("resource")))
            if resource is not None:
                found.append(op_row("add-monthly-resource", resource, guard, amount=number_of(fields.get("value")), floor=number_of(fields.get("min")), cap=number_of(fields.get("max"))))
        elif key == "abort_situation":
            found.append(op_row("abort", "", guard))
        elif key == "set_situation_approach":
            found.append(op_row("set-approach", m26.approach_id(str(value)), guard))
        elif key == "set_situation_locked":
            found.append(op_row("set-flag" if value == "yes" else "remove-flag", "locked", guard))
        elif key == "remove_situation_flag":
            found.append(op_row("remove-flag", str(value), guard))
        elif key in ("target", "owner") and isinstance(value, list):
            previous = BRANCH["target"]
            BRANCH["target"] = key == "target"
            walk(value, guard, built, scripted, found, unmodelled)
            BRANCH["target"] = previous
        elif key == "random_list" and isinstance(value, list):
            BRANCH["next"] += 1
            saved = (BRANCH["group"], BRANCH["branch"], BRANCH["weight"])
            index = 0
            for chance, branch in source.pairs(value):
                if isinstance(branch, list) and isinstance(source.scalar(chance), (int, float)):
                    index += 1
                    BRANCH["group"], BRANCH["branch"], BRANCH["weight"] = BRANCH["next"], index, number_of(chance)
                    walk(branch, guard, built, scripted, found, unmodelled)
            BRANCH["group"], BRANCH["branch"], BRANCH["weight"] = saved
        elif key == "remove_country_flag" and isinstance(value, str) and value in triggers.MODELLED_FLAGS:  # M40
            found.append(op_row("remove-country-flag", value, guard))
        elif key == "set_policy" and isinstance(value, list) and source.named(value).get("policy") == "cyberization_standards":  # M40b: events/machine_age_situation_events_1.txt:1154-1249, 6549-6582; the policy is held as a country flag read back through has_policy_flag (policies/01_policies_machine_age.txt:127-276)
            kept = "limited" if "limited" in str(source.named(value).get("option")) else "full"
            found.append(op_row("set-country-flag", f"cyberization-standards-{kept}", guard))
            found.append(op_row("remove-country-flag", f"cyberization-standards-{'full' if kept == 'limited' else 'limited'}", guard))
        elif key in FLAG_KEYS:
            name = str(value) if isinstance(value, str) else str(source.named(value).get("flag", ""))
            if key in ("set_country_flag", "set_timed_country_flag") and name in triggers.MODELLED_FLAGS:  # M40
                found.append(op_row("set-country-flag", name, guard))
                continue
            found.append(op_row("set-flag", name, guard, days=days_of(value) if isinstance(value, list) else 0))
        elif key in EVENT_KEYS:
            event = str(source.named(value).get("id", "")) if isinstance(value, list) else str(value)
            found.append(op_row("spawn-event", event, guard, days=days_of(value) if isinstance(value, list) else 0))  # M43d: the delay of days, months or years
        elif key == "enable_special_project" and isinstance(value, list):  # M43: events/infernals_1_events.txt:1380, 1385
            found.append(op_row("scripted", "project:" + str(source.named(value).get("name", "")).strip(chr(34)).lower().replace("_", "-"), guard))
        elif key in EXTRA_WALK:  # M25
            found.extend(EXTRA_WALK[key](value, guard))
        elif key in IGNORED:
            continue
        elif key in scripted:
            found.append(op_row("scripted", key, guard))
        elif isinstance(value, list):
            walk(value, guard, built, scripted, found, unmodelled)
        else:
            unmodelled.append(key)


def ops_of(block: Any, built: bool, scripted: set[str], key: str, ending: str) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    unmodelled: list[str] = []
    BRANCH.update({"group": 0, "branch": 0, "weight": 0, "target": False})
    BRANCH["next"] = 0
    CURRENT["key"] = key
    walk(block, triggers.TRUE, built, scripted, found, unmodelled)
    for name in unmodelled:
        report.SITUATION_UNMODELLED[(key, ending)].append(name)
    return found


def effect_rows(block: Any, row: str, approach: bool) -> list[dict[str, Any]]:
    owner = tables_shortages.container_rows(block, row, approach)
    renamed = [("modifier" if name == "target_modifier" else "triggered_modifier", value) for name, value in block if name in ("target_modifier", "triggered_target_modifier")]
    target = tables_shortages.container_rows(renamed, row, approach)
    return [{**item, "target": False} for item in owner] + [{**item, "target": True} for item in target]


def stage_rows(situation: Any, key: str, built: bool, scripted: set[str]) -> list[dict[str, Any]]:
    rows = []
    for name, block in tables_shortages.stage_blocks(situation):
        fields = source.named(block)
        rows.append(
            {
                "id": name,
                "end": number_of(fields.get("end")),
                "sectionWeight": section_weight(fields.get("section_weight")),
                "onFirstEnter": ops_of(first_block(block, "on_first_enter"), built, scripted, key, f"stage {name}"),
                "effects": effect_rows(block, f"{key}:{name}", False) if built else [],
                "resources": m26.stage_resources(block, key, name) if key in m26.KEYS else [],
            }
        )
    return rows


def approach_rows(situation: Any, key: str, stage_names: list[str], built: bool) -> list[dict[str, Any]]:
    rows = []
    for block in blocks(situation, "approach"):
        fields = source.named(block)
        row_id = APPROACH_PREFIX.sub("", fields["name"]).replace("_", "-")
        base, bonuses = tables_shortages.ai_weight(block, stage_names) if built and key not in m26.KEYS else (number_of(source.named(first_block(block, "ai_weight")).get("base")), [])
        extras = m26.approach_extras(block, key, row_id) if key in m26.KEYS else {"allow": triggers.TRUE, "resources": [], "aiWeight": {"base": 0, "modifiers": []}}
        rows.append(
            {
                "id": row_id,
                "isDefault": source.scalar(fields.get("default"), False) is True,
                "potential": tables_shortages.predicate_of(first_block(block, "potential"), f"{key}:{row_id}", "approach potential", approach=True) if built else triggers.TRUE,
                "aiBase": base,
                "aiStageBonus": bonuses,
                "effects": effect_rows(block, f"{key}:{row_id}", True) if built and key not in NATIVE_TOTALS else [],
                **extras,
            }
        )
    if key in m26.KEYS and rows and not any(row["isDefault"] for row in rows):
        rows[0]["isDefault"] = True
    return rows


def monthly_terms(situation: Any, key: str, built: bool) -> list[dict[str, Any]]:
    if key in m26.KEYS:
        return m26.monthly_terms(situation, key, blocks(first_block(situation, "monthly_progress"), "modifier"))
    terms = []
    for block in blocks(first_block(situation, "monthly_progress"), "modifier"):
        text = str(block)
        if not built or any(name in text for name in PLAYER_ONLY):
            continue
        fields = source.named(block)
        checks = sorted(name for name in NATIVE_CHECKS if name in text)
        if not checks:
            report.SITUATION_UNMODELLED[(key, "monthly_progress")].append(str(fields.get("desc", "?")))
            continue
        kind, raw = next((name, fields[name]) for name in ("add", "subtract", "mult") if name in fields)
        value = next((name for name in NATIVE_VALUES if name in str(raw)), "")
        terms.append({"desc": fields.get("desc", ""), "op": kind, "amount": 0 if value else number_of(raw), "value": value, "checks": checks, "when": triggers.TRUE})
    return terms


def monthly_row(situation: Any, key: str, built: bool) -> dict[str, Any]:
    block = first_block(situation, "monthly_progress")
    return {"base": m26.BASE_OVERRIDES.get(key, number_of(source.named(block).get("base"))), "native": NATIVE_TOTALS.get(key, ""), "terms": monthly_terms(situation, key, built)}


def monthly_events(situation: Any) -> list[dict[str, Any]]:
    block = first_block(situation, "on_monthly")
    fixed = first_block(block, "events")
    rows = [{"weight": 0, "event": event} for event in fixed if isinstance(event, str)]
    rows += [{"weight": number_of(name), "event": raw} for name, raw in source.pairs(first_block(block, "random_events")) if isinstance(raw, str) and raw != "0"]
    return rows


def monthly_null(situation: Any) -> float:
    return sum(number_of(name) for name, raw in source.pairs(first_block(first_block(situation, "on_monthly"), "random_events")) if raw == "0")


def situation_row(key: str, situation: Any, where: tuple[str, int], scripted: set[str]) -> dict[str, Any]:
    with (m26.leaves() if key in m26.KEYS else nullcontext()):
        return compiled_row(key, situation, where, scripted)


def compiled_row(key: str, situation: Any, where: tuple[str, int], scripted: set[str]) -> dict[str, Any]:
    file, line = where
    built = status_of(key, file) == "built" or key in m26.KEYS
    fields = source.named(situation)
    stages = stage_rows(situation, key, built, scripted)
    if "total_progress" in fields:
        total = sum(item["sectionWeight"] for item in stages)
        running = 0.0
        for item in stages:
            running += item["sectionWeight"]
            item["end"] = round(100 * running / total, 6)
    names = [item["id"] for item in stages]
    scope = m26.SCOPE.get(key) or ("colony" if (source.scalar(fields.get("revolt_situation"), False) is True or "target_modifier" in fields or any(effect["target"] for item in stages for effect in item["effects"])) else "country")
    abort = first_block(situation, "abort_trigger")
    lost = key in m26.KEYS and m26.lost_target(abort)
    return {
        "id": key.replace("_", "-"),
        "key": key,
        "file": file,
        "line": line,
        "status": status_of(key, file),
        "scope": scope,
        "startValue": number_of(fields.get("start_value")),
        "initialProgress": 50 if "total_progress" in fields else number_of(fields.get("initial_progress")),  # M38e: a section-weight situation reads progress as the reserve share in percent, 10000 of the 15000-20000 reserves at the start is the stable stage
        "bidirectional": fields.get("progress_direction") == "bidirectional",
        "permanent": source.scalar(fields.get("permanent"), False) is True,
        "sectionWeights": "total_progress" in fields,
        "potential": tables_shortages.predicate_of(m26.unwrap(first_block(situation, "potential")), key, "potential") if built else triggers.TRUE,
        "abortWhen": (tables_shortages.predicate_of(m26.unwrap(abort), key, "abort_trigger") if (abort and built and key not in NATIVE_TOTALS and not lost) else triggers.FALSE),
        "lostTarget": lost,
        "monthly": monthly_row(situation, key, built),
        "effects": m26.row_effects(situation, key) if key in m26.KEYS else [],
        "stages": stages,
        "approaches": approach_rows(situation, key, names, built),
        "monthlyEvents": monthly_events(situation),
        "monthlyNull": monthly_null(situation),
        "onStart": ops_of(first_block(situation, "on_start"), built, scripted, key, "on_start"),
        "onComplete": ops_of(first_block(situation, "on_progress_complete"), built, scripted, key, "on_progress_complete"),
        "onFail": ops_of(first_block(situation, "on_fail"), built, scripted, key, "on_fail"),
        "onAbort": ops_of(first_block(situation, "on_abort"), built, scripted, key, "on_abort"),
    }


def extract_situations() -> dict[str, Any]:
    entries = source.named(source.parse_many(SITUATION_DIR, "[0-9][0-9]_*.txt"))
    where = locations()
    scripted = scripted_effect_names()
    rows = []
    for key, location in where.items():
        if key not in entries or location[0] == README_FILE:
            continue
        row = situation_row(key, entries[key], location, scripted)
        rows.append(row)
        report.SITUATIONS.append((row["key"], row["file"], row["line"], row["status"], EXCLUDED_FILES.get(row["file"], "") or m26.M26_NOTES.get(row["key"], "")))
    events = extract_events(rows, scripted)
    return {"situations": output.sorted_rows(rows), "events": events, "starts": output.sorted_rows(m26.start_rows()), "modifiers": static_modifiers(rows, events)}


def event_ops(block: Any, event: str, ending: str, scripted: set[str]) -> list[dict[str, Any]]:
    return ops_of(block, True, scripted, event, ending)


def event_row(event: str, block: Any, scripted: set[str]) -> dict[str, Any]:
    gate = first_block(block, "trigger")
    options = m26.option_rows(block, event)
    return {
        "id": event,
        "when": m26.predicate(gate, event, "event trigger", triggers.FALSE) if gate else triggers.TRUE,
        "immediate": event_ops(first_block(block, "immediate"), event, "immediate", scripted),
        "options": [{"when": option["when"], "aiWeight": option["aiWeight"], "ops": event_ops(option["option"], event, f"option {index}", scripted)} for index, option in enumerate(options)],
        "after": event_ops(first_block(block, "after"), event, "after", scripted),
    }


def spawned(row: dict[str, Any]) -> list[str]:
    ops = row["immediate"] + row["after"] + [op for option in row["options"] for op in option["ops"]]
    return [op["name"] for op in ops if op["op"] == "spawn-event"]


START_EVENTS = {"infernals.45", "infernals.1030", "infernals.2505", "infernals.2500", "infernals.1000", "infernals.1005", "infernals.1010", "infernals.1015", "infernals.1025"}  # M43: events the infernals module starts itself (origin starts, crisis level unlocks)


def extract_events(rows: list[dict[str, Any]], scripted: set[str]) -> list[dict[str, Any]]:
    names = {name for row in rows if row["key"] in m26.KEYS for name in [event["event"] for event in row["monthlyEvents"]] + [op["name"] for group in ("onStart", "onComplete", "onFail", "onAbort") for op in row[group] if op["op"] == "spawn-event"] + [op["name"] for stage in row["stages"] for op in stage["onFirstEnter"] if op["op"] == "spawn-event"]}
    locations = m26.event_locations()
    compiled: dict[str, dict[str, Any]] = {}
    names |= START_EVENTS  # M43
    frontier = sorted(names)
    with m26.leaves():
        for _ in range(m26.EVENT_DEPTH):
            wanted = [name for name in frontier if name in locations and name not in compiled]
            blocks_found = m26.event_blocks({locations[name] for name in wanted})
            frontier = []
            for name in wanted:
                if name in blocks_found:
                    compiled[name] = event_row(name, blocks_found[name], scripted)
                    frontier += spawned(compiled[name])
    report.BUILT_SITUATION_KEYS.update(compiled)
    report.BUILT_SITUATION_KEYS.update(m26.KEYS)
    return [compiled[name] for name in sorted(compiled)]


def named_modifiers(rows: list[dict[str, Any]], events: list[dict[str, Any]]) -> set[str]:
    names: set[str] = set()
    for row in rows:
        if row["key"] not in m26.KEYS:
            continue
        for ending in ("onStart", "onComplete", "onFail", "onAbort"):
            names.update(op["name"] for op in row[ending] if op["op"] == "add-modifier")
        for stage in row["stages"]:
            names.update(op["name"] for op in stage["onFirstEnter"] if op["op"] == "add-modifier")
    for event in events:
        for op in event["immediate"] + event["after"] + [op for option in event["options"] for op in option["ops"]]:
            if op["op"] == "add-modifier":
                names.add(op["name"])
    return names


def static_modifiers(rows: list[dict[str, Any]], events: list[dict[str, Any]]) -> list[dict[str, Any]]:
    static = source.named(source.parse_many("common/static_modifiers"))
    found = []
    for name in sorted(named_modifiers(rows, events)):
        if name in static:
            found.append({"id": name, "modifiers": tables_shortages.mapped(tables_shortages.scalar_pairs(static[name]), f"static:{name}")})
    return found
