from __future__ import annotations

from typing import Any

import renames
import source
import tables_deposits
import tables_situations as situations

PREFIX = "world:"
KEY_PREFIXES = ("infernals.",)
KEYS = {"situation_red_giant_expansion"}
COLONY_MODIFIERS = {"red_giant_stage_1", "red_giant_stage_2", "red_giant_stage_3", "red_giant_stage_4", "red_giant_stage_5", "red_giant_exploded", "red_giant_exploded_mitigated", "red_giant_calmed_mod"}  # events/infernals_1_events.txt:903-907, 1115-1125, 1140; static_modifiers/24_static_modifiers_infernals.txt:88-155
STAR_FLAGS = {"red_giant_unstable"}  # events/infernals_1_events.txt:887, 1167; common/megastructures/18_dyson_swarm.txt:166-168


def active() -> bool:
    key = situations.CURRENT["key"]
    return key in KEYS or key.startswith(KEY_PREFIXES)


def op(name: str, guard: dict[str, Any], amount: float = 0) -> dict[str, Any]:
    return situations.op_row("scripted", PREFIX + name, guard, amount)


def number(raw: Any) -> str:
    value = source.scalar(raw)
    return str(int(value)) if float(value) == int(value) else str(value)


def class_of(raw: Any) -> str:
    return renames.planet_class(str(raw).strip(chr(34))) or ""


def spawn_planet(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    if not active() or not isinstance(value, list):
        return None
    fields = source.named(value)
    effect = source.named(fields.get("init_effect", []))
    deposit = tables_deposits.deposit_id(str(effect["add_deposit"])) if "add_deposit" in effect else ""
    return [op(f"spawn-planet:{class_of(fields['class'])}:{number(fields['orbit_distance_offset'])}:{number(fields['orbit_angle_offset'])}:{deposit}", guard)]  # events/infernals_1_events.txt:918-1000 (location = target, so the offsets are from the star)


def flagged_removal(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    if not active() or not isinstance(value, list) or not any(key == "remove_planet" for key, _ in source.pairs(value)):
        return None
    limit = source.named(source.named(value).get("limit", []))
    flag = limit.get("has_planet_flag")
    return [op(f"remove-flagged:{flag}", guard)] if isinstance(flag, str) else None


def devastation(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    return [op(f"devastate:{number(value)}", guard)] if active() and isinstance(value, str) else None


def kill_pops(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    if not active() or not isinstance(value, list):
        return None
    kill = source.named(source.named(value).get("kill_pop_group", []))
    return [op(f"kill-pops:{number(kill['percentage'])}", guard)] if "percentage" in kill else None


def set_size(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    if not active():
        return None
    if isinstance(value, str) and value.lstrip("-").replace(".", "", 1).isdigit():
        return [op(f"set-size:{number(value)}", guard)]
    return [op("star-size", guard)] if isinstance(value, str) and "red_giant_progress" in value else None


def change_class(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    return [op(f"change-class:{class_of(value)}", guard)] if active() and isinstance(value, str) and class_of(value) else None


def star_class(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    return [op(f"star-class:{renames.STAR_CLASSES[str(value)]}", guard)] if active() and isinstance(value, str) and str(value) in renames.STAR_CLASSES else None


def set_deposit(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    return [op(f"set-deposit:{tables_deposits.deposit_id(value)}", guard)] if active() and isinstance(value, str) and value.startswith("d_") else None


def star_flag(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    return [op(f"unflag-star:{value}", guard)] if active() and isinstance(value, str) and value in STAR_FLAGS else None


def colony_modifier(sign: str) -> Any:
    def compile_modifier(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
        name = str(source.named(value).get("modifier", "")).strip(chr(34)) if isinstance(value, list) else str(value)
        return [op(f"colony-modifier:{sign}:{renames.generic(name)}", guard)] if active() and name in COLONY_MODIFIERS else None

    return compile_modifier


def ship_colonies(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    return [] if active() else None  # ship colonies (nomad arkships) are not colonies in this model


def triangulate(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    if not active() or not isinstance(value, list) or "INF_ORIGIN_RED_GIANT_TRIANGULATION" not in str(value):
        return None
    return [op(f"triangulate:{number(source.named(value)['count'])}", guard)]  # events/infernals_1_events.txt:1670-1783 (while count = 8)


def pods(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    if not active() or not isinstance(value, list) or "cd_pods_var" not in str(value):
        return None
    return [op("flag-add:cd_pods_var:1", guard)]  # events/infernals_1_events.txt:2563, 2649: change_variable cd_pods_var value = 1


def planet_size(value: Any, guard: dict[str, Any]) -> list[dict[str, Any]] | None:
    return [op(f"planet-size:{number(value)}", guard)] if active() and isinstance(value, str) else None  # events/infernals_1_events.txt:2571


HOOKS = {
    "random_owned_planet": pods,
    "event_target:homeworld": pods,
    "change_planet_size": planet_size,
    "while": triangulate,
    "every_system_ship_colony": ship_colonies,
    "spawn_planet": spawn_planet,
    "every_system_planet": flagged_removal,
    "add_planet_devastation": devastation,
    "every_owned_pop_group": kill_pops,
    "set_planet_size": set_size,
    "change_pc": change_class,
    "set_star_class": star_class,
    "set_deposit": set_deposit,
    "remove_planet_flag": star_flag,
    "add_modifier": colony_modifier("+"),
    "remove_modifier": colony_modifier("-"),
}


def register() -> None:
    situations.EXTRA_PRIOR.update(HOOKS)
