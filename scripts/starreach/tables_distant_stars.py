from __future__ import annotations

import re
from contextlib import contextmanager
from typing import Any, Iterator

import output
import renames
import report
import source
import tables_deposits
import tables_enclaves
import tables_situations as situations
import tables_situations_m26 as m26
import triggers
import weights

TABLE = "distant-stars"
DS_EVENTS = "events/distant_stars_events_3.txt"
PROJECT_FILE = "common/special_projects/00_projects_distant_stars.txt"
CATEGORY_FILE = "common/anomalies/95_anomaly_categories_distant_stars.txt"
CHAIN_FILE = "common/event_chains/00_event_chains_distant_stars.txt"
TECH_FILE = "common/technology/00_distant_stars_tech.txt"
BYPASS_FILE = "common/bypass/00_bypasses.txt"
OPENING_EVENT = "distar.10950"
SPAWN_EVENT = "distar.11000"
RANDOMIZE_EVENT = "distar.8000"
OVER_TIME_EVENT = "distar.10960"
CLUE_EVENT = "distar.9000"
EVENT_DEPTH = 5
OUTCOME_IDS = {"gray_goo_crisis_set": "gray-tempest", "dragon_season": "dragons", "gray_goo_empire_set": "gray-goo-empire"}
POP_CLUE = re.compile(r"pop_lcluster_event|generate_lcluster_clue|start_lcluster_chain")
CLUE_VALUE = re.compile(r"value (>|=) (\d)\s*\}\s*\}\s*custom_tooltip = liquidated_\d\s*add_resource = \{\s*engineering_research = (\d+)\s*energy = (\d+)")
SCRIPTED_YES = {"generate_lcluster_clue": "lcluster-clue", "pop_lcluster_event": "lcluster-pop", "start_lcluster_chain": "lcluster-start"}
LEADER_XP = "leader-xp"
NO_DEPARTMENT = "engineering"  # molluscoid_miners_project_1 (00_projects_distant_stars.txt 769) names no tech_department; the miners project is engineering work
STATIC_KEY = "modifier"


def project_id(key: str) -> str:
    name = key.lower().removesuffix("_project")
    return name.replace("_project_", "-").replace("_", "-")


def op(kind: str, name: str, guard: dict[str, Any], amount: float = 0) -> dict[str, Any]:
    return situations.op_row(kind, name, guard, amount)


def enable_project(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]]:
    name = source.named(value).get("name") if isinstance(value, list) else None
    return [op("scripted", f"project:{project_id(str(name).strip(chr(34)))}", guard)] if name else []


def scripted_yes(key: str) -> Any:
    return lambda value, guard: [op("scripted", SCRIPTED_YES[key], guard)] if value == "yes" else []


def deposit(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]]:
    return [op("scripted", f"deposit:{tables_deposits.deposit_id(value)}", guard)] if isinstance(value, str) and value.startswith("d_") else []


def experience(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]]:
    return [op("scripted", LEADER_XP, guard, situations.number_of(value))] if isinstance(value, str) else []


def technology(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]]:
    name = source.named(value).get("tech") if isinstance(value, list) else value
    return [op("scripted", f"tech:{renames.generic(str(name).removeprefix('tech_'))}", guard)] if isinstance(name, str) else []


EXTRA = {
    "enable_special_project": enable_project,
    **{key: scripted_yes(key) for key in SCRIPTED_YES},
    "add_deposit": deposit,
    "set_deposit": deposit,
    "add_experience": experience,
    "add_research_option": technology,
    "give_technology": technology,
}


@contextmanager
def extra_ops() -> Iterator[None]:
    situations.EXTRA_WALK.update(EXTRA)
    try:
        yield
    finally:
        for key in EXTRA:
            situations.EXTRA_WALK.pop(key, None)


def option_rows(block: Any, event: str) -> list[dict[str, Any]]:
    rows = []
    for option in [value for name, value in block if name == "option" and isinstance(value, list)]:
        gate = next((value for name, value in option if name == "trigger" and isinstance(value, list)), None)
        chance = next((value for name, value in option if name == "ai_chance" and isinstance(value, list)), None)
        when = m26.predicate(gate, event, "option trigger", triggers.TRUE) if gate is not None else triggers.TRUE
        rows.append({"option": option, "when": when, "aiWeight": source.scalar(source.named(chance).get("factor"), 1) if chance is not None else 1})
    return rows


def event_row(event: str, block: Any, scripted: set[str]) -> dict[str, Any]:
    gate = situations.first_block(block, "trigger")
    return {
        "id": event,
        "when": m26.predicate(gate, event, "event trigger", triggers.TRUE) if gate else triggers.TRUE,
        "immediate": situations.event_ops(situations.first_block(block, "immediate"), event, "immediate", scripted),
        "options": [{"when": option["when"], "aiWeight": option["aiWeight"], "ops": situations.event_ops(option["option"], event, f"option {index}", scripted)} for index, option in enumerate(option_rows(block, event))],
        "after": situations.event_ops(situations.first_block(block, "after"), event, "after", scripted),
    }


def compile_events(roots: set[str], scripted: set[str]) -> list[dict[str, Any]]:
    locations = m26.event_locations()
    compiled: dict[str, dict[str, Any]] = {}
    frontier = sorted(roots)
    with m26.leaves(), extra_ops():
        for _ in range(EVENT_DEPTH):
            wanted = [name for name in frontier if name in locations and name not in compiled]
            found = m26.event_blocks({locations[name] for name in wanted})
            frontier = []
            for name in wanted:
                if name in found:
                    compiled[name] = event_row(name, found[name], scripted)
                    frontier += situations.spawned(compiled[name])
    return [compiled[name] for name in sorted(compiled)]


def inline_event(key: str, block: Any, scripted: set[str]) -> dict[str, Any]:
    with m26.leaves(), extra_ops():
        ops = situations.event_ops(block, key, "on_success", scripted)
    return {"id": key, "when": triggers.TRUE, "immediate": [], "options": [{"when": triggers.TRUE, "aiWeight": 1, "ops": ops}], "after": []}


OWNED_SUCCESS = ("SHATTERED_EGG",)  # M36: only the project that sets harvested_voidspawn_dna; 24 other projects also hand their event to `owner = {}` and carry no success event (reported)


def event_ids(items: Any) -> list[str]:
    return [str(source.named(value).get("id")) for name, value in items if name.endswith("_event") and isinstance(value, list)]


def success_events(block: Any, owned: bool = False) -> tuple[list[str], Any]:
    found = next((value for name, value in block if name == "on_success"), None)
    if isinstance(found, str):
        return [found], None
    if isinstance(found, list):
        ids = event_ids(found)
        for name, value in found:
            if owned and name == "owner" and isinstance(value, list):  # M36: SHATTERED_EGG hands distar.5012 to its owner (00_projects_distant_stars.txt:1492)
                ids += event_ids(value)
        return ids, found if not ids else None
    return [], None


def anomaly_levels_in(file: str) -> dict[str, tuple[int, Any]]:
    return {key: (source.scalar(source.named(block)["level"]), block) for key, block in source.parse(file) if isinstance(block, list) and "level" in source.named(block)}


def category_rows(scripted: set[str], file: str = CATEGORY_FILE) -> tuple[list[dict[str, Any]], list[dict[str, Any]], set[str]]:  # M45: Extreme Frontiers reads its own category file
    rows = []
    inline = []
    roots: set[str] = set()
    with m26.leaves():
        for key, (level, block) in anomaly_levels_in(file).items():
            ids, body = success_events(block)
            event = ids[0] if ids else ""
            if body is not None:
                event = f"category:{key}"
                inline.append(inline_event(event, body, scripted))
            roots.update(ids)
            spawn = situations.first_block(block, "spawn_chance")
            weight = weights.compile_weight(spawn, TABLE, 0, key) if spawn else {"base": 0, "modifiers": []}
            rows.append({"id": key, "level": level, "weight": weight, "event": event})
    return rows, inline, roots


def project_rows(scripted: set[str], file: str = PROJECT_FILE) -> tuple[list[dict[str, Any]], set[str]]:  # M45
    rows = []
    roots: set[str] = set()
    for key, block in source.parse(file):
        if key != "special_project" or not isinstance(block, list):
            continue
        fields = source.named(block)
        raw_key = str(fields["key"]).strip('"')
        ids, _ = success_events(block, owned=raw_key in OWNED_SUCCESS)
        roots.update(ids)
        department = tables_enclaves.DEPARTMENTS.get(str(fields.get("tech_department")), NO_DEPARTMENT)
        needs = {item[0] for item in source.pairs(fields.get("requirements", []))}
        rows.append(
            {
                "id": project_id(raw_key),
                "key": raw_key,
                "department": department,
                "days": source.scalar(fields.get("days_to_research"), 0) if tables_enclaves.project_cost(fields) <= 0 else 0,
                "cost": tables_enclaves.project_cost(fields),
                "timeLimit": source.scalar(fields.get("timelimit"), 0),
                "constructor": "triggered_requirement" in fields and "shipclass_constructor" in str(fields["triggered_requirement"]),
                "scientist": "leader" in needs,
                "shipRole": tables_enclaves.ship_role(fields),
                "success": ids,
            }
        )
    return rows, roots


def tech_cost(name: str) -> dict[str, Any]:
    block = next(value for key, value in source.parse(TECH_FILE) if key == name)
    fields = source.named(block)
    return {"area": fields["area"], "cost": source.scalar(fields["cost"]), "costPerLevel": source.scalar(fields.get("cost_per_level"), 0)}


def story_tech_rows() -> list[dict[str, Any]]:
    gate = tech_cost("tech_lgate_activation")
    clue = tech_cost("tech_repeatable_lcluster_clue")
    return [
        {"id": "lgate-activation", "department": gate["area"], "days": 0, "cost": gate["cost"], "costPerLevel": 0},
        {"id": "lcluster-clue", "department": clue["area"], "days": 0, "cost": clue["cost"], "costPerLevel": clue["costPerLevel"]},
    ]


def event_blocks_text(file: str) -> list[str]:
    text = (source.INSTALL / file).read_text(encoding="utf-8-sig", errors="ignore")
    return [block for block in tables_enclaves.EVENT_START.split(re.sub(r"#.*", "", text)) if tables_enclaves.EVENT_ID.search(block)]


def clue_share() -> dict[str, Any]:
    total = 0
    clueing = 0
    for file in tables_enclaves.ANOMALY_EVENT_FILES:
        blocks = event_blocks_text(file)
        total += len(blocks)
        clueing += sum(1 for block in blocks if POP_CLUE.search(block))
    pop = re.search(r"pop_lcluster_event = \{.*?random_list = \{\s*(\d+) = \{\}\s*(\d+) = \{ country_event", (source.INSTALL / "common/scripted_effects/00_scripted_effects.txt").read_text(encoding="utf-8-sig"), re.S)
    miss, hit = int(pop.group(1)), int(pop.group(2))
    return {"events": total, "clueEvents": clueing, "popChance": hit / (hit + miss)}


def liquidation() -> list[dict[str, Any]]:
    text = (source.INSTALL / "common/scripted_effects/00_scripted_effects.txt").read_text(encoding="utf-8-sig")
    block = text[text.index("liquidate_clues = {"):]
    block = block[: block.index("# saves the owned")] if "# saves the owned" in block else block
    found = {int(count) + (operator == ">"): (int(engineering), int(energy)) for operator, count, engineering, energy in CLUE_VALUE.findall(re.sub(r"#.*", "", block))}
    return [{"clues": count, "engineering": found[count][0], "energy": found[count][1]} for count in sorted(found)]


def find_event(file: str, event: str) -> Any:
    return next(block for key, block in source.parse(file) if (key == "event" or key.endswith("_event")) and isinstance(block, list) and source.named(block).get("id") == event)


def spawn_entry(block: Any, parent: str) -> dict[str, Any]:
    fields = source.named(block)
    saved = [value for key, entries in block if key == "effect" for name, value in entries if name == "save_global_event_target_as"]
    return {
        "template": slug_of(str(fields["initializer"])),
        "parent": parent,
        "minDistance": source.scalar(fields["min_distance"]),
        "maxDistance": source.scalar(fields["max_distance"]),
        "minAngle": source.scalar(fields["min_orientation_angle"]),
        "maxAngle": source.scalar(fields["max_orientation_angle"]),
        "target": saved[0],
    }


def slug_of(initializer: str) -> str:
    import tables_special

    return tables_special.slug(initializer)


def spawn_rows() -> tuple[list[dict[str, Any]], list[list[str]]]:
    event = find_event(DS_EVENTS, SPAWN_EVENT)
    immediate = source.named(event)["immediate"]
    scope = source.named(immediate)["no_scope"]
    spawns: list[dict[str, Any]] = []
    links: list[list[str]] = []

    def walk(entries: Any, parent: str) -> None:
        for key, value in entries:
            if key == "spawn_system":
                spawns.append(spawn_entry(value, parent))
            elif isinstance(key, str) and key.startswith("event_target:") and isinstance(value, list):
                walk(value, key.removeprefix("event_target:"))
            elif key == "add_hyperlane":
                fields = source.named(value)
                links.append([str(fields["from"]).removeprefix("event_target:"), str(fields["to"]).removeprefix("event_target:")])

    walk(scope, "")
    for key, value in immediate:
        if isinstance(key, str) and key.startswith("event_target:") and isinstance(value, list):
            walk(value, key.removeprefix("event_target:"))
    return spawns, links


def outcome_rows() -> list[dict[str, Any]]:
    event = find_event(DS_EVENTS, RANDOMIZE_EVENT)
    chosen = source.named(source.named(source.named(event)["immediate"])["if"])["random_list"]
    rows = []
    for chance, branch in chosen:
        if not isinstance(branch, list):
            continue
        flags = [str(value) for key, value in branch if key == "set_global_flag" and str(value) in OUTCOME_IDS]
        blocked = "blocks_disruptive_gameplay" in str(branch)
        rows.append({"id": OUTCOME_IDS[flags[0]] if flags else "empty", "weight": source.scalar(chance), "blocksDisruptive": blocked})
    return rows


def delay_constants() -> dict[str, float]:
    text = (source.INSTALL / DS_EVENTS).read_text(encoding="utf-8-sig")
    match = re.search(r"id = " + re.escape(OVER_TIME_EVENT) + r" days = (\d+) random = (\d+)", text)
    return {"gateDelayDays": int(match.group(1)), "gateDelayRandomDays": int(match.group(2))}


def chain_counter() -> int:
    block = next(value for key, value in source.parse(CHAIN_FILE) if key == "l_cluster_chain")
    return int(source.scalar(source.named(source.named(source.named(block)["counter"])["clues"])["max"]))


def project_timing() -> dict[str, Any]:
    block = next(value for key, value in source.parse(PROJECT_FILE) if key == "special_project" and source.named(value).get("key") == "LCLUSTER_PROJECT")
    fields = source.named(block)
    wait = source.named(fields["AI_wait_days"])
    return {"openingDays": source.scalar(fields["days_to_research"]), "aiWaitYearDays": source.scalar(wait["mult"])}


def artifact_cost() -> dict[str, float]:
    block = next(value for key, value in source.parse("common/artifact_actions/artifact_actions.txt") if key == "artifact_lgate_clue")
    cost = source.named(source.named(source.named(block)["resources"])["cost"])
    cooldown = re.search(r"artifact_lgate_insight_cooldown\"\s*days = (\d+)", str(source.named(block)))
    return {"artifactCost": source.scalar(cost["minor_artifacts"]), "artifactCooldownDays": int(cooldown.group(1)) if cooldown else 3600}


def extract_distant_stars() -> dict[str, Any]:
    scripted = situations.scripted_effect_names()
    projects, project_roots = project_rows(scripted)
    categories, inline, category_roots = category_rows(scripted)
    spawns, links = spawn_rows()
    events = compile_events(project_roots | category_roots, scripted) + inline
    clues = clue_share()
    constants = {
        "counterMax": chain_counter(),
        **clues,
        **project_timing(),
        **delay_constants(),
        **artifact_cost(),
        "nexusDistance": spawns[0]["minDistance"],
        "bypass": "lgate",
    }
    return {
        "constants": [constants],
        "liquidation": liquidation(),
        "outcomes": outcome_rows(),
        "cluster": spawns,
        "links": [{"a": a, "b": b} for a, b in links],
        "categories": output.sorted_rows(categories),
        "projects": output.sorted_rows(projects),
        "research": story_tech_rows(),
        "events": events,
        "modifiers": situations.static_modifiers([], events),
    }


def project_chain_rows() -> list[dict[str, Any]]:
    rows, _ = project_rows(situations.scripted_effect_names())
    return [{"id": row["id"], "department": row["department"], "days": row["days"], "cost": row["cost"], "costPerLevel": row.get("costPerLevel", 0), "story": True, "shipRole": row.get("shipRole", "")} for row in rows + story_tech_rows()]
