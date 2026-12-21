from __future__ import annotations

import re
from contextlib import contextmanager
from typing import Any, Iterator

import clausewitz as cw
import renames
import source
import story_effects
import tables_situations_m26 as m26
import triggers
import weights

TABLE = "paragons"
LOCALISATION = "localisation/english"
GATEWAY_FILE = "common/megastructures/05_gateways.txt"
GATEWAY_BLOCK = "gateway_restored"
SCRIPT_VALUES = "common/script_values/01_script_values_paragon.txt"
PULSE_DAYS = 3600
HIRE_FILE = "common/scripted_effects/paragon_effects.txt"
ON_ACTIONS = "common/on_actions/00_on_actions.txt"
PULSE_ACTION = "on_decade_pulse_skrand_country"
PROJECT_FILE = "common/special_projects/01_projects_paragon.txt"
LOTTERY_PULSE = "paragon.40000"
LOTTERY_DRAW = "paragon.40001"
RENOWNED_EVENTS = [f"paragon.{number}" for number in range(40100, 41700, 100)]
SKRAND_CREATE = "paragon.3001"
SKRAND_PROJECTS = {"PARAGON_GATEWAY_DUDE_PROJECT": "reach", "PARAGON_GATEWAY_DUDE_REPAIR_PROJECT": "repair"}
SKRAND_PULSE_EVENTS = ("paragon.3010", "paragon.3020", "paragon.3030", "paragon.3040", "paragon.3050", "paragon.3060", "paragon.3080", "paragon.3090")
ETHIC_VALUE = re.compile(r"ETHIC\|(\w+)\|LEADER_ID\|(\w+)\|")


@contextmanager
def scope_leaves() -> Iterator[None]:
    triggers.SPECIES_SCOPES.add("owner_main_species")
    try:
        with m26.leaves(), triggers.leaf_mode({}, {"root": triggers.compile_block}):
            yield
    finally:
        triggers.SPECIES_SCOPES.discard("owner_main_species")


def names() -> dict[str, str]:
    found: dict[str, str] = {}
    for path in sorted((source.INSTALL / LOCALISATION).glob("*.yml")):
        for match in re.finditer(r'^\s*(NAME_\w+):\d*\s+"([^"]*)"', path.read_text(encoding="utf-8-sig", errors="replace"), re.MULTILINE):
            found.setdefault(match.group(1), match.group(2))
    return found


def trait_id(raw: Any) -> str:
    return renames.generic(str(raw).removeprefix("leader_trait_"))


def traits_of(block: Any) -> list[str]:
    return [trait_id(source.named(value)["trait"]) for key, value in block if key == "add_trait" and isinstance(value, list)]


def lottery_rows() -> dict[str, dict[str, Any]]:
    draw = next(value for key, value in story_effects.event_entries(LOTTERY_DRAW) if key == "immediate")
    found: dict[str, dict[str, Any]] = {}
    for _, branch in source.pairs(next(value for key, value in draw if key == "random_list")):
        text = str(branch)
        ethic, leader = ETHIC_VALUE.search(text).groups()
        event = re.search(r"'EVENT_ID', '(paragon\.\d+)'", text).group(1)
        found[event] = {"ethic": ethic, "leader": leader}
    return found


def renowned_rows() -> list[dict[str, Any]]:
    lookup = names()
    draws = lottery_rows()
    rows = []
    for event in RENOWNED_EVENTS:
        entries = story_effects.event_entries(event)
        immediate = next(value for key, value in entries if key == "immediate")
        creator = source.named(next(value for key, value in immediate if key == "ethic_leader_creator"))
        created = next(value for key, value in immediate if key == "last_created_leader")
        age = source.named(created).get("set_age")
        target = re.search(r"'GLOBAL_EVENT_TARGET', '(renowned_\w+)'", str(entries)).group(1)
        draw = draws[event]
        rows.append(
            {
                "id": renames.generic(target),
                "flag": target,
                "ethic": renames.ETHICS[f"ethic_{draw['ethic']}"],
                "class": str(creator["CLASS"]),
                "level": int(source.scalar(creator["LEVEL"])),
                "age": int(source.scalar(age)) if age is not None else 0,
                "immortal": source.scalar(creator["IMMORTAL"]) is True,
                "name": lookup[str(creator["NAME"])],
                "event": event,
                "traits": traits_of(created),
            }
        )
    return rows


def lottery_constants() -> dict[str, Any]:
    pulse = next(value for key, value in story_effects.event_entries(LOTTERY_PULSE) if key == "immediate")
    roll, idle = source.pairs(next(value for key, value in pulse if key == "random_list"))
    office = source.named(next(value for key, value in roll[1] if key == "modifier"))
    delay = source.named(next(value for key, value in roll[1] if key == "country_event"))
    lower = source.named(source.named(source.parse(HIRE_FILE))["lower_leader_chance"])
    cooldown = source.named(lower["set_timed_country_flag"])
    scaled = source.named(source.named(source.parse(SCRIPT_VALUES))["ethic_leader_lower_chance"])
    return {
        "baseWeight": source.scalar(roll[0]),
        "recruitmentOfficeWeight": source.scalar(office["add"]),
        "lowerChanceWeight": source.scalar(scaled["add"]),
        "cooldownDays": int(source.scalar(cooldown["days"])),
        "delayDays": int(source.scalar(delay["days"])),
        "delayRandom": int(source.scalar(delay["random"])),
        "pulseDays": PULSE_DAYS,
    }


def gate_weights() -> dict[str, Any]:
    block = next(value for key, value in source.parse(GATEWAY_FILE) if key == GATEWAY_BLOCK)
    draw = next(value for key, value in cw_walk(block) if key == "random_list" and "paragon.3000" in str(value))
    hit, miss = source.pairs(draw)
    with scope_leaves():
        return {"hit": chain_weight(hit), "miss": float(source.scalar(miss[0])), "delay": delay_of(hit[1], "paragon.3000")}


def chain_weight(branch: tuple[str, Any]) -> dict[str, Any]:
    chance, raw = branch
    gated = [item for item in raw if item[0] == "modifier"]
    pseudo = [cw.Entry("base", str(chance), "=")] + [cw.Entry("modifier", triggers.without_absent_flags(m26.unwrap(item[1])), "=") for item in gated]
    return weights.compile_weight(pseudo, TABLE, 0)


def delay_of(entries: Any, target: str) -> dict[str, Any]:
    for key, value in cw_walk(entries):
        if key == "country_event" and isinstance(value, list) and source.named(value).get("id") == target:
            fields = source.named(value)
            return {"days": int(source.scalar(fields.get("days"), 0)), "random": int(source.scalar(fields.get("random"), 0))}
    raise KeyError(target)


def cw_walk(entries: Any) -> Any:
    for item in entries:
        if not (isinstance(item, tuple) and isinstance(item[0], str)):
            continue
        yield item
        if isinstance(item[1], list):
            yield from cw_walk(item[1])


def chain_delay(source_event: str, target: str) -> dict[str, Any]:
    return {"from": source_event, "to": target, **delay_of(story_effects.event_entries(source_event), target)}


def project_days() -> dict[str, int]:
    found = {}
    for key, block in source.parse(PROJECT_FILE):
        name = str(source.named(block).get("key", "")).strip('"') if isinstance(block, list) else ""
        if name in SKRAND_PROJECTS:
            found[SKRAND_PROJECTS[name]] = int(source.scalar(source.named(block)["days_to_research"]))
    return found


def skrand_leader() -> dict[str, Any]:
    entries = story_effects.event_entries(SKRAND_CREATE)
    option = next(value for key, value in entries if key == "option")
    country = next(value for key, value in cw_walk(option) if key == "create_leader")
    fields = source.named(country)
    lookup = names()
    trait_block = source.named(fields["traits"])
    ordered = [trait_block[str(index)] for index in range(len(trait_block))]
    return {
        "name": lookup[str(fields["name"]).strip('"')],
        "class": str(fields["class"]),
        "level": int(source.scalar(fields["skill"])),
        "ethic": renames.ETHICS[str(fields["background_ethic"])],
        "traits": [trait_id(value) for value in ordered],
    }


def pulse_starts(event: str) -> dict[str, Any]:
    options = [value for key, value in story_effects.event_entries(event) if key == "option"]
    playable = [option for option in options if "is_dialog_only" not in str(option)]
    starting = [option for option in playable if "start_situation" in str(option)]
    types = sorted({str(source.named(value)["type"]) for option in starting for key, value in cw_walk(option) if key == "start_situation"})
    immediate = [value for key, value in story_effects.event_entries(event) if key == "immediate"]
    types += sorted({str(source.named(value)["type"]) for entries in immediate for key, value in cw_walk(entries) if key == "start_situation"})
    always = len(starting) == 0 and len(types) > 0
    return {"starts": [kind.replace("_", "-") for kind in types], "startChance": 1.0 if always else len(starting) / max(1, len(playable))}


def pulse_weights() -> list[dict[str, Any]]:
    pool = next(value for key, value in source.named(source.parse(ON_ACTIONS))[PULSE_ACTION] if key == "random_events")
    return [{"event": str(raw), "weight": float(source.scalar(chance)), **pulse_starts(str(raw))} for chance, raw in pool if raw in SKRAND_PULSE_EVENTS]


def skrand_row() -> dict[str, Any]:
    return {
        "leader": skrand_leader(),
        "gate": gate_weights(),
        "chain": [chain_delay("paragon.3000", "paragon.3001"), chain_delay("paragon.3001", "paragon.3002"), chain_delay("paragon.3004", "paragon.3005")],
        "projects": project_days(),
        "firstPulse": chain_delay("paragon.3005", "paragon.3095"),
        "repeatPulse": chain_delay("paragon.3095", "paragon.3095"),
        "pulse": pulse_weights(),
    }


def extract_paragons() -> dict[str, Any]:
    import tables_paragon_chains  # M42b

    return {"constants": [lottery_constants()], "renowned": renowned_rows(), "skrand": [skrand_row()], **tables_paragon_chains.extract_chains()}
