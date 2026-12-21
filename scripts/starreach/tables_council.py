from __future__ import annotations

from functools import lru_cache
from typing import Any

import modifiers
import output
import renames
import report
import source
import tables_factions
import tables_policies
import tables_technology
import tables_traditions
import triggers

COUNCILOR_FILE = "common/governments/councilors/00_councilors.txt"
AGENDA_FILES = (
    "common/council_agendas/00_council_agendas.txt", "common/council_agendas/00_council_agendas_ethics.txt",
    "common/council_agendas/01_council_agendas_traditions.txt", "common/council_agendas/02_council_agendas_ascensions.txt",
    "common/council_agendas/04_council_agendas_gestalt_nodes.txt",
)
SCRIPT_VALUE_FILE = "common/script_values/00_script_values.txt"
RESEARCH_AREAS = {"physics_research": "physics", "society_research": "society", "engineering_research": "engineering"}
CLASS_IDS = ("commander", "official", "scientist")
RULER_PREFIX = "councilor_ruler_"
DEFINES = (
    "COUNCIL_AGENDA_BASE_COUNCILOR_MONTHLY_PROGRESS",
    "COUNCIL_AGENDA_COUNCILOR_PROGRESS_PER_SKILL",
    "COUNCIL_AGENDA_COOLDOWN",
    "COUNCIL_AGENDA_FINISH_MODIFIER_DURATION",
    "COUNCIL_COHESION_EDICT_FUND_MAX_MULT",  # M57b
    "COUNCIL_COHESION_TREND_FACTOR",
    "COUNCIL_COHESION_SCORE_FANATIC_ETHIC",
    "COUNCIL_COHESION_SCORE_ETHIC",
)
DOCUMENTED_CONSTANTS = {"councilSeats": 4}
DEFAULT_AGENDA_WEIGHT = 1
AGENDA_MODIFIERS = {"pop_citizen_happiness": ("happiness", 1)}
EXTRA_NODES = {"councilor_gestalt_growth"}
NODE_SUBCLASSES = {
    "councilor_gestalt_legion": "subclass_commander_councilor",
    "councilor_gestalt_cognitive": "subclass_scientist_councilor",
    "councilor_gestalt_regulatory": "subclass_official_diplomacy_councilor",
    "councilor_gestalt_growth": "subclass_official_economy_councilor",
}


@lru_cache(maxsize=1)
def static_modifier_blocks() -> dict[str, Any]:
    named: dict[str, Any] = {}
    for path in sorted((source.COMMON / "static_modifiers").glob("*.txt")):
        named.update(source.named(source.parse(str(path.relative_to(source.INSTALL)))))
    return named


def compiled(block: Any, row: str, field: str) -> dict[str, Any] | None:
    return tables_factions.compile_part(block, "council", row, field)


def councilor_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = renames.generic(key[len("councilor_"):])
    classes = [name for name in fields.get("leader_class", []) if name in CLASS_IDS]
    possible = compiled(fields.get("possible", []), row_id, "possible")
    mapped = modifiers.map_modifiers(fields.get("modifier", []), "councilors", row_id)
    if possible is None or not classes:
        return None
    if not mapped:
        report.exclude_row("councilors", row_id, "no mapped modifier")
        return None
    civic = fields.get("civic")
    requirement = [{"op": "has-valid-civic", "value": renames.generic(civic)}] if isinstance(civic, str) else []
    return {
        "id": row_id,
        "classes": classes,
        "possible": triggers.conjunction([possible, *requirement]),
        "modifiers": mapped,
        "node": key in NODE_SUBCLASSES,
        "extra": key in EXTRA_NODES,
        "nodeSubclass": renames.generic(NODE_SUBCLASSES[key]) if key in NODE_SUBCLASSES else "",
    }


def ruler_row(key: str, block: Any) -> dict[str, Any] | None:
    authority = renames.AUTHORITIES.get("auth_" + key[len(RULER_PREFIX):])
    mapped = modifiers.map_modifiers(source.named(block).get("modifier", []), "councilors", key)
    return {"id": authority, "modifiers": mapped} if authority is not None and mapped else None


def agenda_cost(raw: str) -> Any:
    if isinstance(raw, str) and raw.startswith("value:"):
        return source.scalar(source.named(source.named(source.parse(SCRIPT_VALUE_FILE))[raw[len("value:"):]])["base"])
    return source.scalar(raw)


def effect_of(block: Any, row: str) -> tuple[list[str], float, list[dict[str, Any]], list[str]]:
    awards: list[str] = []
    progress = 0.0
    rewards: list[dict[str, Any]] = []
    restores: list[str] = []
    for key, value in source.pairs(block):
        if key == "if":
            inner = [item for item in value if not (isinstance(item, tuple) and item[0] == "limit")]
            found = effect_of(inner, row)
            awards += found[0]
            progress = found[1] or progress
            rewards += found[2]
            restores += found[3]
            continue
        if key == "else":
            continue
        if key == "restore_gestalt_councilor_effect":
            position = source.named(value)["COUNCIL_POS"]
            restores.append(renames.generic(position[len("councilor_"):]))
            continue
        if key != "inverted_switch":
            report.exclude_row("agendas", row, f"effect verb {key} is not modelled")
            continue
        for name, branch in source.pairs(value):
            if name == "trigger":
                continue
            if name == "default":
                for verb, args in source.pairs(branch):
                    fields = source.named(args)
                    area = RESEARCH_AREAS.get(fields.get("resource", ""))
                    if verb == "add_monthly_resource_mult" and area:
                        rewards.append({"resource": area, "mult": source.scalar(fields["value"]), "min": source.scalar(fields["min"]), "max": source.scalar(fields["max"])})
                    else:
                        report.exclude_row("agendas", row, f"default effect {verb} is not modelled")
                continue
            for verb, args in source.pairs(branch):
                fields = source.named(args)
                if verb == "add_tech_progress":
                    awards.append(tables_technology.tech_id(fields["tech"]))
                    progress = source.scalar(fields["progress"])
                else:
                    report.exclude_row("agendas", row, f"effect {verb} is not modelled")
    return awards, progress, rewards, restores


def agenda_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = renames.generic(key)
    potential = compiled(fields.get("potential", []), row_id, "potential")
    allow = compiled(fields.get("allow", []), row_id, "allow")
    if potential is None or allow is None:
        return None
    active = modifiers.map_modifiers(fields.get("modifier", []), "agendas", row_id, AGENDA_MODIFIERS)
    finish_name = fields.get("finish_modifier")
    finish_block = static_modifier_blocks().get(finish_name, []) if isinstance(finish_name, str) else []
    finish = modifiers.map_modifiers(finish_block, "agendas", row_id, AGENDA_MODIFIERS)
    awards, progress, rewards, restores = effect_of(fields.get("effect", []), row_id)
    if not active and not finish and not awards and not restores:
        report.exclude_row("agendas", row_id, "no mapped modifier")
        return None
    return {
        "id": row_id,
        "cost": agenda_cost(fields["agenda_cost"]),
        "cooldown": source.scalar(fields["agenda_cooldown"]) if "agenda_cooldown" in fields else source.define("COUNCIL_AGENDA_COOLDOWN"),
        "potential": potential,
        "allow": allow,
        "active": active,
        "finish": finish,
        "awards": awards,
        "awardProgress": progress,
        "rewards": rewards,
        "restores": restores,
        "weight": tables_policies.weight(tables_factions.rewrite(fields.get("ai_weight")), DEFAULT_AGENDA_WEIGHT, row_id, "agendas"),
    }


def extract_council() -> dict[str, Any]:
    with triggers.variant_mode(tables_traditions.normalize):
        return build_council()


def build_council() -> dict[str, Any]:
    seats = []
    rulers = []
    for key, block in source.parse(COUNCILOR_FILE):
        if not (isinstance(key, str) and key.startswith("councilor_") and isinstance(block, list)):
            continue
        row = ruler_row(key, block) if key.startswith(RULER_PREFIX) else councilor_row(key, block)
        if row is not None:
            (rulers if key.startswith(RULER_PREFIX) else seats).append(row)
    agendas = []
    for path in AGENDA_FILES:
        for key, block in source.parse(path):
            if isinstance(key, str) and key.startswith(("agenda_", "origin_")) and isinstance(block, list):
                row = agenda_row(key, block)
                if row is not None:
                    agendas.append(row)
    constants = {output.camel(name): source.define(name) for name in DEFINES}
    constants.update(DOCUMENTED_CONSTANTS)
    return {
        "councilors": output.sorted_rows(seats),
        "rulers": output.sorted_rows(rulers),
        "agendas": output.sorted_rows(agendas),
        "constants": [constants],
    }
