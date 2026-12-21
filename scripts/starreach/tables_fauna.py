from __future__ import annotations

import csv
from functools import lru_cache
from typing import Any

import renames
import source
import tables_actors

HOSTILE_FILE = "common/solar_system_initializers/hostile_system_initializers.txt"
EFFECT_FILE = "common/scripted_effects/leviathan_scripted_effects.txt"
RESPAWN_EVENT_FILE = "events/galactic_features_events.txt"
RESPAWN_EVENT = "galactic_features.362"
COUNTRY_FILE = "common/country_types/00_country_types.txt"
GRAND_ARCHIVE_COUNTRY_FILE = "common/country_types/06_country_types_grand_archive.txt"  # M39b
DESIGN_DIR = "common/global_ship_designs"
COMPONENT_DIR = "common/component_templates"
WEAPON_CSV = "common/component_templates/weapon_components.csv"
RESOURCE_CLUSTER_PREFIX = "resource_cluster_"
FAUNA_COUNTRIES = ("tiyanki", "tiyanki_garrison", "amoeba", "amoeba_garrison", "amoeba_borderless", "crystal", "cloud", "drone", "voidworms", "cutholoids", "frenzied_voidworms", "dummy_miners", "unplugged_assimilator", "guardian_opus_sentinel")  # M39b adds the Grand Archive fauna, M45b the Unplugged machine legacy
ACTOR_OF_COUNTRY = {"tiyanki": "tiyanki", "tiyanki_garrison": "tiyanki", "amoeba": "amoeba", "amoeba_garrison": "amoeba", "amoeba_borderless": "amoeba", "crystal": "crystal", "cloud": "cloud", "drone": "drone", "voidworms": "voidworms", "cutholoids": "cutholoids", "frenzied_voidworms": "frenzied-voidworms", "dummy_miners": "lusus-miners", "unplugged_assimilator": "assimilator", "guardian_opus_sentinel": "opus-sentinel"}
MINING_STATION = "mining-station"  # M43d: ship_sizes/00_ship_sizes.txt:1694 mining_station; the Lusus station (events/infernals_1_events.txt:1949-1952 create_mining_station) is the engine station of that size
UNPLUGGED_COUNTRY_FILE = "common/country_types/07_country_types_unplugged.txt"  # M45b
COUNTRY_TYPE_OF = {"unplugged_assimilator": "faction"}  # M45b: create_country type = faction (01_start_of_game_effects.txt:4826-4830)
UNPLUGGED_DESIGNS = ("unplugged-machine-legacy-corvette", "unplugged-machine-legacy-destroyer", "unplugged-machine-legacy-cruiser", "unplugged-machine-legacy-battleship", "opus-sentinel")  # M45b: global_ship_designs/unplugged_ship_designs.txt 5, 47, 116, 217, 326
OPUS_SENTINEL = {"design": "opus-sentinel", "hull": 4, "armor": 2, "shield": 1}  # M45b: static_modifiers/23_static_modifiers_unplugged.txt:6-11 unplugged_opus_sentinel (ship_hull_mult 4, ship_armor_mult 2, ship_shield_mult 1), added to the sentinel country with days = -1
VOIDWORM_DESIGNS = ("voidworms-nymph", "voidworms-juvenile", "voidworms-mature", "voidworms-troika", "voidworms-starbase", "cutholoids-hatchling", "cutholoids-juvenile", "cutholoids", "frenzied-voidworms-nymph", "frenzied-voidworms-juvenile", "frenzied-voidworms-mature")  # M39b: global_ship_designs/grand_archive_designs.txt 33, 65, 101, 142, 214, 446, 484, 521, 267, 319, 379
GENERIC_FLAGS = ("hostile_system", "space_critter_system", "space_ecology_system")
SKIPPED_TEMPLATES = ("hostile_init_18",)
MAIN_ARMOR_KEYS = ("ship_armor_add", "ship_hull_add")
TICKS_PER_DAY = 10
WEEKS_PER_MONTH = 30 / 7
DAYS_PER_YEAR = 360

# Documented engine rules (everything else comes from the files):
# empireClusterJumps: home_system_partitions max_systems 15 / min_systems 8 (map/setup_scenarios/huge.txt) is about a ball of 2 jumps at the
#   generated lane density; `has_star_flag = empire_cluster` (hostile_system_initializers.txt usage_odds) is zeroed inside it.
# wanderMaxJumps: cluster_radius 150 (huge.txt) over a typical lane length of 25 units (half max_hyperlane_distance 50) is 6 hops; the files'
#   SPACE_MONSTER_WANDER_FACTOR (defines 00_defines.txt) scales that range, so a wanderer stays within 0.75 * 8 = 6 hops of its spawn system.
# engageMult: reuses AI_INVASION_POWER_RATIO (1.5, src/model/starreach/ai/war/campaign), the model's existing margin before the AI starts a fight.
# salvageShare: killers rarely recover a whole wreck, so half of the ship's salvage cost block (ship_sizes `resources` cost) is paid in energy.
# unobservedRange: `intel_level > low` (events galactic_features.362) needs a country with sensor intel; the model has no intel levels, so an
#   empire "observes" a system when it has surveyed it.
DOCUMENTED = {
    "empireClusterJumps": 2,
    "wanderMaxJumps": 8,
    "engageMult": 1.5,
    "salvageShare": 0.5,
    "resourceClusterCount": 6,
}
# Event constants, an4_events.txt (lines in 4.6.2): drones.100 count = 2 (27) max_jumps = 6 (54) wait 20 random 10 (queue_actions), drones.106 spawns 6 drones
# (about line 196); drones.120 sends the aggressive variant (10 mining, 8 combat, 6 destroyers, line 244); drones.200 requires crystals_split <= 20 (527),
# max_jumps = 5 (567), drones.206 creates 9 small blue crystal ships (line 660). on_decade_pulse (00_on_actions.txt line 296) runs all of them.
EVENT_CONSTANTS = {
    "decadeDays": 10 * DAYS_PER_YEAR,
    "expansionsPerPulse": 2,
    "expansionMaxJumps": 6,
    "expansionWaitDays": 20,
    "expansionWaitRandomDays": 10,
    "splitMax": 20,
    "splitMaxJumps": 5,
    "shardlings": 9,
}
EXPANSION_FLEETS = {
    "mining": [("ancient-mining-drone", 6)],
    "aggressive": [("ancient-mining-drone", 10), ("ancient-combat-drone", 8), ("ancient-destroyer", 6)],
}
SHARDLING = ("small-crystal-entity-blue", EVENT_CONSTANTS["shardlings"])


@lru_cache(maxsize=1)
def weapon_stats() -> dict[str, dict[str, float]]:
    text = (source.INSTALL / WEAPON_CSV).read_text(encoding="utf-8-sig")
    lines = [line for line in text.splitlines() if line and not line.startswith("#")]
    reader = csv.DictReader(lines, delimiter=";")
    return {row["key"]: {name: float(value) for name, value in row.items() if name != "key" and value not in (None, "")} for row in reader}


@lru_cache(maxsize=1)
def component_blocks() -> dict[str, Any]:
    found: dict[str, Any] = {}
    for key, block in source.parse_many(COMPONENT_DIR):
        if isinstance(block, list) and key.endswith("component_template"):
            fields = source.named(block)
            if "key" in fields:
                found.setdefault(fields["key"], block)
    return found


@lru_cache(maxsize=1)
def design_blocks() -> dict[str, Any]:
    found: dict[str, Any] = {}
    for key, block in source.parse_many(DESIGN_DIR):
        if key == "ship_design" and isinstance(block, list):
            name = source.named(block).get("name")
            if isinstance(name, str):
                found.setdefault(design_id(name), block)
    return found


def design_id(name: str) -> str:
    return renames.generic(name.lower().removeprefix("name_"))


def design_components(block: Any) -> list[str]:
    return [source.named(value)["template"] for key, value in source.pairs(source.named(block)["section"]) if key == "component" and "template" in source.named(value)]


def weapon_damage(template: str) -> float:
    row = weapon_stats().get(template)
    if row is None:
        return 0
    return (row["min_damage"] + row["max_damage"]) / 2 / row["cooldown"]


def component_modifier(template: str, key: str) -> float:
    block = component_blocks().get(template)
    if block is None:
        return 0
    modifier = source.named(source.named(block).get("modifier", []))
    return source.scalar(modifier.get(key), 0)


def design_stats(name: str) -> dict[str, float]:
    block = design_blocks()[name]
    templates = design_components(block)
    damage = sum(weapon_damage(template) for template in templates)
    for template in templates:
        fields = source.named(component_blocks().get(template, []))
        if "launch_time" in fields and "damage" in fields:
            damage_range = source.named(fields["damage"])
            average = (source.scalar(damage_range["min"]) + source.scalar(damage_range["max"])) / 2
            damage += source.scalar(fields["count"]) * average / (source.scalar(fields["cooldown"]) * TICKS_PER_DAY)
    return {
        "damage": round(damage, 4),
        "armorAdd": sum(component_modifier(template, "ship_armor_add") for template in templates),
        "hullAdd": sum(component_modifier(template, "ship_hull_add") for template in templates),
    }


@lru_cache(maxsize=1)
def effect_blocks() -> dict[str, Any]:
    return {key: block for key, block in source.parse(EFFECT_FILE) if isinstance(block, list)}


def owner_country(raw: str) -> str:
    target = raw.removeprefix("event_target:").removesuffix("_country")
    return target if target in FAUNA_COUNTRIES else ""


def ships_of(effect: Any) -> dict[str, float]:
    found: dict[str, float] = {}

    def walk(entries: Any, multiplier: float) -> None:
        for key, value in source.pairs(entries):
            if key == "create_ship":
                design = design_id(source.named(value).get("design", ""))
                found[design] = found.get(design, 0) + multiplier
            elif key == "while":
                count = source.scalar(source.named(value).get("count", "1"))
                walk(value, multiplier * (count if isinstance(count, (int, float)) else 1))
            elif isinstance(value, list):
                walk(value, multiplier)

    walk(effect, 1)
    return found


def fleet_of(block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    effect = fields.get("effect", [])
    owner = owner_country(source.named(effect).get("set_owner", ""))
    ships = ships_of(effect)
    if owner == "" or not ships:
        return None
    garrison = source.named(fields.get("settings", [])).get("garrison") == "yes" or "is_garrison_fleet" in str(source.named(effect).get("set_fleet_flag", ""))
    return {"country": owner, "garrison": garrison, "ships": [{"design": design, "count": count} for design, count in sorted(ships.items())]}


def collect(entries: Any, draws: list[list[dict[str, Any]]]) -> None:
    for key, value in source.pairs(entries):
        if key == "create_fleet":
            fleet = fleet_of(value)
            if fleet is not None:
                draws.append([{"weight": 1, "fleets": [fleet]}])
        elif key == "random_list":
            choices = []
            for weight, sub in source.pairs(value):
                inner: list[list[dict[str, Any]]] = []
                collect(sub, inner)
                choices.append({"weight": source.scalar(weight), "fleets": [choice["fleets"][0] for draw in inner for choice in draw]})
            draws.append(choices)
        elif key in effect_blocks() and value == "yes":
            collect(effect_blocks()[key], draws)
        elif isinstance(value, list):
            collect(value, draws)


def collect_init_effects(entries: Any, draws: list[list[dict[str, Any]]]) -> None:
    for key, value in source.pairs(entries):
        if key == "init_effect":
            collect(value, draws)
        elif isinstance(value, list):
            collect_init_effects(value, draws)


def template_flags(block: Any) -> list[str]:
    return [flag for flag in source.named(block).get("flags", []) if isinstance(flag, str)]


def cluster_of(block: Any) -> tuple[int, float]:
    for key, value in source.pairs(source.named(block).get("usage_odds", [])):
        if key != "modifier":
            continue
        fields = source.named(value)
        cluster = source.named(fields.get("NOT", [])).get("is_in_cluster", "")
        if cluster.startswith(RESOURCE_CLUSTER_PREFIX):
            return int(cluster.removeprefix(RESOURCE_CLUSTER_PREFIX)), source.scalar(fields.get("factor"))
    return -1, 1


def template_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(HOSTILE_FILE):
        if not isinstance(block, list) or source.named(block).get("usage") != "misc_system_init" or key in SKIPPED_TEMPLATES:
            continue
        draws: list[list[dict[str, Any]]] = []
        collect_init_effects(block, draws)
        if not draws:
            continue
        row_id = key.replace("_init_", "-").replace("_", "-")
        cluster, outside = cluster_of(block)
        flags = [flag for flag in template_flags(block) if flag not in GENERIC_FLAGS]
        rows.append({
            "id": row_id if row_id.startswith("hostile") else f"hostile-{row_id}",
            "base": source.scalar(source.named(source.named(block)["usage_odds"]).get("base")),
            "cluster": cluster,
            "outsideClusterFactor": outside,
            "maxInstances": source.scalar(source.named(block).get("max_instances"), 0),
            "flags": flags,
            "draws": [{"choices": draw} for draw in draws],
        })
    return rows


def respawn_rows() -> list[dict[str, Any]]:
    event = next(block for key, block in source.parse(RESPAWN_EVENT_FILE) if key == "event" and source.named(block).get("id") == RESPAWN_EVENT)
    rows = []
    for key, block in source.named(event)["immediate"]:
        if key != "random_system":
            continue
        flag = next((value for name, value in source.pairs(source.named(block)["limit"]) if name == "has_star_flag"), None)
        draws: list[list[dict[str, Any]]] = []
        collect([(name, value) for name, value in source.pairs(block) if name != "limit"], draws)
        if flag is not None and draws:
            rows.append({"flag": flag, "fleets": [choice["fleets"][0] for draw in draws for choice in draw]})
    return rows


def country_rows() -> list[dict[str, Any]]:
    blocks = {key: block for key, block in source.parse(COUNTRY_FILE) if isinstance(block, list)}
    blocks.update({key: block for key, block in source.parse(GRAND_ARCHIVE_COUNTRY_FILE) if isinstance(block, list)})  # M39b
    blocks.update({key: block for key, block in source.parse(UNPLUGGED_COUNTRY_FILE) if isinstance(block, list)})  # M45b
    rows = []
    for key in FAUNA_COUNTRIES:
        fields = source.named(blocks[COUNTRY_TYPE_OF.get(key, key)])
        ai = source.named(fields["ai"])
        rows.append({
            "id": key,
            "actor": ACTOR_OF_COUNTRY[key],
            "hostile": source.named(fields["faction"])["hostile"] == "yes",
            "wanders": ai["enabled"] == "yes",
            "avoidsEnemies": ai.get("avoid_enemies") == "yes",
        })
    return rows


def class_rows(designs: list[str]) -> list[dict[str, Any]]:
    sizes = tables_actors.all_blocks(tables_actors.SHIP_SIZE_DIR)
    names = {**tables_actors.design_ship_sizes(), MINING_STATION: "mining_station"}
    rows = []
    for design in sorted(designs):
        size_key = names[design]
        base = tables_actors.ship_class_row(design, "fauna", sizes[size_key])
        modifier = source.named(source.named(sizes[size_key]).get("modifier", []))
        stats = {"damage": 0, "armorAdd": 0, "hullAdd": 0} if design == MINING_STATION else design_stats(design)
        base["hp"] += stats["hullAdd"]
        base["armorAdd"] += stats["armorAdd"]
        base["shieldAdd"] = source.scalar(modifier.get("ship_shield_add"), 0)
        base["shieldRegenAdd"] = source.scalar(modifier.get("ship_shield_regen_add_static"), 0)
        base["damage"] = stats["damage"]
        base["salvageEnergy"] = salvage_energy(sizes[size_key])
        if design == OPUS_SENTINEL["design"]:  # M45b
            base["hp"] *= 1 + OPUS_SENTINEL["hull"]
            base["armorAdd"] *= 1 + OPUS_SENTINEL["armor"]
            base["shieldAdd"] *= 1 + OPUS_SENTINEL["shield"]
        rows.append(base)
    return rows


def salvage_energy(block: Any) -> float:
    resources = source.named(block).get("resources", [])
    cost = source.named(source.named(resources).get("cost", []))
    return source.scalar(cost.get("energy"), 0)


def used_designs(templates: list[dict[str, Any]], respawns: list[dict[str, Any]]) -> set[str]:
    found = {design for _, fleets in EXPANSION_FLEETS.items() for design, _ in fleets} | {SHARDLING[0]} | set(VOIDWORM_DESIGNS) | set(UNPLUGGED_DESIGNS) | {MINING_STATION}  # M39b, M45b, M43d
    for row in templates:
        for draw in row["draws"]:
            for choice in draw["choices"]:
                found |= {ship["design"] for fleet in choice["fleets"] for ship in fleet["ships"]}
    for row in respawns:
        found |= {ship["design"] for fleet in row["fleets"] for ship in fleet["ships"]}
    return found


def extract_fauna() -> dict[str, Any]:
    templates = template_rows()
    respawns = respawn_rows()
    constants = {
        "moveChancePercent": source.define("SPACE_MONSTER_MOVE_CHANCE"),
        "wanderFactor": source.define("SPACE_MONSTER_WANDER_FACTOR"),
        "weeksPerMonth": WEEKS_PER_MONTH,
        "clusterRadius": source.scalar(source.named(source.parse("map/setup_scenarios/huge.txt")[0][1]).get("cluster_radius")),
        "clusterDistanceFromCore": source.scalar(source.named(source.parse("map/setup_scenarios/huge.txt")[0][1]).get("cluster_distance_from_core")),
        **DOCUMENTED,
        **EVENT_CONSTANTS,
    }
    return {
        "countries": country_rows(),
        "shipClasses": class_rows(list(used_designs(templates, respawns))),
        "templates": templates,
        "respawns": respawns,
        "expansionFleets": [{"id": key, "ships": [{"design": design, "count": count} for design, count in ships]} for key, ships in EXPANSION_FLEETS.items()],
        "shardling": [{"design": SHARDLING[0], "count": SHARDLING[1]}],
        "constants": [constants],
    }
