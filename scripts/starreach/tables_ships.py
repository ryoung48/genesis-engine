from __future__ import annotations

import csv
import re
from functools import lru_cache
from typing import Any

import renames
import report
import output
import source
import tables_bioships
import tables_ship_preferences
import tables_technology
import triggers
import weights

TABLE = "ships"
LINE_HULLS = ("corvette", "frigate", "destroyer", "cruiser", "battleship")
HULLS = (*LINE_HULLS, "titan", "colossus", "juggernaut")
HULL_FILE = "common/ship_sizes/00_ship_sizes.txt"
HULL_SOURCES = {
    "titan": HULL_FILE,
    "colossus": "common/ship_sizes/01_colossi.txt",
    "juggernaut": "common/ship_sizes/18_juggernauts.txt",
    **{hull: HULL_FILE for hull in LINE_HULLS},
}
SECTION_FILES = {hull: f"common/section_templates/{'corvette' if hull == 'frigate' else hull}.txt" for hull in HULLS}
EMBER_HULLS = {"ember-cruiser": "ember_cruiser", "ember-battleship": "ember_battleship"}  # common/ship_sizes/28_infernals_ships.txt:2, :117
EMBER_HULL_FILE = "common/ship_sizes/28_infernals_ships.txt"
EMBER_SECTION_FILE = "common/section_templates/infernal_sections.txt"
EMBER_REACTOR_CLASS = {"ember-cruiser": "cruiser", "ember-battleship": "battleship"}  # scripted_triggers/07_scripted_triggers_ships.txt:260 ship_uses_cruiser_components, :285 ship_uses_battleship_components
EMBER_ROLE_HULLS = ("ember-cruiser",)  # triggered_ship_roles only on the cruiser size (28_infernals_ships.txt:41-65); the battleship has none
WEAPON_CSV = "common/component_templates/weapon_components.csv"
WEAPON_FILES = (
    "00_weapons_projectile.txt", "00_weapons_energy.txt", "00_weapons_missiles.txt", "00_weapons_pointdefence.txt",
    "00_weapons_extra_large.txt", "00_shroud_weapons.txt",
)
STRIKE_CRAFT_FILES = ("00_strike_craft.txt", "00_shroud_weapons.txt")
UTILITY_FILES = (
    "00_utilities.txt", "00_utilities_shields.txt", "00_utilities_reactors.txt", "00_utilities_thrusters.txt",
    "00_utilities_sensors.txt", "00_utilities_aux.txt", "00_utilities_drives.txt", "00_utilities_afterburners.txt",
    "00_utilities_aux_first_contact.txt", "00_biogenesis_special_utilities.txt",
)
COMPUTER_FILE = "00_utilities_roles.txt"
BEHAVIOR_DIR = "common/ship_behaviors"
SHIP_TRIGGER_FILE = "common/scripted_triggers/07_scripted_triggers_ships.txt"
DOCTRINE_FILE = "common/policies/06_policies_fleets_and_starbases.txt"
DOCTRINE_HULLS = ("corvette", "frigate", "destroyer", "cruiser", "battleship", "titan", *EMBER_HULLS)
COMPUTER_ROLES = ("swarm", "picket", "line", "artillery", "carrier", "torpedo")
BIO_COMPUTER_ROLES = (*COMPUTER_ROLES, "buffer", "debuffer")  # M36 BIO_COMBAT_COMPUTER_BUFFER_* and _DEBUFFER_* (00_biogenesis_utilities.txt:4955-7175)
COMPUTER_TIERS = (("default", 0, "DEFAULT"), ("basic", 1, "BASIC"), ("advanced", 2, "ADVANCED"), ("sapient", 3, "SAPIENT"), ("autonomous", 4, "AUTONOMOUS"), ("precognitive", 5, "PRECOG"))  # M46g
SHIP_ROLES = ("gunship", "brawler", "screen", "artillery", "carrier", "explosive", "energy_torpedoes", "buffer_role", "debuffer_role")  # M36 the weaver roles (component_tags/00_tags.txt:34)
TRIGGERED_ROLE_TECHS = {"explosive": "tech_torpedoes_1", "energy_torpedoes": "tech_energy_torpedoes_1"}
SLOT_SIZES = {
    "small_turret": "small",
    "medium_turret": "medium",
    "large_turret": "large",
    "point_defence_turret": "point-defense",
    "medium_missile_turret": "launcher",
    "extra_large_turret": "extra-large",
    "invisible_titanic_fixed": "titanic",
    "invisible_planet_killer_fixed": "planet-killer",
    "large_strike_craft": "hangar",
}
WEAPON_SIZES = {
    "small": "small", "medium": "medium", "large": "large", "torpedo": "launcher", "point_defence": "point-defense",
    "extra_large": "extra-large", "titanic": "titanic",
}
SINGLE_SIZE = ("launcher", "point-defense", "titanic")
LASER_COLORS = ("RED", "BLUE", "UV", "XRAY", "GAMMA")
SIZED = (("small", "SMALL"), ("medium", "MEDIUM"), ("large", "LARGE"))
WEAPON_MANIFEST: dict[str, list[tuple[str, int, str]]] = {
    "mass-driver": [(size, n, f"{key}_MASS_DRIVER_{n}") for n in range(1, 6) for size, key in SIZED],
    "laser": [(size, n, f"{key}_{LASER_COLORS[n - 1]}_LASER") for n in range(1, 6) for size, key in SIZED],
    "autocannon": [(size, n, f"{key}_AUTOCANNON_{n}") for n in range(1, 4) for size, key in SIZED],
    "plasma": [(size, n, f"{key}_PLASMA_{n}") for n in range(1, 4) for size, key in SIZED],
    "missile": [("small", n, f"MISSILE_{n}") for n in range(1, 6)] + [("medium", n, f"SWARMER_MISSILE_{n}") for n in range(1, 3)],
    "torpedo": [("launcher", n, f"TORPEDO_{n}") for n in range(1, 4)],
    "energy-torpedo": [("launcher", n, f"ENERGY_TORPEDO_{n}") for n in range(1, 3)],
    "kinetic-artillery": [("large", n, f"KINETIC_ARTILLERY_{n}") for n in range(1, 3)],
    "point-defense": [("point-defense", n, f"POINT_DEFENCE_{n}") for n in range(1, 4)],
    "flak": [("point-defense", n, f"FLAK_BATTERY_{n}") for n in range(1, 4)],
    "lance": [("extra-large", n, f"ENERGY_LANCE_{n}") for n in range(1, 3)],
    "arc-emitter": [("extra-large", n, f"ARC_EMITTER_{n}") for n in range(1, 3)],
    "mass-accelerator": [("extra-large", n, f"MASS_ACCELERATOR_{n}") for n in range(1, 3)],
    "titan-beam": [("titanic", 1, "PERDITION_BEAM_TITAN")],
    "psionic-lightning": [("large", 1, "PSIONIC_LIGHTNING")],  # M46g common/component_templates/00_shroud_weapons.txt
    "psionic-disruptor": [("small", 1, "SMALL_PSIONIC_DISRUPTOR"), ("medium", 1, "MEDIUM_PSIONIC_DISRUPTOR")],
    "zro-launcher": [("launcher", 1, "PSIONIC_TORPEDO")],
}
CRAFT_KEYS = [(f"strike-craft-{n}", n, f"STRIKE_CRAFT_HANGAR_{n}") for n in range(1, 4)] + [("psionic-bombers", 4, "PSIONIC_STRIKE_CRAFT")]  # M46g
REACTOR_NAMES = ("FISSION", "FUSION", "COLD_FUSION", "ANTIMATTER", "ZERO_POINT")
HULL_KEY_PREFIX = {
    "corvette": "CORVETTE", "frigate": "DESTROYER", "destroyer": "DESTROYER",  # frigates carry destroyer reactors: all 67 frigate designs of the 2300 save
    "cruiser": "CRUISER", "battleship": "BATTLESHIP",
    "titan": "TITAN", "colossus": "TITAN", "juggernaut": "JUGGERNAUT",
}
THRUSTER_PREFIX = {
    "corvette": "", "frigate": "", "destroyer": "DESTROYER_", "cruiser": "CRUISER_", "battleship": "BATTLESHIP_",
    "titan": "BATTLESHIP_", "colossus": "BATTLESHIP_", "juggernaut": "BATTLESHIP_",
}
CLOAK_HULLS = (("corvette", "CORVETTE", (1, 2, 3)), ("frigate", "CORVETTE", (1, 2, 3)), ("destroyer", "DESTROYER", (2, 3)), ("cruiser", "CRUISER", (3,)))
UTILITY_MANIFEST: list[tuple[str, str, str, int, str, str]] = (
    [("armor", size, "any", n, f"armor-{size}-{n}", f"{key}_ARMOR_{n}") for n in range(1, 6) for size, key in SIZED]
    + [("shield", size, "any", n, f"shield-{size}-{n}", f"{key}_SHIELD_{n}") for n in range(1, 6) for size, key in SIZED]
    + [("shield", size, "any", 6, f"shield-{size}-6", f"{key}_PSI_SHIELD") for size, key in SIZED]  # M46g tech_psionic_shield, 00_utilities_shields.txt:952-1110
    + [("reactor", "fixed", hull, n + 1, f"reactor-{hull}-{n + 1}", f"{HULL_KEY_PREFIX[hull]}_{name}_REACTOR")
       for hull in HULLS for n, name in enumerate(REACTOR_NAMES)]
    + [("thruster", "fixed", hull, n, f"thruster-{hull}-{n}", f"{THRUSTER_PREFIX[hull]}SHIP_THRUSTER_{n}")
       for hull in HULLS for n in range(1, 5)]
    + [("sensor", "fixed", "any", n, f"sensor-{n}", f"SENSOR_{n}") for n in range(1, 5)]
    + [("reactor-booster", "aux", "any", n, f"reactor-booster-{n}", f"REACTOR_BOOSTER_{n}") for n in range(1, 4)]
    + [("jump-drive", "fixed", "any", 1, "jump-drive-1", "JUMP_DRIVE_1"), ("jump-drive", "fixed", "any", 2, "psi-jump-drive-1", "PSI_JUMP_DRIVE_1")]  # M46g
    + [("afterburner", "aux", "any", n, f"afterburner-{n}", f"AFTERBURNER_{n}") for n in range(1, 3)]
    + [("shield-booster", "aux", "any", 1, "shield-booster-1", "SHIELD_BOOSTER")]
    + [("auto-repair", "aux", "any", 1, "auto-repair-1", "AUTO_REPAIR")]
    + [("fire-control", "aux", "any", 1, "fire-control-1", "FIRE_CONTROL_1")]
    + [("shield-hardener", "aux", "any", n, f"shield-hardener-{n}", f"SHIELD_HARDENER_{n}") for n in range(1, 3)]
    + [("armor-hardener", "aux", "any", n, f"armor-hardener-{n}", f"ARMOR_HARDENER_{n}") for n in range(1, 3)]
    # M21 cloaking devices
    + [("cloak", "aux", hull, level, f"cloak-{hull}-{level}", f"{key}_CLOAKING_{level}") for hull, key, levels in CLOAK_HULLS for level in levels]
    + tables_bioships.GROWTH_MANIFEST  # M35
)
VALUE_FIELDS = {
    "armor": "ship_armor_add",
    "shield": "ship_shield_add",
    "reactor-booster": "ship_reactor_power_mult",
    "thruster": "ship_base_speed_mult",
    "cloak": "ship_cloaking_strength_add",
}
PERCENT = 100
MICRO_UPDATES_PER_DAY = 10
DAMAGE_TYPE_TAGS = {
    "weapon_type_kinetic": "kinetic",
    "weapon_type_energy": "energy",
    "weapon_type_explosive": "explosive",
    "weapon_type_point_defense": "point-defense",
}


def tech_id(key: str) -> str:
    return renames.generic(key)


def role_tags(fields: dict[str, Any]) -> list[str]:
    tags = fields.get("ai_tags", [])
    return [role.replace("_", "-") for role in SHIP_ROLES if role in tags]


@lru_cache(maxsize=1)
def known_techs() -> set[str]:
    return set(tables_technology.core_techs())


def prerequisite_techs(fields: dict[str, Any]) -> list[str]:
    return [item for item in fields.get("prerequisites", []) if isinstance(item, str)]


def missing_techs(techs: list[str]) -> list[str]:
    return [tech for tech in techs if tech not in known_techs()]


def cost_of(fields: dict[str, Any], row_id: str) -> dict[str, float] | None:
    cost = source.named(source.named(fields.get("resources", [])).get("cost", []))
    result: dict[str, float] = {}
    multiplier = source.scalar(cost["mult"]) if "mult" in cost else 1  # M35: bio components list food with mult = @alloy_to_food_cost_ratio
    for resource, amount in cost.items():
        if resource == "mult":
            continue
        ours = renames.resource(resource)
        if ours is None or not isinstance(amount, str):
            report.exclude_row(TABLE, row_id, f"cost in {resource}, outside the kept resources")
            return None
        result[ours] = source.scalar(amount) * multiplier
    return result


def keyed(relative_dir: str, files: tuple[str, ...]) -> dict[str, dict[str, Any]]:
    found: dict[str, dict[str, Any]] = {}
    for name in files:
        for _, block in source.parse(f"{relative_dir}/{name}"):
            fields = source.named(block) if isinstance(block, list) else {}
            if "key" in fields:
                found[fields["key"]] = {**fields, "_entries": block}
    return found


@lru_cache(maxsize=1)
def weapon_stats() -> dict[str, dict[str, float]]:
    text = (source.INSTALL / WEAPON_CSV).read_text(encoding="utf-8-sig")
    lines = [line for line in text.splitlines() if line and not line.startswith("#")]
    reader = csv.DictReader(lines, delimiter=";")
    return {row["key"]: {name: float(value) for name, value in row.items() if name != "key" and value not in (None, "")} for row in reader}


def damage_type(fields: dict[str, Any], row_id: str) -> str:
    found = [DAMAGE_TYPE_TAGS[tag] for tag in fields.get("tags", []) if isinstance(tag, str) and tag in DAMAGE_TYPE_TAGS]
    damaging = [kind for kind in found if kind != "point-defense"]
    if len(damaging) > 1 or not found:
        raise SystemExit(f"{row_id}: expected one damaging weapon_type tag, found {found}")
    return damaging[0] if damaging else found[0]


def weapon_row(row_id: str, line: str, size: str, tier: int, fields: dict[str, Any], techs: list[str], cost: dict[str, float]) -> dict[str, Any]:
    csv_row = weapon_stats()[fields["key"]]
    return {
        "id": row_id,
        "line": line,
        "size": size,
        "damageType": damage_type(fields, row_id),
        "tier": tier,
        "prerequisites": [tech_id(tech) for tech in techs],
        "cost": {**cost, "alloys": csv_row["cost"]},
        "power": csv_row["power"],
        "minDamage": csv_row["min_damage"],
        "maxDamage": csv_row["max_damage"],
        "hullDamage": csv_row["hull_damage"],
        "shieldDamage": csv_row["shield_damage"],
        "shieldPenetration": csv_row["shield_penetration"],
        "armorDamage": csv_row["armor_damage"],
        "armorPenetration": csv_row["armor_penetration"],
        "cooldown": csv_row["cooldown"],
        "accuracy": csv_row["accuracy"],
        "tracking": csv_row["tracking"],
        "projectileHealth": csv_row["missile_health"],
        "range": csv_row["range"],
        "roles": role_tags(fields),
    }


def weapon_rows() -> list[dict[str, Any]]:
    templates = keyed("common/component_templates", WEAPON_FILES)
    rows = []
    for line, entries in WEAPON_MANIFEST.items():
        for size, tier, key in entries:
            row_id = f"{line}-{tier}" if size in SINGLE_SIZE else f"{line}-{size}-{tier}"
            fields = templates[key]
            if WEAPON_SIZES[fields["size"]] != size:
                raise SystemExit(f"{key} is {fields['size']}, manifest says {size}")
            techs = prerequisite_techs(fields)
            if missing_techs(techs):
                report.exclude_row(TABLE, row_id, f"unlock tech {missing_techs(techs)} is outside the tree")
                continue
            cost = cost_of(fields, row_id)
            if cost is None:
                continue
            rows.append(weapon_row(row_id, line, size, tier, fields, techs, cost))
    return rows


def craft_row(row_id: str, tier: int, fields: dict[str, Any], techs: list[str], cost: dict[str, float]) -> dict[str, Any]:
    damage = source.named(fields["damage"])
    return {
        "id": row_id,
        "tier": tier,
        "prerequisites": [tech_id(tech) for tech in techs],
        "cost": cost,
        "power": source.scalar(fields["power"]),
        "count": source.scalar(fields["count"]),
        "launchTime": source.scalar(fields["launch_time"]),
        "health": source.scalar(fields["health"]),
        "regen": source.scalar(fields["regeneration_per_day"]),
        "minDamage": source.scalar(damage["min"]),
        "maxDamage": source.scalar(damage["max"]),
        "cooldown": source.scalar(fields["cooldown"]),
        "accuracy": source.scalar(fields["accuracy"]),
        "tracking": source.scalar(fields["tracking"]),
        "armorDamage": source.scalar(fields["armor_damage"]),
        "shieldPenetration": source.scalar(fields["shield_penetration"]),
        "range": source.scalar(fields["engagement_range"]),
        "roles": role_tags(fields),
    }


def craft_rows() -> list[dict[str, Any]]:
    templates = keyed("common/component_templates", STRIKE_CRAFT_FILES)
    rows = []
    for row_id, tier, key in CRAFT_KEYS:
        fields = templates[key]
        techs = prerequisite_techs(fields)
        if missing_techs(techs):
            report.exclude_row(TABLE, row_id, f"unlock tech {missing_techs(techs)} is outside the tree")
            continue
        cost = cost_of(fields, row_id)
        if cost is None:
            continue
        rows.append(craft_row(row_id, tier, fields, techs, cost))
    return rows


def aura_rows() -> list[dict[str, Any]]:
    techs = [tech for tech in ("tech_ftl_inhibitor",) if not missing_techs([tech])]
    return [{"id": "ftl-inhibitor", "prerequisites": [tech_id(tech) for tech in techs]}]


def modifier_amount(fields: dict[str, Any], name: str) -> float:
    return source.scalar(source.named(fields.get("modifier", [])).get(name), 0)


def ship_modifier_amount(fields: dict[str, Any], name: str) -> float:
    return source.scalar(source.named(fields.get("ship_modifier", [])).get(name), 0)


def any_amount(fields: dict[str, Any], name: str) -> float:
    return modifier_amount(fields, name) + ship_modifier_amount(fields, name)


def aura_amount(fields: dict[str, Any], name: str) -> float:
    return source.scalar(source.named(source.named(fields.get("friendly_aura", [])).get("modifier", [])).get(name), 0)


def bio_effects(kind: str, fields: dict[str, Any]) -> dict[str, float]:
    special = kind == "special"
    return {
        "hullAdd": modifier_amount(fields, "ship_hull_add") if kind == "armor" else 0,
        "armorRegenFlat": source.scalar(source.named(fields.get("triggered_ship_modifier", [])).get("ship_armor_regen_add_static"), 0) if kind == "armor" else 0,
        "fireRate": any_amount(fields, "ship_fire_rate_mult") if special else 0,
        "rangeMult": any_amount(fields, "ship_weapon_range_mult") if special else 0,
        "engagementMult": any_amount(fields, "ship_engagement_range_mult") if special else 0,
        "tracking": any_amount(fields, "ship_tracking_add") / PERCENT if special else 0,
        "mandibleDamage": any_amount(fields, "weapon_type_mandible_weapon_damage_mult") if special else 0,
        "armorDamage": any_amount(fields, "ship_armor_damage_mult") if special else 0,
        "craftCooldown": any_amount(fields, "strike_craft_cooldown_mult") if special else 0,
        "growthAura": aura_amount(fields, "bioship_growth_progress_add") if special else 0,
    }


def utility_row(row_id: str, kind: str, slot: str, hull: str, tier: int, fields: dict[str, Any], techs: list[str], cost: dict[str, float]) -> dict[str, Any]:
    value = modifier_amount(fields, VALUE_FIELDS[kind]) if kind in VALUE_FIELDS else 0
    if kind == "sensor":
        value = ship_modifier_amount(fields, "ship_tracking_add") / PERCENT
    return {
        "id": row_id,
        "kind": kind,
        "slot": slot,
        "hull": hull,
        "tier": tier,
        "prerequisites": [tech_id(tech) for tech in techs],
        "cost": cost,
        "power": source.scalar(fields.get("power"), 0),
        "value": value,
        "regen": modifier_amount(fields, "ship_shield_regen_add_static") if kind == "shield" else 0,
        "evasion": modifier_amount(fields, "ship_evasion_add") / PERCENT if kind == "thruster" else 0,
        "aiWeight": source.scalar(source.named(fields.get("ai_weight", [])).get("weight"), 0),
        "speed": any_amount(fields, "ship_speed_mult"),
        "evasionMult": any_amount(fields, "ship_evasion_mult"),
        "accuracy": any_amount(fields, "ship_accuracy_add") / PERCENT,
        "hardening": any_amount(fields, "ship_armor_hardening_add") + any_amount(fields, "ship_shield_hardening_add"),
        "hullRegen": any_amount(fields, "ship_hull_regen_add_perc"),
        "armorRegen": any_amount(fields, "ship_armor_regen_add_perc"),
        "shieldMult": any_amount(fields, "ship_shield_mult"),
        "jumpRange": any_amount(fields, "ship_ftl_jumpdrive_range_mult"),  # M46g
        "growth": any_amount(fields, "bioship_growth_progress_add"),  # M35
        **bio_effects(kind, fields),  # M36
        "path": fields.get("upgrade_path", "") if kind == "special" else "",  # M36
        "roles": role_tags(fields),
        "upkeepFood": source.scalar(source.named(source.named(fields.get("resources", [])).get("upkeep", [])).get("food"), 0),
    }


def utility_rows() -> list[dict[str, Any]]:
    templates = keyed("common/component_templates", UTILITY_FILES)
    rows = []
    for kind, slot, hull, tier, row_id, key in UTILITY_MANIFEST:
        fields = templates[key]
        techs = prerequisite_techs(fields)
        if missing_techs(techs):
            report.exclude_row(TABLE, row_id, f"unlock tech {missing_techs(techs)} is outside the tree")
            continue
        cost = cost_of(fields, row_id)
        if cost is None:
            continue
        rows.append(utility_row(row_id, kind, slot, hull, tier, fields, techs, cost))
    return rows


def without_blocks(text: str, name: str) -> str:
    kept: list[str] = []
    cursor = 0
    for match in re.finditer(rf"\b{name}\s*=\s*\{{", text):
        if match.start() < cursor:
            continue
        depth = 1
        end = match.end()
        while depth:
            depth += {"{": 1, "}": -1}.get(text[end], 0)
            end += 1
        kept.append(text[cursor:match.start()])
        cursor = end
    kept.append(text[cursor:])
    return "".join(kept)


def parsed_sizes(keys: tuple[str, ...], relative: str = HULL_FILE) -> dict[str, Any]:
    text = without_blocks((source.INSTALL / relative).read_text(encoding="utf-8-sig"), "triggered_ship_roles")
    entries = source.cw.parse_text(text)
    variables = source.cw.collect_variables(entries, source.global_variables())
    return {key: block for key, block in source.cw.resolve_variables(entries, variables) if key in keys}


def parsed_hulls() -> dict[str, Any]:
    return {hull: parsed_sizes((hull,), HULL_SOURCES[hull])[hull] for hull in HULLS}


def STANDARD_HULL_FIELDS(hull: str) -> dict[str, Any]:  # M35
    return {"family": "standard", "reactorClass": hull, "upkeepFood": 0, "reactorMult": 0, "growthRequired": 0, "grownInto": "", "upgradeAlloys": 0, **OPEN_HULL_FIELDS}


OPEN_HULL_FIELDS: dict[str, Any] = {"upkeepEntropy": 0, "componentsAddToCost": True, "potential": triggers.TRUE}  # M43g: ember hulls pay and keep in entropy crystals, add no component cost, and wait for a crisis level


def hull_rows() -> list[dict[str, Any]]:
    blocks = parsed_hulls()
    rows = []
    for hull in HULLS:
        fields = source.named(blocks[hull])
        resources = source.named(fields["resources"])
        upkeep = source.named(resources["upkeep"])
        rows.append({
            "id": hull,
            "hp": source.scalar(fields["max_hitpoints"]),
            "evasion": source.scalar(source.named(fields["modifier"])["ship_evasion_add"]) / PERCENT,
            "speed": source.scalar(fields["max_speed"]),
            "navalSize": source.scalar(fields["size_multiplier"]),
            "disengage": source.scalar(fields.get("combat_disengage_chance"), 0),
            "buildDays": source.scalar(fields["base_buildtime"]),
            "upkeepEnergy": source.scalar(upkeep["energy"]),
            "upkeepAlloys": source.scalar(upkeep["alloys"]),
            "shipyardCapacity": source.scalar(source.named(fields["modifier"]).get("starbase_shipyard_capacity_add"), 0),
            "cost": cost_of(fields, hull) or {},
            "prerequisites": [tech_id(tech) for tech in prerequisite_techs(fields)],
            "roles": hull_roles(hull, fields),
            **STANDARD_HULL_FIELDS(hull),  # M35
            "aiFraction": tables_ship_preferences.fraction(fields),
        })
    return rows


def ember_rows() -> list[dict[str, Any]]:
    blocks = parsed_sizes(tuple(EMBER_HULLS.values()), EMBER_HULL_FILE)
    rows = []
    for hull, key in EMBER_HULLS.items():
        fields = source.named(blocks[key])
        resources = source.named(fields["resources"])
        upkeep = source.named(resources["upkeep"])
        potential = weights.compile_row_condition(fields["potential_country"], TABLE, hull, "potential")
        if potential is None:
            raise SystemExit(f"{hull}: potential_country not compiled")
        rows.append({
            "id": hull,
            "hp": source.scalar(fields["max_hitpoints"]),
            "evasion": source.scalar(source.named(fields["modifier"])["ship_evasion_add"]) / PERCENT,
            "speed": source.scalar(fields["max_speed"]),
            "navalSize": source.scalar(fields["size_multiplier"]),
            "disengage": source.scalar(fields.get("combat_disengage_chance"), 0),
            "buildDays": source.scalar(fields["base_buildtime"]),
            "upkeepEnergy": source.scalar(upkeep["energy"]),
            "upkeepAlloys": 0,
            "shipyardCapacity": 0,
            "cost": cost_of(fields, hull) or {},
            "prerequisites": [tech_id(tech) for tech in prerequisite_techs(fields)],
            "roles": hull_roles(hull, fields),
            "family": "ember",
            "reactorClass": EMBER_REACTOR_CLASS[hull],
            "upkeepFood": 0,
            "reactorMult": 0,
            "growthRequired": 0,
            "grownInto": "",
            "upgradeAlloys": 0,
            "aiFraction": tables_ship_preferences.fraction(fields),
            "upkeepEntropy": source.scalar(upkeep["entropy_crystals"]),
            "componentsAddToCost": fields.get("components_add_to_cost") != "no",
            "potential": potential,
        })
    return rows


def section_sources() -> list[tuple[str, str, str]]:
    return [(hull, relative, hull) for hull, relative in SECTION_FILES.items()] + [(hull, EMBER_SECTION_FILE, key) for hull, key in EMBER_HULLS.items()]


def section_variant(hull: str, key: str) -> str:
    return key.split("_", 3)[3].lower() if hull in EMBER_HULLS else key.split("_", 2)[2].lower()


def section_rows() -> list[dict[str, Any]]:
    rows = []
    for hull, relative, size in section_sources():
        for _, block in source.parse(relative):
            fields = source.named(block) if isinstance(block, list) else {}
            if fields.get("ship_size") != size:
                continue
            row_id = f"{hull}-{fields['fits_on_slot']}"
            if hull in LINE_HULLS or hull in EMBER_HULLS:
                row_id = f"{row_id}-{section_variant(hull, fields['key'])}"
            slots = [source.named(value)["template"] for key, value in block if key == "component_slot"]
            unsupported = [slot for slot in slots if slot not in SLOT_SIZES]
            if unsupported:
                report.exclude_row(TABLE, row_id, f"slot kinds outside the kept lines: {sorted(set(unsupported))}")
                continue
            techs = prerequisite_techs(fields)
            if missing_techs(techs):
                report.exclude_row(TABLE, row_id, f"unlock tech {missing_techs(techs)} is outside the tree")
                continue
            cost = cost_of(fields, row_id)
            if cost is None:
                continue
            rows.append({
                "id": row_id,
                "hull": hull,
                "position": fields["fits_on_slot"],
                "weapons": [SLOT_SIZES[slot] for slot in slots],
                "utility": {
                    size: source.scalar(fields.get(f"{size}_utility_slots"), 0) for size in ("small", "medium", "large", "aux")
                },
                "cost": cost,
                "prerequisites": [tech_id(tech) for tech in techs],
                "roles": role_tags(fields),
            })
    return rows


def hull_roles(hull: str, fields: dict[str, Any]) -> list[dict[str, Any]]:
    roles = [{"role": role.replace("_", "-"), "prerequisites": []} for role in fields.get("ship_roles", []) if role in SHIP_ROLES]
    for role, tech in TRIGGERED_ROLE_TECHS.items():
        if hull == "cruiser" or hull in EMBER_ROLE_HULLS or (hull == "frigate" and role == "energy_torpedoes"):
            roles.append({"role": role.replace("_", "-"), "prerequisites": [tech_id(tech)]})
    return roles


def role_hulls() -> dict[str, list[str]]:
    text = (source.INSTALL / SHIP_TRIGGER_FILE).read_text(encoding="utf-8-sig")
    found: dict[str, list[str]] = {}
    for role in BIO_COMPUTER_ROLES:
        body = re.search(rf"^ship_uses_{role}_role = \{{(.*?)\n\}}\n", text, re.S | re.M)
        if body is None:
            raise SystemExit(f"ship_uses_{role}_role not found in {SHIP_TRIGGER_FILE}")
        sizes = re.findall(r"is_ship_size = (\w+)", re.sub(r"#.*", "", body.group(1)))
        found[role] = [hull for hull in HULLS if hull in sizes] + [bio for bio, key in tables_bioships.BIO_HULLS.items() if key in sizes] + [ember for ember, key in EMBER_HULLS.items() if key in sizes]  # M35, M43g
    return found


def behavior_rules() -> dict[str, dict[str, Any]]:
    rules: dict[str, dict[str, Any]] = {}
    for name in ("00_default.txt", "01_standard_ship_behaviors.txt", "02_special_ship_behaviours.txt"):
        for key, block in source.parse(f"{BEHAVIOR_DIR}/{name}"):
            if key != "ship_behavior":
                continue
            fields = source.named(block)
            preferred = source.scalar(fields["preferred_attack_range"])
            fixed = not isinstance(preferred, str)
            rules[fields["name"]] = {
                "range": "fixed" if fixed else preferred,
                "rangeValue": preferred if fixed else 0,
                "craftRange": fields.get("range_components") == "weapon_and_strike_craft",
                "kites": fields.get("attack_move_pattern") == "maintain_distance",
            }
    return rules


def computer_row(row_id: str, role: str, tier: int, key: str, templates: dict[str, dict[str, Any]], hulls: list[str], enforce_techs: bool = True) -> dict[str, Any] | None:
    fields = templates[key]
    techs = prerequisite_techs(fields)
    if enforce_techs and missing_techs(techs):
        report.exclude_row(TABLE, row_id, f"unlock tech {missing_techs(techs)} is outside the tree")
        return None
    cost = cost_of(fields, row_id)
    if cost is None:
        return None
    behavior = behavior_rules()[fields["ship_behavior"]]
    return {
        "id": row_id,
        "role": role,
        "tier": tier,
        "hulls": hulls,
        "prerequisites": [tech_id(tech) for tech in techs],
        "cost": cost,
        "power": source.scalar(fields.get("power"), 0),
        "aiWeight": source.scalar(source.named(fields.get("ai_weight", [])).get("weight"), 0),
        "roles": role_tags(fields),
        **behavior,
        "fireRate": any_amount(fields, "ship_fire_rate_mult"),
        "evasionMult": any_amount(fields, "ship_evasion_mult"),
        "tracking": any_amount(fields, "ship_tracking_add") / PERCENT,
        "accuracy": any_amount(fields, "ship_accuracy_add") / PERCENT,
        "speed": any_amount(fields, "ship_speed_mult"),
        "rangeMult": any_amount(fields, "ship_weapon_range_mult"),
        "engagementMult": any_amount(fields, "ship_engagement_range_mult"),
        "explosiveDamage": any_amount(fields, "weapon_type_explosive_weapon_damage_mult"),
        "starbaseDamage": any_amount(fields, "ship_damage_against_starbases_mult"),
    }


def computer_rows() -> list[dict[str, Any]]:
    templates = keyed("common/component_templates", (COMPUTER_FILE,))
    hulls = role_hulls()
    standard = lambda role: [hull for hull in hulls[role] if hull not in tables_bioships.BIO_HULLS]  # M36 bio ships use the BIO_COMBAT_COMPUTER rows
    rows = [
        computer_row("computer-default", "default", 0, "COMBAT_COMPUTER_DEFAULT", templates, [hull for hull in HULLS if hull != "colossus"] + list(EMBER_HULLS)),
        computer_row("computer-colossus", "default", 0, "COMBAT_COMPUTER_COLOSSUS", templates, ["colossus"]),
    ]
    for role in COMPUTER_ROLES:
        for name, tier, suffix in COMPUTER_TIERS:
            if f"COMBAT_COMPUTER_{role.upper()}_{suffix}" not in templates:
                continue
            rows.append(computer_row(f"computer-{role}-{name}", role, tier, f"COMBAT_COMPUTER_{role.upper()}_{suffix}", templates, standard(role)))
    return [row for row in rows if row is not None]


BIO_DOCTRINE_HULLS = tuple(hull for hull in tables_bioships.BIO_HULLS if hull != "bio-titan")  # M36 set_ai_ship_roles names only the stage 1 hull of each family (06_policies_fleets_and_starbases.txt:55-58)


def doctrine_key(hull: str) -> str:
    return f"{tables_bioships.family_of(hull)}_stage_1" if hull in BIO_DOCTRINE_HULLS else hull.replace("-", "_")


def doctrine_shares(value: Any) -> list[dict[str, Any]]:
    if isinstance(value, str):
        return [{"role": value.replace("_", "-"), "share": 1}]
    split = [(key, source.scalar(amount)) for key, amount in source.pairs(value)]
    total = sum(amount for _, amount in split)
    return [{"role": key.replace("_", "-"), "share": amount / total} for key, amount in split]


def doctrine_rows() -> list[dict[str, Any]]:
    group = next(block for key, block in source.parse(DOCTRINE_FILE) if key == "fleet_doctrine")
    weights_by_option = tables_ship_preferences.doctrine_weights()
    rows = []
    for key, block in source.pairs(group):
        if key != "option":
            continue
        option = source.named(block)
        assignment = source.named(source.named(option["on_enabled"])["set_ai_ship_roles"])
        rows.append({
            "id": option["name"].removesuffix("_fleet_doctrine").replace("_", "-"),
            "weight": weights_by_option[option["name"]],
            "roles": [{"hull": hull, "shares": doctrine_shares(assignment[doctrine_key(hull)])} for hull in (*DOCTRINE_HULLS, *BIO_DOCTRINE_HULLS) if doctrine_key(hull) in assignment],
        })
    return rows


MILITARY_POWER = (
    "HEALTH_WEIGHT",
    "ARMOR_WEIGHT",
    "SHIELD_WEIGHT",
    "DAMAGE_WEIGHT",
    "SCALE",
    "EXPONENT",
    "ARMOR_PENETRATION_WEIGHT",
    "SHIELD_PENETRATION_WEIGHT",
    "HULL_DAMAGE_WEIGHT",
    "ARMOR_DAMAGE_WEIGHT",
    "SHIELD_DAMAGE_WEIGHT",
    "TRACKING_WEIGHT",
    "RANGE_DIV",
    "MISSILE_MULT",
    "PD_MULT",
)


def military_power() -> dict[str, Any]:
    return {output.camel(name): source.define(f"MILITARY_POWER_{name}") for name in MILITARY_POWER} | {"maxEvasion": source.define("SHIP_MAX_EVASION")}


def combat_constants() -> dict[str, Any]:
    return {
        "disengageBaseChance": source.define("SHIP_DISENGAGE_BASE_CHANCE"),
        "disengageMaxChance": source.define("SHIP_DISENGAGE_MAX_CHANCE"),
        "disengageHealthThreshold": source.define("SHIP_DISENGAGE_HEALTH_THRESHOLD"),
        "disengageFriendlyMult": source.define("SHIP_DISENGAGE_FRIENDLY_TERRITORY_MULT"),
    }


CIVILIAN_SIZES = {"survey": "science", "construction": "constructor", "colony": "colonizer", "transport": "transport"}
DRIVE_KEYS = ("HYPER_DRIVE_1", "HYPER_DRIVE_2", "HYPER_DRIVE_3", "JUMP_DRIVE_1", "PSI_JUMP_DRIVE_1")  # M46g: 00_utilities_drives.txt:263


def civilian_costs(fields: list[Any], kind: str) -> list[dict[str, Any]]:  # ship_sizes/00_ship_sizes.txt 743-1000: every `cost` block pays when its `from` scope holds
    resources = next(value for key, value in fields if key == "resources")
    rows = []
    for key, block in resources:
        if key != "cost":
            continue
        amounts = {name: amount for name, amount in block if name not in ("trigger", "mult")}
        trigger = next((value for name, value in block if name == "trigger"), None)
        scope = next((value for name, value in trigger if name == "from"), None) if trigger is not None else None
        with triggers.tech_mode():
            condition, unknown = triggers.compile_condition(civilian_scope(scope)) if scope is not None else (triggers.TRUE, None)
        if condition is None:
            raise SystemExit(f"{kind}: cost trigger not compiled: {unknown}")
        multiplier = source.scalar(next((value for name, value in block if name == "mult"), "1"))
        for name, amount in amounts.items():
            rows.append({"resource": renames.resource(name), "amount": source.scalar(amount), "mult": multiplier, "when": condition})
    return rows


def civilian_scope(entries: Any) -> Any:
    cleaned = []
    for item in entries:
        key, child = item
        if key == "is_virtual_empire":
            cleaned.append(source.cw.Entry("always", "no" if child == "yes" else "yes", source.cw.op_of(item)))
        elif key == "is_robot_empire":
            robot = [source.cw.Entry("OR", [source.cw.Entry("species_archetype", "MACHINE", "="), source.cw.Entry("species_archetype", "ROBOT", "=")], "=")]
            cleaned.append(robot[0] if child == "yes" else source.cw.Entry("NOT", robot, "="))
        elif isinstance(child, list):
            cleaned.append(source.cw.Entry(key, civilian_scope(child), source.cw.op_of(item)))
        else:
            cleaned.append(item)
    return triggers.without_absent_flags(cleaned)


def civilian_rows() -> list[dict[str, Any]]:
    blocks = parsed_sizes(tuple(CIVILIAN_SIZES.values()))
    rows = []
    for kind, size in CIVILIAN_SIZES.items():
        fields = source.named(blocks[size])
        if kind == "transport":
            rows.append({"id": kind, "speed": source.scalar(fields["max_speed"]), "buildDays": 0, "upkeepEnergy": 0, "upkeepAlloys": 0, "costs": []})
            continue
        upkeep = source.named(source.named(fields["resources"])["upkeep"])
        rows.append({
            "id": kind,
            "speed": source.scalar(fields["max_speed"]),
            "buildDays": source.scalar(fields["base_buildtime"]),
            "upkeepEnergy": source.scalar(upkeep["energy"]),
            "upkeepAlloys": source.scalar(upkeep["alloys"]),
            "costs": civilian_costs(blocks[size], kind),
        })
    return rows


def drive_rows() -> list[dict[str, Any]]:
    templates = keyed("common/component_templates", ("00_utilities_drives.txt",))
    rows = []
    for key in DRIVE_KEYS:
        fields = templates[key]
        techs = prerequisite_techs(fields)
        rows.append({"id": key.lower().replace("_", "-"), "prerequisites": [tech_id(tech) for tech in techs], "windup": any_amount(fields, "ship_windup_mult")})
    return rows


BYPASS_KINDS = {"gateway": "gateway", "wormhole": "wormhole", "lgate": "lgate", "relay_bypass": "relay", "quantum_catapult": "catapult", "shroud_tunnel": "tunnel", "entropy_wormhole": "entropy"}


def bypass_windups() -> dict[str, float]:
    rows = {key: source.named(value) for key, value in source.parse("common/bypass/00_bypasses.txt") if key in BYPASS_KINDS}
    return {kind: source.scalar(rows[key]["windup_time"]) for key, kind in BYPASS_KINDS.items()}


def movement_constants() -> dict[str, Any]:
    return {
        "speedScale": source.define("SHIP_SPEED_SCALE"),
        "hyperlaneWindupDays": source.define("HYPERLANE_WINDUP") / MICRO_UPDATES_PER_DAY,
        "hyperlaneWinddownDays": source.define("HYPERLANE_WINDDOWN") / MICRO_UPDATES_PER_DAY,
        "laneUnitsPerDay": source.define("HYPERDRIVE_INTERSTELLAR_TRAVEL_SPEED") * MICRO_UPDATES_PER_DAY,
        "jumpWindupDays": source.define("JUMP_DRIVE_WINDUP"),
        "surveyBaseTime": source.define("BASE_SURVEY_TIME"),
        "surveySpeedMult": source.define("SCIENCE_SHIP_SURVEY_SPEED_MULT"),
        "bypassWindupDays": bypass_windups(),
        "starbaseOrbitDistance": source.define("STARBASE_ORBIT_DISTANCE"),
    }


def extract_ships() -> dict[str, Any]:
    return {
        "civilians": civilian_rows(),
        "drives": drive_rows(),
        "movement": [movement_constants()],
        "doctrines": doctrine_rows(),
        "weaponPreferences": tables_ship_preferences.weapon_rows(),
        "defensePreferences": tables_ship_preferences.defense_rows(),
        "computers": computer_rows(),
        "hulls": hull_rows() + tables_bioships.hull_rows() + ember_rows(),  # M35, M43g
        "sections": sorted(section_rows() + tables_bioships.section_rows(), key=lambda row: row["id"]),
        "weapons": weapon_rows(),
        "craft": craft_rows(),
        "utilities": utility_rows(),
        "auras": aura_rows(),
        "constants": [combat_constants()],
        "militaryPower": [military_power()],
    }
