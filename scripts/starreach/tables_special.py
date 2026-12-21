from __future__ import annotations

import os
import re
from functools import lru_cache
from typing import Any

import inline  # M39b
import output
import renames
import report
import source
import tables_actors
import tables_deposits
import tables_fauna
import tables_galaxy
import tables_megastructures
import triggers

TABLE = "special-systems"
DIR = "common/solar_system_initializers/"
FILES = {
    "special_system_initializers": "special",
    "unique_system_initializers": "unique",
    "utopia_initializers": "utopia",
    "federations_initializers": "federation",
    "central_crystal_initializers": "central-crystal",
    "distant_stars_initializers": "distant-stars",  # M25
    "ancient_relics_initializers": "ancient-relics",  # M29b
    "zroni_legacy_initializers": "zroni",
    "infernals_system_initializers": "infernals",  # M43
}
NAMES = {
    "special_init_06": "zanaam-guardians",
    "special_init_07": "crystal-shards",
    "ai_system_1": "ai-system",
    "intercepting_history_system_initializer_01": "intercepting-history-1",
    "intercepting_history_system_initializer_02": "intercepting-history-2",
    "relentless_pursuit_system_initializer_01": "relentless-pursuit-1",
    "relentless_pursuit_system_initializer_02": "relentless-pursuit-2",
    "mega_shipyard_init_01": "mega-shipyard",
    "dyson_sphere_init_01": "dyson-sphere-ruins",
    "science_nexus_init_01": "science-nexus-ruins",
    "sentry_array_init_01": "sentry-array-ruins",
    "ring_world_init_01": "ring-world-ruins",
    "central_crystal_init_01": "central-crystal",
    "distantstars_init_00": "lgate-node",  # M25
    "distantstars_init_06": "lgate-guaranteed",
    "distantstars_init_01": "lcluster-1",
    "distantstars_init_02": "lcluster-2",
    "distantstars_init_03": "lcluster-3",
    "distantstars_init_04": "lcluster-4",
    "distantstars_init_05": "lcluster-5",
    "distantstars_init_01b": "lcluster-1b",
    "distantstars_init_02b": "lcluster-2b",
    "distantstars_init_03b": "lcluster-3b",
    "distantstars_init_04b": "lcluster-4b",
    "origin_unplugged_machine_legacy_core_system_init": "legacy-core",  # M45b
    "origin_unplugged_machine_legacy_periphery_system_init": "legacy-periphery",
    "unplugged_machine_legacy_tomb_1_system_init": "legacy-tomb-1",
    "unplugged_machine_legacy_tomb_2_system_init": "legacy-tomb-2",
    "unplugged_machine_legacy_tomb_3_system_init": "legacy-tomb-3",
    "unplugged_machine_legacy_tomb_4_system_init": "legacy-tomb-4",
    "new_bratulla_initializer": "new-bratulla",
}
BUILT = {"special_init_01", "special_init_08", "special_init_09"}
SCRIPT_PLACED = {"ratling_1_2", "ratling_1_3"}  # M25: neighbor systems of ratling_1_1 (distant_stars_initializers.txt 3145-3153)
EXCLUDED = {
    "vechtar_zavonia_system": "usage_odds 0: created by the generation ship chain (distant_stars_events_2.txt 684-860)",  # M25
    "star_crazy_fallback_system": "usage_odds 0: fallback for the star crazy event distar.1070 (distant_stars_initializers.txt 4955)",  # M25

    "chrysanthemum_tomb_system": "nomad-only system (usage_odds 0, placed by nomads_events_1.txt; M37)",
    "hyacinth_system": "usage_odds absent, placed by an event (country_events_1.txt) around the Vela system; no random usage",
    "ai_system_1": "no usage and no reference in the 4.6.2 files",
    "surveillance_supercomputer_system": "sealed system with no hyperlane (usage_odds 0; has_star_flag sealed_system rules in scripted_effects 4321-4363); reached only by script",
    "the_chosen_home_initializer": "First Contact story system, usage_odds 0 (placed by first_contact_dlc_events.txt; M23)",
    "the_chosen_resources_initializer": "First Contact story system (M23)",
    "the_chosen_resources_initializer2": "First Contact story system (M23)",
    "the_chosen_gate_initializer": "First Contact story system (M23)",
    "the_chosen_escapee_initializer": "First Contact story system (M23)",
    "metal_planet_system_initializer": "usage_odds factor 0 without has_cosmic_storms_dlc (Cosmic Storms excluded by user decision)",
    "previously_terraformed_planet_system_initializer": "usage_odds factor 0 without has_cosmic_storms_dlc (Cosmic Storms excluded)",
    "collided_planet_system_initializer": "usage_odds factor 0 without has_cosmic_storms_dlc (Cosmic Storms excluded)",
    "wooden_planet_system_initializer": "usage_odds factor 0 without has_cosmic_storms_dlc (Cosmic Storms excluded)",
    "intercepting_history_system_initializer_01": "usage_odds 0, placed by origin_events_2.txt (Federations origin event chains; M34)",
    "intercepting_history_system_initializer_02": "usage_odds 0, placed by origin_events_2.txt (M34)",
    "relentless_pursuit_system_initializer_01": "usage_odds 0, placed by origin_events_2.txt (M34)",
    "relentless_pursuit_system_initializer_02": "usage_odds 0, placed by origin_events_2.txt (M34)",
    "void_dweller_system": "origin start system (usage = origin; M18 void dwellers)",
    "sol_system_void_dweller_system": "origin start system (usage = origin; M18)",
    "lost_colony_1": "origin start system (lost colony; M34)",
    "lost_colony_neighbor_t1": "origin start system (lost colony; M34)",
    "lost_colony_neighbor_t1_first_colony": "origin start system (lost colony; M34)",
    "lost_colony_neighbor_t2_second_colony": "origin start system (lost colony; M34)",
    "scion_fallen_1": "scion origin system created by origin_events_1.txt (M34)",
    "scion_fallen_2": "scion origin system created by origin_events_1.txt (M34)",
    "shattered_ring_start": "origin start system (usage = origin); built as an origin template by origin_rows",
    "fear_of_the_dark_system": "origin start system (usage = origin); built as an origin template by origin_rows",
    "central_crystal_init_01": "placed only when a player with the void dweller origin exists (central_crystal_events.txt 11-24, one percent; M18)",
    "guardians_artist_init_01": "enclave seat (ENCLAVES.place)",
    "guardians_artist_init_02": "enclave seat (ENCLAVES.place)",
    "guardians_artist_init_03": "enclave seat (ENCLAVES.place)",
    "guardians_curator_init_01": "enclave seat (ENCLAVES.place)",
    "guardians_curator_init_02": "enclave seat (ENCLAVES.place)",
    "guardians_curator_init_03": "enclave seat (ENCLAVES.place)",
    "guardians_trader_init_01": "enclave seat (ENCLAVES.place)",
    "guardians_trader_init_02": "enclave seat (ENCLAVES.place)",
    "guardians_trader_init_03": "enclave seat (ENCLAVES.place)",
    "red_giant_start": "origin start system (usage = origin); built as an origin template",
    "cosmic_dawn_start": "origin start system (usage = origin); built as an origin template",
    "red_giant_lusus": "usage_odds 0: the Lusus system of the red giant origin chain (infernals_1_events.txt), created by event; NOT BUILT, needs approval (M43)",
    "hyperthermia_system": "usage_odds 0: created by spawn_hyperthermia_systems (RUNTIME_SYSTEMS, M43e)",
    "neighbor_t1_first_inf_colony": "neighbor template of the infernal origins (no usage); built as a neighbour template (tables_galaxy.INFERNAL_NEIGHBOR)",
}
ORIGIN_STARTS = {  # ORIGINS24: origin home systems built with body ops, ruins and flags
    "shattered_ring_start": ("federations_initializers", "origin-shattered-ring"),
    "fear_of_the_dark_system": ("first_contact_initializers", "origin-fear-of-the-dark"),
    "origin_unplugged_starting_system_init": ("unplugged_initializers", "origin-unplugged"),  # M45b: its init_effects (ruined district, flags, battlefield) are body ops
}
ORIGIN_STAR_DEPOSITS = {"shattered_ring_start": ["energy-10"]}  # 01_start_of_game_effects.txt 2541: shattered ring and machine origins set_deposit d_energy_10 on the capital star
ORIGIN_GROUP = "origin"
RUNTIME_GROUP = "runtime"
RUNTIME_SYSTEMS = {  # world-change: initializers an event spawns with spawn_system; templates only (no spawns row), built by WORLD_SYSTEMS.spawn
    "frenzied_voidworms_system": "grand_archive_initializers",  # events/origin_events_grand_archive.txt 1279
    "origin_unplugged_machine_legacy_core_system_init": "unplugged_initializers",  # M45b: 01_start_of_game_effects.txt:4925-4961
    "origin_unplugged_machine_legacy_periphery_system_init": "unplugged_initializers",  # M45b: 01_start_of_game_effects.txt:4965-5001
    "unplugged_machine_legacy_tomb_1_system_init": "unplugged_initializers",  # M45b: unplugged_effects.txt:46-84
    "unplugged_machine_legacy_tomb_2_system_init": "unplugged_initializers",
    "unplugged_machine_legacy_tomb_3_system_init": "unplugged_initializers",
    "unplugged_machine_legacy_tomb_4_system_init": "unplugged_initializers",
    "red_giant_lusus": "infernals_system_initializers",  # M43d: events/infernals_1_events.txt:1940-1944 spawn_system at the third triangulation
    "hyperthermia_system": "infernals_system_initializers",  # M43e: infernals_effects.txt:3-113 spawn_hyperthermia_systems, six core systems
    "new_bratulla_initializer": "extreme_frontiers_initializers",  # M45b: extreme_frontiers_scripted_effects.txt:237-250
}
VOIDWORM_FILE = "grand_archive_initializers"  # M39b
VOIDWORM_SCRIPT = "grand_archive/voidworms_system_planet_initializer"  # M39b: shared planet and nest body of the five nest systems (grand_archive_initializers.txt 2-47)
VOIDWORM_SIZES = ("tiny", "small", "medium", "large", "huge")  # M39b
VOIDWORM_GALAXY_SIZE = "huge"  # M39b: the model's only scenario is map/setup_scenarios/huge.txt, so galaxy_size = huge in script_values/05_script_values_grand_archive.txt 105-145
VOIDWORM_MIN_GALAXY = {"tiny": 0, "small": 1, "medium": 2, "large": 3, "huge": 4}  # M39b: voidworms_<size>_spawn_chance is 90000 from that galaxy size up (script_values 105-145), 0 below
GALAXY_ORDER = ("tiny", "small", "medium", "large", "huge")
HIDDEN_BODY_FLAG = "delete_me_planet"
EXTRA_DESIGNS = ("stellarite", "dimensional-horror", "hive-asteroid", "spectral-wraith-650thz")
RESOURCE_CLUSTER = re.compile(r"resource_cluster_(\d+)")
XENOPHOBE_FALLEN = "fallen-insular"  # fallen_empire_4 (00_fallen_empire.txt 223) carries ethic_fanatic_xenophobe
TARGET_KEYS = ("save_global_event_target_as", "save_event_target_as")
RUIN_TYPES = ("dyson_sphere_ruined", "think_tank_ruined", "spy_orb_ruined", "ring_world_ruined", "mega_shipyard_ruined")


def slug(key: str) -> str:
    if key in NAMES:
        return NAMES[key]
    unique = re.fullmatch(r"unique_system_initializer_0(\d)", key)
    if unique:
        return f"unique-{unique.group(1)}"
    name = key
    for suffix in ("_system_initializer_01", "_initializer_01", "_system_initializer", "_initializer", "_system", "_init_01"):
        if name.endswith(suffix) and len(name) > len(suffix):
            name = name[: -len(suffix)]
            break
    return name.replace("_init_", "-").replace("_", "-")


@lru_cache(maxsize=1)
def anomaly_levels() -> dict[str, int]:
    levels: dict[str, int] = {}
    for key, block in source.parse_many("common/anomalies"):
        if isinstance(block, list) and "level" in source.named(block):
            levels[key] = source.scalar(source.named(block)["level"])
    return levels


def effect_walk(effect: Any, ops: dict[str, Any]) -> None:
    for key, value in source.pairs(effect):
        if key == "clear_deposits":
            ops["clearDeposits"] = True
        elif key in ("add_deposit", "set_deposit") and isinstance(value, str):
            if key == "set_deposit":
                ops["clearDeposits"] = True
                ops["deposits"] = []
            if value == "random":
                ops["randomDeposits"] += 1
            else:
                ops["deposits"].append(tables_deposits.deposit_id(value))
        elif key == "set_planet_flag" and isinstance(value, str):
            ops["flags"].append(value)
        elif key == "add_modifier" and isinstance(value, list):
            name = source.named(value).get("modifier")
            if isinstance(name, str):
                ops["modifiers"].append(name)
        elif key == "add_anomaly" and isinstance(value, list):
            category = source.named(value).get("category")
            if isinstance(category, str):
                ops["anomaly"] = category
        elif key == "prevent_anomaly":
            ops["noAnomaly"] = True
        elif key in TARGET_KEYS and isinstance(value, str) and not ops["target"]:
            ops["target"] = value
        elif key == "add_blocker" and isinstance(value, list):  # M45b
            kind = source.named(value).get("type")
            if isinstance(kind, str):
                ops["deposits"].append(tables_deposits.deposit_id(kind))
        elif key in ("if", "else", "else_if") and isinstance(value, list):
            effect_walk([item for item in value if item[0] != "limit"], ops)


def body_ops(raw: Any) -> dict[str, Any]:
    ops: dict[str, Any] = {"clearDeposits": False, "deposits": [], "randomDeposits": 0, "flags": [], "modifiers": [], "anomaly": "", "anomalyLevel": 0, "noAnomaly": False, "target": ""}
    named = source.named(raw)
    ops["flags"] = [flag for flag in named.get("flags", []) if isinstance(flag, str)]
    effect_walk(named.get("init_effect", []), ops)
    return ops


def attach(raw: Any, entry: dict[str, Any]) -> None:
    entry["ops"] = body_ops(raw)
    subs = [(name, value) for name, value in source.pairs(raw) if name in ("moon", "planet") and isinstance(value, list)]
    for (name, value), satellite in zip(subs, entry.get("satellites", [])):
        attach(value, satellite)


def system_ops(block: Any) -> dict[str, Any]:
    ops: dict[str, Any] = {"starFlags": [], "ruins": [], "countries": [], "starDeposits": []}
    named = source.named(block)
    ops["starFlags"] = [flag for flag in named.get("flags", []) if isinstance(flag, str)]
    walk_system(named.get("init_effect", []), ops)
    return ops


def walk_system(effect: Any, ops: dict[str, Any]) -> None:
    for key, value in source.pairs(effect):
        if key == "set_star_flag" and isinstance(value, str):
            ops["starFlags"].append(value)
        elif key == "spawn_megastructure" and isinstance(value, list):
            fields = source.named(value)
            ops["ruins"].append({"type": fields.get("type", "").strip('"'), "target": str(fields.get("planet", "")).removeprefix("event_target:")})
        elif key == "every_system_planet" and isinstance(value, list) and "is_star" in str(value):
            for name, inner in source.pairs(value):
                if name == "random_list" and isinstance(inner, list):
                    for _, option in source.pairs(inner):
                        if isinstance(option, list):
                            ops["starDeposits"] += [tables_deposits.deposit_id(item) for item_key, item in source.pairs(option) if item_key == "add_deposit" and isinstance(item, str)]
        elif key in ("if", "else", "else_if") and isinstance(value, list):
            walk_system([item for item in value if item[0] != "limit"], ops)


def country_types(block: Any) -> list[str]:
    found: list[str] = []

    def walk(entries: Any) -> None:
        for key, value in source.pairs(entries):
            if key == "create_country" and isinstance(value, list):
                kind = source.named(value).get("type")
                if isinstance(kind, str):
                    found.append(kind)
            elif isinstance(value, list):
                walk(value)

    walk(block)
    return found


def usage_of(block: Any, key: str) -> dict[str, Any]:
    fields = source.named(block)
    raw = fields.get("usage_odds", "0")
    weight = 0.0
    cluster = -1
    near_home = False
    spaced = False
    near_fallen = ""
    if isinstance(raw, str):
        weight = float(source.scalar(raw))
    else:
        base = source.named(raw).get("base", "0")
        weight = float(source.scalar(base)) if isinstance(base, str) else 0.0
        for entry, modifier in source.pairs(raw):
            if entry != "modifier" or not isinstance(modifier, list):
                continue
            named = source.named(modifier)
            text = str(modifier)
            if isinstance(named.get("add"), str):
                weight += float(source.scalar(named["add"]))
                if "fallen_empire_4" in text:
                    near_fallen = XENOPHOBE_FALLEN
            if "empire_cluster" in text and source.scalar(named.get("factor", "1")) == 0:
                near_home = True
            if "any_neighbor_system" in text and "lgate_base" in text and source.scalar(named.get("factor", "1")) == 0:
                spaced = True  # M25: no two L-gates in neighboring systems (distant_stars_initializers.txt 4051-4062)
            found = RESOURCE_CLUSTER.search(text)
            if found:
                cluster = int(found.group(1))
    return {"weight": weight, "cluster": cluster, "avoidHomes": near_home, "nearFallen": near_fallen, "spaced": spaced}


def design_ids(monsters: list[dict[str, Any]]) -> list[str]:
    return sorted({entry["design"] for entry in monsters})


@lru_cache(maxsize=1)
def known_classes() -> set[str]:
    base = {row_id for row_id, _ in tables_actors.SHIP_CLASSES.items()} | set(tables_actors.MONSTER_DESIGNS)
    return base | {row["id"] for row in tables_fauna.extract_fauna()["shipClasses"]}


def monsters_of(key: str, block: Any, row_id: str) -> list[dict[str, Any]]:
    found = {entry["design"]: entry["count"] for entry in tables_galaxy.monsters_of(block)}
    for design, count in tables_galaxy.EVENT_GUARDIAN_MONSTERS.get(key, []):
        found[design] = count
    sizes = tables_actors.design_ship_sizes()
    kept = []
    for design, count in sorted(found.items()):
        if design in known_classes() or design in EXTRA_DESIGNS or design in sizes:
            kept.append({"design": design, "count": count})
        else:
            report.exclude_row(TABLE, f"{row_id}:{design}", "design has no ship_size in global_ship_designs")
    return kept


def special_row(key: str, block: Any, group: str) -> dict[str, Any]:
    fields = source.named(block)
    row_id = slug(key)
    row: dict[str, Any] = {"id": row_id, "group": group}
    row.update(tables_galaxy.star_selector(fields["class"].strip('"') if isinstance(fields["class"], str) else fields["class"]))
    usage = usage_of(block, key)
    row["usageWeight"] = usage["weight"]
    row["cluster"] = usage["cluster"]
    row["avoidHomes"] = usage["avoidHomes"]
    row["nearFallen"] = usage["nearFallen"]
    row["spaced"] = usage["spaced"]
    row["maxInstances"] = source.scalar(fields.get("max_instances"), 0)
    row["spawnChance"] = source.scalar(fields.get("spawn_chance"), 0)
    row["scaledSpawnChance"] = source.scalar(fields.get("scaled_spawn_chance"), 0)
    row["belts"] = [
        {"type": renames.ASTEROID_BELTS.get(source.named(value)["type"], "other"), "radius": source.scalar(source.named(value)["radius"])}
        for name, value in source.pairs(block)
        if name == "asteroid_belt"
    ]
    row["sequence"] = tables_galaxy.template_sequence(block, key)
    planets = [value for name, value in source.pairs(block) if name == "planet" and isinstance(value, list)]
    entries = [entry for entry in row["sequence"] if entry["kind"] == "planet"]
    for raw, entry in zip(planets, entries):
        attach(raw, entry)
    ops = system_ops(block)
    row["flags"] = ops["starFlags"]
    row["starDeposits"] = ops["starDeposits"]
    row["ruins"] = [
        {"stage": tables_megastructures.stage_id(item["type"]), "target": item["target"]}
        for item in ops["ruins"]
        if item["type"] in RUIN_TYPES
    ]
    row["countries"] = country_types(block)
    row["monsters"] = monsters_of(key, block, row_id)
    row["hostile"] = "hostile_system" in ops["starFlags"] or bool(row["monsters"])
    row["primitives"] = fields.get("primitive_system") == "yes"
    row["preventAnomalies"] = fields.get("prevent_anomalies") == "yes"
    return row


def anomaly_levels_of(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    levels = anomaly_levels()
    found = []
    for row in rows:
        stack = list(row["sequence"])
        while stack:
            entry = stack.pop()
            if entry["kind"] not in ("planet", "moon"):
                continue
            category = entry.get("ops", {}).get("anomaly", "")
            if category:
                if category not in levels:
                    report.exclude_row(TABLE, f"{row['id']}:{category}", "anomaly category has no level")
                else:
                    entry["ops"]["anomalyLevel"] = levels[category]
                    found.append({"template": row["id"], "category": category, "level": levels[category]})
            stack.extend(entry.get("satellites", []))
    return found


def ship_classes(rows: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    wanted = {design for row in rows for design in design_ids(row["monsters"])}
    wanted |= {design for entries in tables_galaxy.EVENT_GUARDIAN_MONSTERS.values() for design, _ in entries}
    fresh = sorted(design for design in wanted if design not in known_classes())
    sizes = tables_actors.design_ship_sizes()
    blocks = tables_actors.all_blocks(tables_actors.SHIP_SIZE_DIR)
    full: list[dict[str, Any]] = []
    hull_only: list[dict[str, Any]] = []
    for design in fresh:
        if design not in sizes:
            continue
        try:
            full.extend(tables_fauna.class_rows([design]))
        except KeyError:
            report.exclude_row(TABLE, design, "design has no weapon sections; hull and armor only, weapons follow the actor tier")
            hull_only.append(tables_actors.ship_class_row(design, "monster", blocks[sizes[design]]))
    return full, hull_only


def deposit_definitions(ids: set[str], generic: set[str]) -> list[dict[str, Any]]:
    rows = []
    wanted = {deposit for deposit in ids if deposit not in generic}
    seen: set[str] = set()
    directory = source.INSTALL / "common" / "deposits"
    for name in sorted(os.listdir(directory)):
        for key, block in source.parse(f"common/deposits/{name}"):
            if not (isinstance(block, list) and key.startswith("d_")):
                continue
            row_id = tables_deposits.deposit_id(key)
            if row_id not in wanted or row_id in seen:
                continue
            fields = source.named(block)
            seen.add(row_id)
            rows.append(
                {
                    "id": row_id,
                    "kind": "orbital" if fields.get("is_for_colonizable") != "yes" else "district",
                    "category": tables_deposits.category_of(fields, "orbital" if fields.get("is_for_colonizable") != "yes" else "district"),
                    "colonizable": fields.get("is_for_colonizable") == "yes",
                    "station": tables_deposits.STATIONS.get(fields.get("station", "")),
                    "produces": tables_deposits.produced(fields.get("resources", [])),
                    "prerequisites": tables_deposits.gating_techs(tables_deposits.produced(fields.get("resources", []))),  # M27
                    "districtMax": tables_deposits.district_max(block),
                    "weight": {"base": 0, "modifiers": []},
                    "potential": triggers.TRUE,
                }
            )
    for missing in sorted(wanted - seen):
        report.exclude_row(TABLE, missing, "deposit definition not found in common/deposits")
    return rows


def extract_deposits() -> dict[str, Any]:
    table = tables_deposits.extract_deposits()
    used = deposits_of(raw_rows() + origin_rows() + runtime_rows())  # ORIGINS24, M45b: runtime templates add deposits too
    used |= frontier_deposits()  # M45: the toxify climate and class deposits (d_alloys_4, d_energy_8, d_exotic_gases_2 ...) are `potential = always no` rows that only the scripted effect adds
    live = {row["id"] for row in table["deposits"] if not triggers.is_const(row["potential"], False)}
    table["deposits"] = output.sorted_rows([row for row in table["deposits"] if row["id"] in live] + deposit_definitions(used, live))
    return table


def frontier_deposits() -> set[str]:
    import tables_extreme_frontiers

    toxify = tables_extreme_frontiers.toxify_table()
    found = {row["deposit"] for row in toxify["climates"] + toxify["classes"]} | {toxify["constants"][0]["displacement"]}
    stack: list[Any] = [row["ops"] for row in tables_extreme_frontiers.category_rows()]
    while stack:
        item = stack.pop()
        if isinstance(item, dict):
            if item.get("op") == "deposit":
                found.add(item["deposit"])
            stack.extend(item.values())
        elif isinstance(item, list):
            stack.extend(item)
    legacy = tables_extreme_frontiers.LEGACY  # M45b
    found |= {item for group in legacy["creatorsDeposits"] for item in group} | {legacy["makerDeposit"]}
    return found


def deposits_of(rows: list[dict[str, Any]]) -> set[str]:
    found: set[str] = set()
    for row in rows:
        found |= set(row["starDeposits"])
        stack = list(row["sequence"])
        while stack:
            entry = stack.pop()
            if entry["kind"] in ("planet", "moon"):
                found |= set(entry.get("ops", {}).get("deposits", []))
                stack.extend(entry.get("satellites", []))
    return found


@lru_cache(maxsize=1)
def raw_rows() -> list[dict[str, Any]]:
    rows = []
    for file_name, group in FILES.items():
        for key, block in source.parse(f"{DIR}{file_name}.txt"):
            if not isinstance(block, list) or key in BUILT:
                continue
            if key in EXCLUDED:
                report.exclude_row(TABLE, slug(key), EXCLUDED[key])
                continue
            if key not in SCRIPT_PLACED and "misc_system_init" not in [value for name, value in source.pairs(block) if name == "usage"]:
                report.exclude_row(TABLE, slug(key), "no misc_system_init usage: placed only by script")
                continue
            rows.append(special_row(key, block, group))
    return rows + voidworm_rows()  # M39b


def voidworm_rows() -> list[dict[str, Any]]:
    blocks = {name: block for name, block in source.parse(f"{DIR}{VOIDWORM_FILE}.txt") if isinstance(block, list)}
    rows = []
    for size in VOIDWORM_SIZES:
        if GALAXY_ORDER.index(VOIDWORM_GALAXY_SIZE) < VOIDWORM_MIN_GALAXY[size]:
            continue
        key = f"voidworms_spawn_system_{size}"
        merged = [entry for entry in blocks[key] if entry[0] != "inline_script"] + inline.expand(VOIDWORM_SCRIPT, {"SIZE": size})
        row = special_row(key, merged, "voidworm")
        row["monsters"] = []  # M39b: the three nest ships belong to the voidworms actor (VOIDWORMS.place), not the guardian monster route
        row["hostile"] = False
        row["spawnChance"] = 100  # M39b: a size whose 90000 spawn chance is non-zero always spawns its one nest system (max_instances 1)
        rows.append(row)
    return rows


def runtime_rows() -> list[dict[str, Any]]:
    rows = []
    for key, stem in RUNTIME_SYSTEMS.items():
        for name, block in source.parse(f"{DIR}{stem}.txt"):
            if name != key or not isinstance(block, list):
                continue
            row = special_row(key, block, RUNTIME_GROUP)
            row["monsters"] = []  # the event's owner places the fleets (init_effect create_fleet) through its own domain
            row["hostile"] = False
            rows.append(row)
    return rows


def hoisted(row: dict[str, Any]) -> None:
    flat = []
    for entry in row["sequence"]:
        if entry["kind"] == "planet" and HIDDEN_BODY_FLAG in entry.get("ops", {}).get("flags", []):
            for moon in entry["satellites"]:
                flat.append({**moon, "kind": "planet", "satellites": [], "satelliteOffset": 0})
        else:
            flat.append(entry)
    row["sequence"] = flat


def origin_rows() -> list[dict[str, Any]]:
    rows = []
    for key, (stem, row_id) in ORIGIN_STARTS.items():
        for name, block in source.parse(f"{DIR}{stem}.txt"):
            if name != key or not isinstance(block, list):
                continue
            row = special_row(key, block, ORIGIN_GROUP)
            row["id"] = row_id
            row["starDeposits"] = ORIGIN_STAR_DEPOSITS.get(key, row["starDeposits"])
            hoisted(row)
            rows.append(tables_galaxy.renamed_template(row))
    return rows


def guardian_spawns() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(f"{DIR}leviathans_system_initializers.txt"):
        if not (isinstance(block, list) and tables_galaxy.is_guardian(key, block)):
            continue
        fields = source.named(block)
        row_id = tables_galaxy.guardian_id(key)
        rows.append({"id": row_id, "group": "guardian", "usageWeight": usage_of(block, key)["weight"], "cluster": -1, "avoidHomes": False, "nearFallen": "", "spaced": False, "maxInstances": source.scalar(fields.get("max_instances"), 0), "spawnChance": source.scalar(fields.get("spawn_chance"), 0), "scaledSpawnChance": source.scalar(fields.get("scaled_spawn_chance"), 0)})
    return rows


def spawn_of(row: dict[str, Any]) -> dict[str, Any]:
    keys = ("id", "group", "usageWeight", "cluster", "avoidHomes", "nearFallen", "spaced", "maxInstances", "spawnChance", "scaledSpawnChance")
    return {key: row[key] for key in keys}


def extract_special_systems() -> dict[str, Any]:
    rows = raw_rows()
    anomalies = anomaly_levels_of(rows)
    full, hull_only = ship_classes(rows)
    constants = {
        "originFlagGuardianMinJumps": 4,
        "avoidHomeJumps": 2,
        "scaledSpawnDivisor": 100,
    }
    return {
        "spawns": [spawn_of(row) for row in rows] + guardian_spawns(),
        "templates": rows + origin_rows() + runtime_rows(),
        "anomalies": anomalies,
        "shipClasses": full,
        "hullClasses": hull_only,
        "constants": [constants],
    }
