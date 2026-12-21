from __future__ import annotations

from typing import Any

import inline
import source
import triggers
import weights

TABLE = "shipPreferences"
EVENT_FILE = "events/game_start.txt"
ROLL_EVENT = "game_start.140"  # game_start.txt:3702, fired by on_actions 00_on_actions.txt:75 and 3731
WEAPON_PREFIX = "weapon_type_"


def weapon_id(raw: str) -> str:
    return raw.strip(chr(34)).removeprefix(WEAPON_PREFIX).replace("_", "-")


def weapon_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "prefers-weapon", "value": weapon_id(raw)}


SCALARS = {
    "is_preferred_weapons": weapon_leaf,
    "ai_armor_ratio": lambda raw, entry_op: triggers.comparison("armor-ratio", entry_op, raw),
    "ai_shields_ratio": lambda raw, entry_op: triggers.comparison("shields-ratio", entry_op, raw),
    "is_flight_schools_empire": lambda raw, entry_op: triggers.disjunction([
        {"op": "has-valid-civic", "value": "flight-schools"},
        {"op": "has-valid-civic", "value": "corporate-flight-schools"},
    ]),
}


def role_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    fields = source.named(raw)
    return {"op": "ship-role", "value": f"{fields['ship_size']}:{fields['role']}".replace("_", "-")}


def fraction(fields: dict[str, Any]) -> dict[str, Any]:
    block = source.named(fields.get("ai_ship_data", [])).get("fraction")
    if block is None:
        return {"base": 0, "modifiers": []}
    scalars = {
        **SCALARS,
        "uses_standard_ship_sizes": lambda raw, entry_op: triggers.bio_ships_leaf("no" if triggers.truthy(raw) else "yes", entry_op),
        "country_uses_bio_ships": triggers.bio_ships_leaf,
    }
    modifiers = []
    with triggers.leaf_mode(scalars, {"is_ai_ship_role": lambda raw: role_leaf(raw, "=")}):
        for key, value in source.pairs(block):
            if key == "base":
                continue
            entries = inline.expand(*inline.inline_call(value)) if key == "inline_script" else [(key, value)]
            for _, entry in entries:
                compiled = weights.modifier_block(entry, TABLE)
                if compiled is None:
                    raise SystemExit("unread ai_ship_data fraction")
                modifiers.append(compiled)
    return {"base": source.scalar(source.named(block)["base"]), "modifiers": modifiers}


def personality_fields(fields: dict[str, Any]) -> dict[str, Any]:
    return {
        "weaponPreference": weapon_id(fields.get("weapon_preferences", "")),
        "armorRatio": source.scalar(fields.get("armor_ratio"), 0),
        "shieldsRatio": source.scalar(fields.get("shields_ratio"), 0),
    }


def options(policy: str) -> list[tuple[str, dict[str, Any], dict[str, Any]]]:
    event = next(block for key, block in source.parse(EVENT_FILE) if key == "country_event" and source.named(block).get("id") == ROLL_EVENT)
    for key, roll in source.named(event)["immediate"]:
        if key != "random_list":
            continue
        rows = []
        for base, block in source.pairs(roll):
            fields = source.named(block)
            if source.named(fields.get("set_policy", [])).get("policy") != policy:
                break
            with triggers.leaf_mode(SCALARS, {}):
                modifiers = [weights.modifier_block(raw, TABLE) for name, raw in source.pairs(block) if name == "modifier"]
            if None in modifiers:
                raise SystemExit(f"{ROLL_EVENT}: unread {policy} weight")
            rows.append((source.named(fields["set_policy"])["option"], {"base": source.scalar(base), "modifiers": modifiers}, fields))
        if rows:
            return rows
    raise SystemExit(f"{ROLL_EVENT}: no roll for {policy}")


def doctrine_weights() -> dict[str, dict[str, Any]]:
    return {option: weight for option, weight, _ in options("fleet_doctrine")}


def weapon_rows() -> list[dict[str, Any]]:
    return [{"id": weapon_id(fields["set_ai_weapon_preference"]), "weight": weight} for _, weight, fields in options("weapon_preference")]


def defense_rows() -> list[dict[str, Any]]:
    return [
        {
            "id": option.replace("_", "-"),
            "armorRatio": source.scalar(fields["set_ai_armor_ratio"]),
            "shieldsRatio": source.scalar(fields["set_ai_shields_ratio"]),
            "weight": weight,
        }
        for option, weight, fields in options("defense_preference")
    ]
