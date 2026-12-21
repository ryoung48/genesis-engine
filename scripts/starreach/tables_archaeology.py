from __future__ import annotations

from functools import lru_cache
from typing import Any

import inline
import renames
import report
import source
import story_effects
import tables_enclaves
import tables_special
import weights

TABLE = "archaeology"
SITE_DIR = "common/archaeological_site_types"
INITIALIZER_DIR = "common/solar_system_initializers"
EXCLUDED_FILES = {
    "09_astral_planes_arc_sites.txt": "Astral Planes is out of scope (user decision, 2026-12-16)",
    "10_cosmic_storms_arc_sites.txt": "Cosmic Storms is out of scope (user decision, 2026-12-16)",
    "15_forceofwill_arc_sites.txt": "Willpower is out of scope (user decision, 2026-12-16)",
}
RELIC_PROJECT_FILE = "common/special_projects/00_projects_ancient_relics.txt"  # M29b
STORY_PROJECT_FILES = (RELIC_PROJECT_FILE, "common/special_projects/05_projects_extreme_frontiers.txt", "common/special_projects/04_projects_unplugged.txt", "common/special_projects/00_projects_infernals.txt")  # M45: Extreme Frontiers and Unplugged story projects
EVENT_PLACED = [("mechanocalibrator", "planetary-mechanocalibrator", "pc_relic")]  # M29b: ancrel.2050 (ancient_relics_arcsite_events_1.txt:2949-2967) creates the site on the surveyed mechanocalibrator_planet (ancient_relics_initializers.txt:~880)
FINAL_STAGE = {"planetary-mechanocalibrator": 5}  # M29b: stage 6 is ancrel.2056 (02_ancient_relics_arc_sites.txt:1606)
SITE_FOLLOWUPS = {"planetary-mechanocalibrator": [{"op": "project", "project": "ferrophage-cure"}]}  # M29b: stage 6 opens the dialogue ancrel.2057 ... 2061, 2062 and the agreed-to-help event ancrel.2063 (ancient_relics_arcsite_events_1.txt:3376-3397) that enables FERROPHAGE_CURE; the dialogue chain is deeper than the story compiler follows, so the project start is attached to the stage directly
RANDOM_SITE = "random"
DEFAULT_MAX_INSTANCES = 999


def interval(raw: Any) -> tuple[float, float]:
    if isinstance(raw, list):
        fields = source.named(raw)
        return source.scalar(fields["min"]), source.scalar(fields["max"])
    value = source.scalar(raw)
    return value, value


def stage_row(site: str, stage: Any, index: int) -> dict[str, Any]:
    fields = source.named(stage)
    low, high = interval([value for key, value in stage if key == "difficulty"][0])
    event = str(fields.get("event", "")).strip('"')
    row = f"{site}:{index + 1}"
    compiled = story_effects.compile_event(event, TABLE, row) if event else {"event": "", "immediate": [], "options": []}
    final = index == FINAL_STAGE.get(site, -1)
    return {"difficultyMin": low, "difficultyMax": high, "immediate": compiled["immediate"] + (SITE_FOLLOWUPS[site] if final else []), "options": compiled["options"]}


def spawn_weight(raw: Any, row: str) -> dict[str, Any]:
    if raw is None or isinstance(raw, str):
        return {"base": source.scalar(raw, 0), "modifiers": []}
    if all(isinstance(item, str) for item in raw):
        return {"base": 0, "modifiers": []}
    return weights.compile_weight(raw, TABLE, 0, guarded_row=row)


def site_row(key: str, block: Any, file: str) -> dict[str, Any] | None:
    fields = source.named(block)
    stages = [value for item_key, value in block if item_key == "stage"]
    row = renames.generic(key)
    if not stages or any(not [value for stage_key, value in stage if stage_key == "difficulty"] for stage in stages):
        report.exclude_row(TABLE, row, "no stage with a difficulty")
        return None
    weight = spawn_weight(fields.get("weight"), row)
    random_spawn = weight["base"] > 0 or bool(weight["modifiers"])
    return {
        "id": row,
        "file": file,
        "spawn": "survey" if random_spawn else "scripted",
        "weight": weight,
        "maxInstances": source.scalar(fields.get("max_instances"), DEFAULT_MAX_INSTANCES),
        "stages": [stage_row(row, stage, index) for index, stage in enumerate(stages)],
    }


@lru_cache(maxsize=1)
def site_rows() -> list[dict[str, Any]]:
    rows = []
    directory = source.INSTALL / SITE_DIR
    for path in sorted(directory.glob("*.txt")):
        if path.name in EXCLUDED_FILES:
            for key, block in source.parse(str(path.relative_to(source.INSTALL))):
                if isinstance(block, list) and key != RANDOM_SITE:
                    report.exclude_row(TABLE, renames.generic(key), EXCLUDED_FILES[path.name])
            continue
        for key, block in source.parse(str(path.relative_to(source.INSTALL))):
            if not isinstance(block, list) or key == RANDOM_SITE or not isinstance(key, str):
                continue
            row = site_row(key, block, path.name)
            if row is not None:
                rows.append(row)
    return rows


def planet_sites(block: Any, found: list[tuple[str, str]]) -> None:
    for key, raw in source.pairs(block):
        if key in ("planet", "moon", "asteroid_belt") and isinstance(raw, list):
            named = source.named(raw)
            effect = source.named(named.get("init_effect", []))
            site = effect.get("create_archaeological_site")
            if isinstance(site, str) and site != RANDOM_SITE:
                found.append((site, str(named.get("class", ""))))
            planet_sites(raw, found)


def placement_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse_many(INITIALIZER_DIR):
        if not isinstance(block, list) or not isinstance(key, str):
            continue
        found: list[tuple[str, str]] = []
        planet_sites(block, found)
        for site, planet_class in found:
            rows.append({"id": f"{tables_special.slug(key)}:{renames.generic(site)}", "site": renames.generic(site), "template": tables_special.slug(key), "planetClass": renames.planet_class(planet_class) or ""})
    for template, site, planet_class in EVENT_PLACED:
        rows.append({"id": f"{template}:{site}", "site": site, "template": template, "planetClass": renames.planet_class(planet_class) or ""})
    return sorted(rows, key=lambda row: row["id"])


def site_relics(sites: list[dict[str, Any]]) -> dict[str, str]:
    granted: dict[str, str] = {}
    for site in sites:
        for stage in site["stages"]:
            ops = stage["immediate"] + [op for option in stage["options"] for op in option["ops"]]
            for op in story_effects.walk_ops(ops):
                if op["op"] == "relic":
                    granted.setdefault(op["relic"], site["id"])
    for project in relic_project_rows():  # M29b: relics granted by Ancient Relics project success events
        for stage in project["steps"]:
            for op in story_effects.walk_ops(stage["immediate"] + [op for option in stage["options"] for op in option["ops"]]):
                if op["op"] == "relic":
                    granted.setdefault(op["relic"], project["id"])
    return granted


def event_ids(block: Any, conditional: bool) -> list[str]:
    found: list[str] = []
    for key, raw in source.pairs(block):
        if not isinstance(raw, list):
            continue
        if key.endswith("_event") and "id" in source.named(raw):
            found.append(str(source.named(raw)["id"]))
        else:
            found += event_ids(raw, conditional or key == "if")
    return found


def success_events(block: Any) -> list[str]:  # M29b: events guarded by sibling `if` limits are alternatives (flag-dependent); only the first is kept
    for key, raw in source.pairs(block):
        if key == "on_success" and isinstance(raw, list):
            plain = [str(source.named(item)["id"]) for name, item in source.pairs(raw) if name.endswith("_event") and isinstance(item, list)]
            owned = [event for name, item in source.pairs(raw) if name == "owner" and isinstance(item, list) for event in event_ids(item, False)]
            guarded = [event for name, item in source.pairs(raw) if name == "if" and isinstance(item, list) for event in event_ids(item, True)]
            return list(dict.fromkeys(plain + owned + guarded[:1]))
    return []


INFERNAL_PROJECT_FILE = "common/special_projects/00_projects_infernals.txt"


def plain_success(block: Any, name: str) -> list[dict[str, Any]]:
    for key, raw in source.pairs(block):
        if key == "on_success" and isinstance(raw, list):
            kept = [(item, value) for item, value in source.pairs(raw) if item in ("set_country_flag", "give_specimen")]
            return story_effects.compile_effects(kept, "country", {"table": TABLE, "row": name, "depth": 1, "seen": frozenset()}) if kept else []
    return []


def expanded_project(block: Any) -> Any:  # M45: the dendritian chronicles projects keep their cost, department and success event in an inline script
    items = []
    for key, value in block:
        call = inline.inline_call(value) if key == "inline_script" else None
        if call:
            items.extend(inline.expand(call[0], call[1]))
        else:
            items.append((key, value))
    return items


def relic_project_rows() -> list[dict[str, Any]]:  # M29b
    rows = []
    for file in STORY_PROJECT_FILES:
        for key, block in source.parse(file):
            if key != "special_project" or not isinstance(block, list):
                continue
            block = expanded_project(block)
            fields = source.named(block)
            name = story_effects.project_id(str(fields["key"]).strip(chr(34)))
            department = tables_enclaves.DEPARTMENTS.get(str(fields.get("tech_department")), "engineering")  # REPURPOSE_THE_EVERMORE (00_projects_ancient_relics.txt:506) names no department; it is the engineering follow-up of REPLICATE_THE_EVERMORE
            stages = [story_effects.compile_event(event, TABLE, name) for event in success_events(block)]
            if file == INFERNAL_PROJECT_FILE:  # M43c: the plain on_success effects of the infernal projects (set_country_flag, give_specimen) run before their events (00_projects_infernals.txt:10-16, 28-31, 44+)
                plain = plain_success(block, name)
                if plain:
                    stages.insert(0, {"immediate": plain, "options": []})
            cost = tables_enclaves.project_cost(fields)
            rows.append(
                {
                    "shipRole": tables_enclaves.ship_role(fields),
                    "id": name,
                    "department": department,
                    "days": source.scalar(fields.get("days_to_research"), 0) if cost <= 0 else 0,
                    "cost": cost,
                    "costPerLevel": 0,
                    "story": True,
                    "steps": [{"immediate": stage["immediate"], "options": stage["options"]} for stage in stages],
                }
            )
    return rows


PRECURSOR_EVENTS = {"zroni": ("ancrel.1", 35), "baol": ("ancrel.2000", 15)}  # M29b: 00_on_actions.txt:1226-1227 random_events weights
INTRO_FLAGS = ["vultaum_intro", "yuht_intro", "first_league_intro", "irassian_intro", "cybrex_intro", "zroni_intro", "baol_intro"]  # 00_on_actions.txt:1218-1228 intro events set these


def precursor_rows() -> list[dict[str, Any]]:  # M29b
    rows = []
    for name, (event, weight) in PRECURSOR_EVENTS.items():
        stage = story_effects.compile_event(event, TABLE, f"precursor-{name}")
        rows.append({"id": name, "event": event, "weight": weight, "ops": stage["immediate"] + (stage["options"][0]["ops"] if stage["options"] else [])})
    return rows


ORIGIN_SITES = {"shoulders-of-giants": ("origin.1199", None), "payback": ("origin.4000", "here")}  # M29b: origin start events origin.1199 (origin_events_2.txt:1955) and origin.4000 (origin_events_4.txt:15); payback digs on the capital itself (capital_scope create_archaeological_site, :38)


def origin_site_rows() -> list[dict[str, Any]]:  # M29b
    rows = []
    for origin, (event, place) in ORIGIN_SITES.items():
        ops = story_effects.compile_event(event, TABLE, f"origin-{origin}")["immediate"]
        if place is not None:
            ops = retarget(ops, place)
        rows.append({"origin": origin, "event": event, "ops": ops})
    return rows


def retarget(ops: list[dict[str, Any]], place: str) -> list[dict[str, Any]]:
    return [{**op, "place": place} if op["op"] == "site" else op for op in ops]


def extract_archaeology() -> dict[str, Any]:
    sites = site_rows()
    constants = {"sites": len(sites), "surveySites": sum(1 for site in sites if site["spawn"] == "survey")}
    return {"sites": sites, "placements": placement_rows(), "projects": relic_project_rows(), "precursors": precursor_rows(), "introFlags": INTRO_FLAGS, "originSites": origin_site_rows(), "constants": [constants]}
