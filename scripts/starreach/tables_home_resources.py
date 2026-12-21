from __future__ import annotations

from typing import Any

import renames
import source
import tables_deposits

EFFECT_FILE = "common/scripted_effects/01_start_of_game_effects.txt"
EFFECT_NAME = "generate_home_system_resources"
HOST_FLAGS = {"is_asteroid": "asteroid", "is_star": "star"}


def hosts_of(entries: Any) -> list[str]:
    hosts: list[str] = []
    for key, value in source.pairs(entries):
        if key == "OR":
            hosts.extend(hosts_of(value))
        elif key == "is_planet_class":
            mapped = renames.planet_class(value)
            if mapped:
                hosts.append(mapped)
        elif key in HOST_FLAGS and value == "yes":
            hosts.append(HOST_FLAGS[key])
    return hosts


def limit_hosts(block: Any) -> list[str]:
    return hosts_of(source.named(block).get("limit", []))


def random_rows(block: Any) -> list[dict[str, Any]]:
    rows = []
    for weight, body in source.pairs(block):
        deposit = source.named(body).get("set_deposit")
        rows.append({"id": tables_deposits.deposit_id(deposit), "weight": source.scalar(weight), "onHosts": []})
    return rows


def conditional_rows(block: Any) -> list[dict[str, Any]]:
    rows = []
    for key, body in source.pairs(block):
        if key not in ("if", "else_if", "else"):
            continue
        deposit = source.named(body)["set_deposit"]
        rows.append({"id": tables_deposits.deposit_id(deposit), "weight": 1, "onHosts": limit_hosts(body)})
    return rows


def picked_rows(block: Any) -> tuple[str, list[dict[str, Any]]]:
    fields = source.named(block)
    if "random_list" in fields:
        return "random", random_rows(fields["random_list"])
    if "if" in fields:
        return "first-match", conditional_rows(block)
    deposit = fields["set_deposit"]
    return "random", [{"id": tables_deposits.deposit_id(deposit), "weight": 1, "onHosts": []}]


def step(count: int, hosts: list[str], block: Any) -> dict[str, Any]:
    mode, rows = picked_rows(block)
    return {"count": count, "hosts": hosts, "mode": mode, "deposits": rows}


def extract_home_resources() -> list[dict[str, Any]]:
    effect = source.named(source.parse(EFFECT_FILE))[EFFECT_NAME]
    steps = []
    for key, value in source.pairs(effect):
        if key == "system_star":
            steps.append(step(1, ["primary-star"], value))
        elif key == "random_system_planet":
            steps.append(step(1, limit_hosts(value), value))
        elif key == "while":
            count = source.scalar(source.named(value)["count"])
            picker = source.named(value)["random_system_planet"]
            steps.append(step(count, limit_hosts(picker), picker))
    return steps
