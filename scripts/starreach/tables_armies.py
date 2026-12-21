from __future__ import annotations

from typing import Any

import inline
import modifiers
import output
import renames
import source
import report
import tables_ships
import tables_technology
import triggers
import weights

DEFENSE_FILE = "common/armies/00_defense_armies.txt"
ASSAULT_FILE = "common/armies/01_assault_armies.txt"
EVENT_ARMY_FILE = "common/armies/02_event_armies.txt"
ARMY_FILES = {
    "defense": (DEFENSE_FILE, "defense_army"),
    "assault": (ASSAULT_FILE, "assault_army"),
    "slave": (ASSAULT_FILE, "slave_army"),
    "clone": (ASSAULT_FILE, "clone_army"),
    "robotic": (ASSAULT_FILE, "robotic_army"),
    "psionic": (ASSAULT_FILE, "psionic_army"),
    "xenomorph": (ASSAULT_FILE, "xenomorph_army"),
    "gene-warrior": (ASSAULT_FILE, "gene_warrior_army"),
    "imperial-legion": (EVENT_ARMY_FILE, "imperial_legion"),  # M51d
}
POP_SOURCES = {"defense": "free", "assault": "free", "slave": "slave", "clone": "free", "robotic": "robot", "psionic": "psionic", "xenomorph": "none", "gene-warrior": "free", "imperial-legion": "none"}
SLAVE_AVAILABLE = [("has_policy_flag", "slavery_allowed"), ("is_machine_empire", "no")]
STANCE_FILE = "common/bombardment_stances/00_bombardment_stances.txt"
PLAIN_COST_CONDITIONS = {"country_uses_bio_ships": "no", "is_nomadic": "no"}
STANCES = ("selective", "indiscriminate", "armageddon")
VOIDWORM_STANCES = ("voidworm_invasion", "voidworm_invasion_crisis")  # M39b: bombardment_stances/00_bombardment_stances.txt 360 and 405
ARMY_DEFINES = (
    "BASE_HEALTH", "BASE_MORALE", "BASE_DAMAGE_MIN", "BASE_DAMAGE_MAX", "MONTHLY_REINFORCE", "MONTHLY_MORALE_REGENERATION",
    "MORALE_DAMAGE_MULT", "BROKEN_MORALE_EFFECT", "LOW_MORALE_THRESHOLD", "LOW_MORALE_EFFECT",
    "GROUND_COMBAT_LOW_HEALTH_THRESHOLD", "GROUND_COMBAT_LOW_HEALTH_TARGETING_WEIGHT",
    "ARMY_MILITARY_POWER_SCALE", "ARMY_MILITARY_POWER_EXPONENT",
    "LANDING_TIME_DAYS", "WAR_EXHAUSTION_ARMY_KILLED_MULT",
    "PLANET_HEALTH_MAX", "PLANET_HEALTH_REGEN", "PLANET_HEALTH_REGEN_DELAY", "PLANET_HEALTH_PROTECT_POPS",
    "PLANET_HEALTH_PROTECT_ARMIES", "PLANET_HEALTH_INCREASE_ARMY_DAMAGE", "PLANET_HEALTH_ARMY_PROTECTED_DAMAGE_MULT",
    "PLANET_HEALTH_ARMY_INCREASED_DAMAGE_MULT",
    "ORBITAL_BOMBARDMENT_PLANET_SIZE_FACTOR", "ORBITAL_BOMBARDMENT_ARMY_DMG_SCALE", "ORBITAL_BOMBARDMENT_KILL_POP_COOLDOWN",
    "ORBITAL_BOMBARDMENT_PLANET_DMG_SCALE", "ORBITAL_BOMBARDMENT_FLEET_BASE_SIZE", "ORBITAL_BOMBARDMENT_OVER_FLEET_FACTOR",
    "MILITARY_POWER_HEALTH_WEIGHT", "MILITARY_POWER_ARMOR_WEIGHT", "MILITARY_POWER_SHIELD_WEIGHT", "MILITARY_POWER_SCALE", "MILITARY_POWER_EXPONENT",
    "PLANET_COMBAT_WIDTH_BASE", "PLANET_COMBAT_WIDTH_FROM_SIZE", "PLANET_COMBAT_WIDTH_MINIMUM",
    "COLLATERAL_DAMAGE_CHANCE", "COLLATERAL_DAMAGE_BASE_SCALE", "COLLATERAL_DAMAGE_DEFENDER_MULT", "COLLATERAL_DAMAGE_MAX_PER_DAY",  # defines 1084-1087
    "COLLATERAL_DAMAGE_KILL_POP_CHANCE", "EXTRA_POP_KILL_MULTIPLIER_CHANCE", "COLLATERAL_DAMAGE_DESTROY_BUILDING_CHANCE",  # 1088-1090
    "COLLATERAL_DAMAGE_DESTROY_DISTRICT_CHANCE", "COLLATERAL_DAMAGE_GROUND_COMBAT_SAFE_POPS",  # 1091-1092
)
DEVASTATION_MODIFIER = "planet_devastation"  # static_modifiers/00_static_modifiers.txt:308
DEVASTATION_EXTRA = {
    "planet_housing_mult": ("housing-mult", 1),
    "planet_jobs_upkeep_mult": ("job-upkeep:all", 1),
}


def army_block(kind: str) -> dict[str, Any]:
    relative, key = ARMY_FILES[kind]
    blocks = {name: block for name, block in source.parse(relative) if isinstance(block, list)}
    return source.named(blocks[key])


def standard_cost(resources: Any) -> dict[str, float]:
    result: dict[str, float] = {}
    for key, block in resources:
        if key != "cost" or not isinstance(block, list):
            continue
        triggers = source.named(source.named(block).get("trigger", []))
        conditions = source.named(triggers.get("from", []))
        if conditions != PLAIN_COST_CONDITIONS and triggers:
            continue
        for name, amount in block:
            ours = renames.resource(name)
            if ours is not None and isinstance(amount, str):
                result[ours] = result.get(ours, 0) + source.scalar(amount)
    return result


def army_weight(kind: str, fields: dict[str, Any]) -> dict[str, Any]:
    block = fields.get("ai_weight")
    if kind == "defense" or not isinstance(block, list):
        return {"base": 0, "modifiers": []}
    converted = [
        (key, [("factor", item[1]) if item == ("set", "0") else item for item in raw] if key == "modifier" and isinstance(raw, list) else raw)
        for key, raw in block
    ]
    return weights.compile_weight(converted, "armies", guarded_row=kind)


def army_available(kind: str, fields: dict[str, Any]) -> dict[str, Any]:
    if kind == "defense":
        return triggers.TRUE
    entries = SLAVE_AVAILABLE if kind == "slave" else fields.get("potential_country", [])
    compiled = weights.compile_row_condition(entries, "armies", kind, "potential_country")
    if compiled is None:
        raise SystemExit(f"{kind} army potential_country does not compile")
    return compiled


def army_row(kind: str) -> dict[str, Any]:
    fields = army_block(kind)
    resources = fields.get("resources", [])
    techs = [tech for tech in fields.get("prerequisites", []) if isinstance(tech, str)]
    missing = tables_ships.missing_techs(techs)
    if missing:
        raise SystemExit(f"{kind} army needs techs outside the tree: {missing}")
    return {
        "id": kind,
        "defensive": kind == "defense",
        "health": source.scalar(fields["health"]),
        "damage": source.scalar(fields["damage"]),
        "morale": source.scalar(fields.get("morale", "1.0")),
        "moraleDamage": source.scalar(fields.get("morale_damage", fields.get("morale", "1.0"))),
        "hasMorale": fields.get("has_morale", "yes") != "no",
        "popSource": POP_SOURCES[kind],
        "available": army_available(kind, fields),
        "weight": army_weight(kind, fields),
        "collateralDamage": source.scalar(fields.get("collateral_damage", "0")),
        "warExhaustion": source.scalar(fields["war_exhaustion"]),
        "buildDays": source.scalar(fields.get("time", "0")),
        "cost": standard_cost(resources),
        "upkeep": {renames.resource(name): amount for name, amount in inline.plain_amounts(resources, "upkeep").items() if renames.resource(name)},
        "prerequisites": [tables_ships.tech_id(tech) for tech in techs],
    }


def stance_row(name: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    chance = source.named(fields["kill_pop_chance"])
    amount = source.named(fields["kill_pop_amount"])
    damage = fields["planet_damage"]
    return {
        "id": name.replace("_", "-"),
        "planetDamage": source.scalar(source.named(damage)["base"]) if isinstance(damage, list) else source.scalar(damage),  # M39b
        "armyDamage": source.scalar(fields["army_damage"]),
        "stopWhenArmiesDead": source.scalar(fields.get("stop_when_armies_dead", "no")),
        "stopWhenGroundCombat": source.scalar(fields.get("stop_when_ground_combat", "no")),
        "killPopChance": source.scalar(chance["base"]),
        "minPopsToKill": source.scalar(fields["min_pops_to_kill_pop"]),
        "killPopMin": source.scalar(amount["min"]),
        "killPopMax": source.scalar(amount["max"]),
    }


def transport_speed() -> float:
    transport = source.named(tables_ships.parsed_sizes(("transport",))["transport"])
    return source.scalar(transport["max_speed"])


def devastation_modifiers() -> list[dict[str, Any]]:
    blocks = {name: block for name, block in source.parse("common/static_modifiers/00_static_modifiers.txt") if isinstance(block, list)}
    return modifiers.map_modifiers(blocks[DEVASTATION_MODIFIER], "armies", DEVASTATION_MODIFIER, DEVASTATION_EXTRA)


def constants() -> dict[str, Any]:
    result = {output.camel(name): source.define(name) for name in ARMY_DEFINES}
    result["devastationModifiers"] = devastation_modifiers()
    result["transportSpeed"] = transport_speed()
    return result


def buildable_kinds() -> list[str]:
    reachable = tables_technology.candidate_ids()
    kinds = []
    for kind in ARMY_FILES:
        techs = [tables_ships.tech_id(tech) for tech in army_block(kind).get("prerequisites", []) if isinstance(tech, str)]
        absent = [tech for tech in techs if tech not in reachable]
        if absent:
            report.exclude_row("armies", kind, f"prerequisite tech {', '.join(absent)} is not reachable in the tree (track C)")
        else:
            kinds.append(kind)
    return kinds


def extract_armies() -> dict[str, Any]:
    stances = {name: block for name, block in source.parse(STANCE_FILE) if name in STANCES or name in VOIDWORM_STANCES}
    return {
        "armyTypes": [army_row(kind) for kind in buildable_kinds()],
        "stances": [stance_row(name, stances[name]) for name in STANCES + VOIDWORM_STANCES],
        "constants": [constants()],
    }
