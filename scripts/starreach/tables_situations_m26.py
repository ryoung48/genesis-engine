from __future__ import annotations

import re
from contextlib import contextmanager
from typing import Any, Iterator

import renames
import report
import source
import triggers
import weights
from source import cw

M26_STATUS = {
    "situation_living_snow": "built",
    "situation_mysterious_labyrinth": "built",
    "leviathan_celebration_opportunity": "M24",
    "situation_gravity_well": "built",
    "situation_geomagnetic_storm": "built",
    "situation_tainted_voidspawn": "M24",
    "situation_stellarite_infested_star": "M24",
    "situation_kaleidoscope": "M51",
    "situation_negative_mass": "M24",
    "divination_visitors": "built",  # M46
    "divination_locus": "built",  # M46
    "shroudwalker_spy_network": "unscheduled",  # M46
    "relentless_industrialists_situation": "built",
    "situation_toxic_knights": "built",
    "situation_terravore_consume_planet": "built",
    "mercenary_dividends": "built",
    "mindwardens_dividends": "unscheduled",  # M46
    "fallen_empires_situation": "built",
    "situation_cybernetic_creed_cyberization": "built",  # M40
    "situation_synthetic_fertility_digitization": "built",  # M40
    "situation_synthetic_fertility_synthesization": "built",  # M40
    "situation_cyberization": "built",  # M40
    "situation_cyberization_hive": "built",  # M40
    "situation_digitization": "built",  # M40
    "situation_transformation": "built",  # M40
    "situation_nanotech_consume_planet": "built",  # M40
    "situation_paragon_skrand_sickness": "built",  # M42
    "situation_paragon_skrand_cure": "built",  # M42
    "situation_paragon_skrand_integration": "built",  # M42
    "situation_paragon_skrand_upgrade": "built",  # M42
    "situation_paragon_skrand_crisis": "built",  # M42
    "situation_paragon_skrand_study": "built",  # M42
    "situation_paragon_skrand_rebuild": "built",  # M42
    "situation_paragon_skrand_species": "built",  # M42
    "situation_paragon_skrand_story": "built",  # M42
    "paragon_origin_promise": "built",  # M42b
    "paragon_origin_forgotten": "built",  # M42b
    "paragon_origin_reformists_struggle": "built",  # M42b
    "voidworm_country_situation": "built",  # M39b
    "situation_voidworm_plague": "built",  # M39b
    "situation_sabotage": "built",  # M39b
    "situation_frenzied_voidworms": "built",  # M39b
    "situation_synth_queen_doomclock": "built",  # M41
    "situation_paperclips": "built",  # M41
    "situation_breach_shroud": "built",  # M46
    "end_of_the_cycle": "built",  # M46e
    "situation_toxify_world": "built",  # M45
    "situation_unplugged_identity": "built",  # M45
    "situation_red_giant_expansion": "built",  # M43
    "situation_cosmic_dawn": "built",  # M43
    "situation_galactic_hyperthermia_timer": "built",  # M43
    "situation_galactic_hyperthermia": "built",  # M43
    "situation_synth_queen_player_facing": "excluded",  # M41 player only: started by crisis.8999 for human players (is_ai = no), never for an AI-only game
}
M26_NOTES = {
    "leviathan_celebration_opportunity": "starts when a leviathan dies (leviathans_events_2.txt and the arc-site, aquatics and distant stars kill events set celebration_<leviathan>); the guardian-slain call in actors/guardians and the per-leviathan flags are M24's",
    "situation_tainted_voidspawn": "started from the celebration's voidspawn variant (situation.1110), so it waits for the celebration start",
    "situation_stellarite_infested_star": "starts from the leviathan stellarite espionage operation (situation.1135), which M24 builds with the stellarite leviathan",
    "situation_kaleidoscope": "starts from the nemesis crisis path (has_nemesis, kaleidoscope_will_spawn, situation.2000), which M51 builds",
    "situation_negative_mass": "starts from the Rogue Moon colony chain (colony.3001, the DPORTAL project, colony.9800-9840), a colony-event chain no milestone lists; M24 owns the chain, recommend it there",
    "divination_visitors": "needs the shroudwalker enclave country (event_target:shroudwalker_enclave_country), M34 and M46",
    "divination_locus": "needs the shroudwalker enclave country, M34 and M46",
    "shroudwalker_spy_network": "starts from the shroudwalker insight offer (enclave.7050, a nemesis-crisis event chain) and finishes by on_shroudwalker_insight_situation_finish, whose reward events are not ported",
    "mindwardens_dividends": "needs the mindwarden enclave, founded only by the mindwardens origin (shroud.6825-6827), whose random_weight multiplies by 0 for AI empires (00_origins.txt:489-549, line 59-60); no AI empire can hold it",
}
KEYS = set(M26_STATUS)
BASE_OVERRIDES = {"situation_breach_shroud": 5}  # M46: `modifier = { desc = BASE set = 5 }`, 13_shroud_situations.txt:302-305
SCOPE = {
    "situation_living_snow": "colony",
    "situation_mysterious_labyrinth": "colony",
    "leviathan_celebration_opportunity": "colony",
    "situation_geomagnetic_storm": "colony",
    "situation_tainted_voidspawn": "colony",
    "situation_negative_mass": "colony",
    "relentless_industrialists_situation": "colony",
    "situation_terravore_consume_planet": "colony",
    "situation_toxify_world": "colony",  # M45
    "situation_nanotech_consume_planet": "colony",  # M40
}

APPROACH_PREFIX = re.compile(r"^(deficit_approach_|approach_revolt_|approach_)")
SCRIPT_CHECKS = {
    ("situation_breach_shroud", 8): ["breach-psi-corps-missing"],  # M46: 13_shroud_situations.txt:352-359
    ("situation_breach_shroud", 9): ["breach-awakening-missing"],  # M46: 13_shroud_situations.txt:360-369
    ("mercenary_dividends", 0): ["merc-fleet-hired"],
    ("mercenary_dividends", 1): ["merc-fleet-hired-non-patron"],
    ("mercenary_dividends", 13): ["merc-lord-of-war"],
}
LOST_TARGET = ("target.owner", "target.space_owner")
RESOURCE_BLOCKS = {"cost": "cost", "upkeep": "upkeep", "produces": "produces"}
NUMBER = re.compile(r"^-?\d+(\.\d+)?$")


def approach_id(name: str) -> str:
    return APPROACH_PREFIX.sub("", name).replace("_", "-")


def situation_type(raw: str) -> str:
    return raw.replace("_", "-")


def flag_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "situation-flag", "value": str(raw)}


def approach_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "situation-approach", "value": approach_id(str(raw))}


def stage_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "situation-stage", "value": str(raw)}


def progress_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return triggers.comparison("situation-progress", entry_op, raw)


def situation_type_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "has-situation", "value": situation_type(str(raw))}


def any_situation_leaf(block: Any) -> dict[str, Any]:
    return triggers.compile_block(block)


def active_tradition_leaf(raw: Any, entry_op: str) -> dict[str, Any]:  # M40: `tr_X_situation` is the situation-scoped flavour of `tr_X` (traditions/01_cybernetics.txt), both read as the adopted tradition
    return {"op": "has-tradition", "value": renames.generic(str(raw).removesuffix("_situation"))}


def country_flag_leaf(raw: Any, entry_op: str) -> dict[str, Any]:  # M40
    return {"op": "has-flag", "value": str(raw)} if str(raw) in triggers.MODELLED_FLAGS else triggers.FALSE


def owned_building_block(block: Any) -> dict[str, Any]:  # M40: any_owned_colony / any_owned_planet { has_active_building } read as the empire owning that building
    with triggers.leaf_mode({"has_active_building": lambda raw, entry_op: {"op": "owns-building", "value": renames.generic(raw)}}, {}):
        return triggers.compile_block(block)


SCALARS = {
    "has_situation_flag": flag_leaf,
    "current_situation_approach": approach_leaf,
    "current_stage": stage_leaf,
    "situation_progress": progress_leaf,
    "is_situation_type": situation_type_leaf,
    "has_country_flag": country_flag_leaf,  # M40
    "has_active_tradition": active_tradition_leaf,  # M40
    "has_carrier_flag": lambda raw, entry_op: triggers.FALSE,
    "is_ai": lambda raw, entry_op: triggers.TRUE,
    "is_homicidal": lambda raw, entry_op: triggers.literal(not triggers.truthy(raw)),
}
BLOCKS = {
    "any_situation": any_situation_leaf,
    "any_owned_colony": owned_building_block,  # M40
    "any_owned_planet": owned_building_block,  # M40
}


@contextmanager
def leaves() -> Iterator[None]:
    with triggers.leaf_mode(SCALARS, BLOCKS):
        yield


def unwrap(entries: Any) -> Any:
    if not isinstance(entries, list) or all(isinstance(item, str) for item in entries):
        return entries
    result = []
    for item in entries:
        key, child = item
        op = cw.op_of(item)
        if key == "custom_tooltip" and isinstance(child, list):
            result.extend(cw.Entry(name, unwrap(value), cw.op_of(entry)) for entry in child for name, value in [entry] if name != "fail_text")
        elif key in ("fail_text", "tooltip", "custom_tooltip"):
            continue
        else:
            result.append(cw.Entry(key, unwrap(child), op))
    return result


def predicate(block: Any, row: str, field: str, fallback: dict[str, Any]) -> dict[str, Any]:
    cleaned = triggers.without_absent_flags(unwrap(block))
    compiled, unknown = triggers.compile_condition(cleaned)
    if compiled is None:
        report.drop_row("situations", row, field, unknown or "?")
        return fallback
    return compiled


def weight_of(block: Any, row: str) -> dict[str, Any]:
    return weights.compile_weight(block, "situations")


def amount_of(raw: Any) -> tuple[float, str]:
    if isinstance(raw, str) and NUMBER.match(raw):
        return float(raw), ""
    if isinstance(raw, str):
        return 0, raw.split(":")[-1].split(".")[-1]
    return 0, ""


AI_ONLY_TERMS = {("situation_voidworm_plague", 3)}  # M39b: `owner = { is_ai = yes }` with no human empire holding the situation (11_grand_archive_situations.txt 170-181) is always true in an AI-only game


def monthly_terms(situation: Any, key: str, blocks: Any) -> list[dict[str, Any]]:
    terms = []
    for index, block in enumerate(blocks):
        fields = source.named(block)
        kind = next((name for name in ("add", "subtract", "mult", "factor") if name in fields), None)
        if kind is None:
            continue
        amount, value = amount_of(fields[kind])
        conditions = [item for item in block if item[0] not in ("add", "subtract", "mult", "factor", "desc")]
        when = triggers.TRUE if (key, index) in AI_ONLY_TERMS else predicate(conditions, f"{key}:monthly", "monthly term", triggers.FALSE) if conditions else triggers.TRUE
        checks = SCRIPT_CHECKS.get((key, index), [])
        terms.append({"desc": str(fields.get("desc", "")), "op": "mult" if kind == "factor" else kind, "amount": amount, "value": value, "checks": checks, "when": triggers.TRUE if checks else when})
    return terms


def resource_rows(block: Any, key: str, approach: str) -> list[dict[str, Any]]:
    rows = []
    for kind, body in [(name, value) for name, value in block if name in RESOURCE_BLOCKS and isinstance(value, list)]:
        gate = next((value for name, value in body if name == "trigger" and isinstance(value, list)), None)
        when = predicate(gate, f"{key}:{approach}", f"{kind} trigger", triggers.FALSE) if gate is not None else triggers.TRUE
        multiplier = str(next((value for name, value in body if name == "multiplier"), ""))
        for name, raw in body:
            resource = renames.resource(name) if isinstance(raw, str) else None
            if resource is not None:
                rows.append({"kind": RESOURCE_BLOCKS[kind], "resource": resource, "amount": source.scalar(raw, 0), "multiplier": multiplier.split(".")[-1], "when": when})
    return rows


def approach_extras(block: Any, key: str, approach: str) -> dict[str, Any]:
    resources = next((value for name, value in block if name == "resources" and isinstance(value, list)), [])
    allow = next((value for name, value in block if name == "allow" and isinstance(value, list)), None)
    return {
        "allow": predicate(allow, f"{key}:{approach}", "allow", triggers.TRUE) if allow is not None else triggers.TRUE,
        "resources": resource_rows(resources, key, approach),
        "aiWeight": weight_of(next((value for name, value in block if name == "ai_weight"), "0"), key),
    }


def lost_target(abort: Any) -> bool:
    return any(token in str(abort) for token in LOST_TARGET)


def row_effects(situation: Any, key: str) -> list[dict[str, Any]]:
    import tables_shortages

    return tables_shortages.container_rows([item for item in situation if item[0] in ("modifier", "triggered_modifier")], key, False)


SITUATION_RESOURCE = re.compile(r"^country_situations_(?P<resource>\w+)_(?P<kind>produces|upkeep)_add$")


def stage_resources(block: Any, key: str, stage: str) -> list[dict[str, Any]]:
    rows = []
    for name, value in block:
        if name not in ("modifier", "triggered_modifier") or not isinstance(value, list):
            continue
        gate = next((item for item_name, item in value if item_name == "potential" and isinstance(item, list)), None)
        when = predicate(gate, f"{key}:{stage}", "stage potential", triggers.FALSE) if gate is not None else triggers.TRUE
        for field, raw in value:
            match = SITUATION_RESOURCE.match(field) if isinstance(raw, str) else None
            resource = renames.resource(match.group("resource")) if match else None
            if match and resource:
                rows.append({"kind": match.group("kind"), "resource": resource, "amount": source.scalar(raw, 0), "multiplier": "", "when": when})
    return rows


EVENT_DIR = "events"
EVENT_ID = re.compile(r"^\s*id = ([A-Za-z_0-9]+\.\d+)\s*$", re.MULTILINE)
EVENT_DEPTH = 4


def event_locations() -> dict[str, str]:
    found: dict[str, str] = {}
    for path in sorted((source.INSTALL / EVENT_DIR).glob("*.txt")):
        for match in EVENT_ID.finditer(path.read_text(encoding="utf-8-sig", errors="replace")):
            found.setdefault(match.group(1), path.name)
    return found


def event_blocks(files: set[str]) -> dict[str, Any]:
    found: dict[str, Any] = {}
    for name in sorted(files):
        for key, block in source.parse(f"{EVENT_DIR}/{name}"):
            if isinstance(key, str) and key.endswith("_event") and isinstance(block, list):
                event_id = source.named(block).get("id")
                if isinstance(event_id, str):
                    found.setdefault(event_id, block)
    return found


def option_rows(block: Any, event: str) -> list[dict[str, Any]]:
    rows = []
    for option in [value for name, value in block if name == "option" and isinstance(value, list)]:
        gate = next((value for name, value in option if name == "trigger" and isinstance(value, list)), None)
        chance = next((value for name, value in option if name == "ai_chance" and isinstance(value, list)), None)
        rows.append({"option": option, "when": predicate(gate, event, "option trigger", triggers.FALSE) if gate is not None else triggers.TRUE, "aiWeight": source.scalar(source.named(chance).get("factor"), 1) if chance is not None else 1})
    return rows


ON_ACTIONS = "common/on_actions/00_on_actions.txt"
YEARS = re.compile(r"^on_colony_(\d+)_years_old$")
START_SPECS = [
    {"type": "situation_mysterious_labyrinth", "event": "situation.5", "actions": ["on_colony_4_years_old", "on_colony_5_years_old"], "source": "colony-age"},
    {"type": "situation_living_snow", "event": "situation.150", "actions": ["on_colony_4_years_old", "on_colony_5_years_old"], "source": "colony-age"},
    {"type": "situation_geomagnetic_storm", "event": "situation.200", "actions": ["on_colony_25_years_old"], "source": "colony-age"},
    {"type": "situation_gravity_well", "event": "situation.500", "actions": ["on_five_year_random_pulse_country"], "source": "country-five-year", "native": True},
]
NATIVE_STARTS = {
    "relentless_industrialists_situation": ("colony-yearly", "toxoids.1 counts pollution on colonies with a coordinated fulfillment center; toxoids.5 starts the situation at 30 (toxoids_events.txt:5-130)"),
    "situation_toxic_knights": ("origin", "toxoids.7000 at game start for origin_toxic_knights (toxoids_events.txt:565)"),
    "situation_terravore_consume_planet": ("decision", "decision_lithoid_swarm_consume_world (decisions/02_special_decisions.txt:1742)"),
    "mercenary_dividends": ("enclave-founded", "enclave_effects.txt:49 when a mercenary enclave is founded; enclave.275 restarts it after each payout"),
    "situation_toxify_world": ("decision", "decision_toxify_world (decisions/14_extreme_frontiers_decisions.txt:74): AI weight 5 once tech_georadiation_terraforming is known"),  # M45
    "situation_unplugged_identity": ("origin", "unplugged.199 at game start for origin_unplugged (events/unplugged_events.txt)"),  # M45
    "fallen_empires_situation": ("game-start", "game_start.txt:1743 for every fallen empire"),
}
EVENT_BLOCK_KEYS = ("trigger", "weight_multiplier")


def action_weights(action: str, event: str) -> tuple[float, float]:
    entries = source.named(source.parse(ON_ACTIONS))[action]
    pool = next((value for name, value in entries if name == "random_events" and isinstance(value, list)), [])
    total = sum(source.scalar(name, 0) for name, raw in pool if isinstance(raw, str) and isinstance(source.scalar(name, 0), (int, float)))
    weight = sum(source.scalar(name, 0) for name, raw in pool if raw == event)
    return weight, total


def start_when(event_block: Any, event: str) -> tuple[dict[str, Any], dict[str, Any]]:
    gate = next((value for name, value in event_block if name == "trigger" and isinstance(value, list)), [])
    multiplier = next((value for name, value in event_block if name == "weight_multiplier" and isinstance(value, list)), None)
    when = predicate(gate, event, "start trigger", triggers.FALSE)
    return when, weights.compile_weight(multiplier, "situations", 1) if multiplier is not None else {"base": 1, "modifiers": []}


def start_rows() -> list[dict[str, Any]]:
    locations = event_locations()
    blocks_found = event_blocks({locations[spec["event"]] for spec in START_SPECS})
    rows = []
    with leaves(), triggers.leaf_mode({"is_homeworld": lambda raw, entry_op: triggers.TRUE, "original_owner": lambda raw, entry_op: triggers.TRUE, "has_planet_modifier": lambda raw, entry_op: {"op": "has-feature", "value": renames.FEATURES.get("pm_" + str(raw).strip(chr(34)), "none")}}, {"pop_amount_percentage": lambda block: triggers.TRUE}):
        for spec in START_SPECS:
            when, multiplier = start_when(blocks_found[spec["event"]], spec["event"])
            for action in spec["actions"]:
                weight, total = action_weights(action, spec["event"])
                match = YEARS.match(action)
                rows.append({"id": f"{spec['type'].replace('_', '-')}@{action}", "type": spec["type"].replace("_", "-"), "source": spec["source"], "event": spec["event"], "action": action, "years": int(match.group(1)) if match else 5, "weight": weight, "total": total, "multiplier": multiplier, "when": triggers.TRUE if spec.get("native") else when, "note": "black hole system inside the border with a black-hole-observatory starbase of star fortress size or larger (situation_events.txt:816)" if spec.get("native") else ""})
    for key, (kind, note) in NATIVE_STARTS.items():
        rows.append({"id": f"{key.replace('_', '-')}@{kind}", "type": key.replace("_", "-"), "source": kind, "event": "", "action": "", "years": 0, "weight": 1, "total": 1, "multiplier": {"base": 1, "modifiers": []}, "when": triggers.TRUE, "note": note})
    return rows
