from __future__ import annotations

from typing import Any

import modifiers
import renames
import report
import source
import tables_ships
import tables_starbase_ai
import triggers
from source import cw

TABLE = "starbases"
SIZE_FILE = "common/ship_sizes/00_starbases.txt"
LEVEL_FILE = "common/starbase_levels/00_starbase_levels.txt"
MODULE_DIR = "common/starbase_modules"
MODULE_FILES = ("00_starbase_modules.txt", "01_starbase_weapon_modules.txt")
BUILDING_FILE = "common/starbase_buildings/00_starbase_buildings.txt"
TYPE_FILE = "common/starbase_types/00_starbase_types.txt"
MODIFIER_FILE = "common/static_modifiers/00_static_modifiers.txt"
SOLDIER_JOB_FILE = "common/pop_jobs/02_specialist_jobs.txt"
LEVELS = {
    "outpost": "outpost",
    "starport": "starport",
    "starhold": "starhold",
    "starfortress": "star-fortress",
    "citadel": "citadel",
}
MODULES = {
    "shipyard": "shipyard",
    "anchorage": "anchorage",
    "trading_hub": "trading-hub",
    "solar_panel_network": "solar-panel-network",
    "starbase_mass_driver_battery": "mass-driver-battery",
    "starbase_laser_battery": "laser-battery",
    "starbase_swarmer_missile_battery": "missile-battery",
    # M21
    "starbase_hangar_bay": "hangar-bay",
    "starbase_particle_launcher": "particle-launcher",
    "detection_array": "detection-array",
    "astromining_bay": "astromining-bay",
}
BATTERY_LINES = {
    "mass-driver-battery": ("mass-driver", "medium"),
    "laser-battery": ("laser", "medium"),
    "missile-battery": ("missile", "medium"),
    "particle-launcher": ("energy-torpedo", "launcher"),
}
HANGAR_MODULES = ("hangar-bay",)
BUILDINGS = {
    "crew_quarters": "crew-quarters",
    "hydroponics_bay": "hydroponics-bay",
    "offworld_trading_company": "offworld-trading-company",
    "naval_logistics_office": "naval-logistics-office",
    "defense_grid": "defense-grid",
    # M21
    "resource_silo": "resource-silo",
    "nebula_refinery": "nebula-refinery",
    "listening_post": "listening-post",
    "fleet_academy": "fleet-academy",
    "black_hole_observatory": "black-hole-observatory",
    "target_uplink_computer": "target-uplink-computer",
    "deep_space_black_site": "deep-space-black-site",
    "astromining_hub": "astromining-hub",
    "communications_jammer": "communications-jammer",
    "disruption_field": "disruption-field",
    "warp_fluctuator": "warp-fluctuator",
    "transit_hub": "transit-hub",
    "command_center": "command-center",
    "nanite_harvester": "nanite-harvester",  # M27
    "dark_matter_detector": "dark-matter-detector",
    "capital_yards": "capital-yards",  # M32
    "gravitational_centrifuge": "gravitational-centrifuge",  # M43g
    "aura_emitter": "aura-emitter",  # M46f
}
FIRST_SHOWN_TECH = {"capital-yards": "tech_titans"}  # M32 capital_yards lists five show_in_tech lines (starbase_buildings 00:560); the first is the one in the tree, the rest are btc_1 and Fallen Empire techs
TECH_AS_FLAG = {"tech_xeno_linguistics": "xeno_linguistics"}  # M42b: weight-0 tech (events/game_start.txt:2691 offers it at half progress); the country flag is raised when the empire first makes contact, the lottery's own proxy
EXCLUDED_BUILDINGS = {
    "ice_mining_station": "needs the ap_hydrocentric ascension perk (Aquatics), which is not in the perk table",
    "dark_matter_listening_post": "Fallen Empire only (potential requires is_fallen_empire)",
    "reloading_bay": "needs civic_sovereign_guardianship (Astral Planes, out of scope)",
    "immigration_bureau": "needs civic_open_stars_sovereignty (Force of Will, out of scope)",
    "hyperlane_detailer": "unlocked by a Cosmic Storms precursor event flag (out of scope)",
    "mercenary_garrison": "M34 mercenary enclave",
    "cordyceptic_reanimation_facility": "M35-M36 BioGenesis and Grand Archive buildings",
    "growth_chamber": "M35-M36 BioGenesis and Grand Archive buildings",
    "feeder": "M35-M36 BioGenesis and Grand Archive buildings",
    "dragon_hatchery": "M35-M36 BioGenesis and Grand Archive buildings",
    "offspring_outlook": "M35-M36 BioGenesis and Grand Archive buildings",
    "curator_think_tank": "Curators enclave deal (M19b)",
    "art_college": "Artisans enclave deal (M19b)",
    "salvager_workshop": "Salvager enclave deal (M19b)",
    "trader_proxy_office": "Trader enclave deal (M19b)",
    "shroud_beacon": "Shroud beacon, Shadows of the Shroud (M31)",
    "cybrex_mining_hub": "Cybrex precursor (M19)",
    "irassian_naval_yards": "Irassian precursor (M19)",
    "yuht_detection_array": "Yuht precursor (M19)",
    "zroni_storm_caster": "Cosmic Storms (out of scope)",
    "archaeo_overcharger": "Ancient relics archaeo engineering (M29)",
    "dimensional_shrine": "Dimensional portal event (M31)",
    "storm_attraction_computer": "Cosmic Storms (out of scope)",
    "storm_repelling_computer": "Cosmic Storms (out of scope)",
    "pyroclastic_resonator": "Infernals (M46)",
    "ideology_beacon": "Force of Will (out of scope)",
}
EXCLUDED_MODULES = {
    "archaeo_rampart": "needs tech_archaeo_rampart, which is outside the technology tree (Ancient Relics, M29)",
    "beastport": "needs tech_alien_cloning or the beastmasters origin (M16 fauna and M36)",
    "vivarium_tank": "needs tech_gravity_wells or the primal calling origin (M16 fauna and M36)",
}
TYPES = {
    "sshipyard": "shipyard",
    "sanchorage": "anchorage",
    "strading_hub": "trading-hub",
    "strading_hub_gestalt": "gestalt-trading-hub",
    "sfortress": "fortress",
    # M21
    "sdetection_array": "detection-array",
    "smining_hub": "mining-hub",
}
MODULE_IDS = {key: module_id for key, module_id in MODULES.items()}
BUILDING_IDS = {key: building_id for key, building_id in BUILDINGS.items()}
AURA_FILE = "common/component_templates/00_starbase_building_auras.txt"
CLOAK_FILE = "common/cloaking_strength_levels/00_cloaking_strength_levels.txt"
SCRIPT_VALUE_FILE = "common/script_values/00_script_values.txt"
OBSERVATORY_FILE = "common/script_values/08_script_values_nomads.txt"
AURAS = {
    "STARBASE_AURA_COMMUNICATIONS_JAMMER": "communications-jammer",
    "STARBASE_AURA_DISRUPTION_FIELD": "disruption-field",
    "STARBASE_AURA_COMMAND_CENTER": "command-center",
    "STARBASE_AURA_WARP_FLUCTUATOR": "warp-fluctuator",
}
OBSERVATORY_OUTPUTS = (
    ("starbase_observatory_physics_output_mult", {"physics_research": 1}),
    ("starbase_observatory_engineering_output_mult", {"engineering_research": 1}),
    ("starbase_observatory_dark_matter_output_mult", {"sr_dark_matter": 1}),
    ("starbase_observatory_toxic_star_output_mult", {"volatile_motes": 1, "exotic_gases": 1}),
)
BINARY_CLASSES = [f"sc_binary_{n}" for n in range(1, 11)]
TRINARY_CLASSES = [f"sc_trinary_{n}" for n in range(1, 5)]
STAR_GROUPS = {"is_binary_star": BINARY_CLASSES, "is_trinary_star": TRINARY_CLASSES, "is_quaternary_star": []}
STARBASE_SCOPE_KEYS = {
    "is_normal_starbase", "is_orbital_ring", "is_space_citadel", "is_waystation_starbase", "is_arkship_starbase",  # M37
     "exists", "is_scope_valid",
    "solar_system?", "star?", "has_starbase_size", "has_starbase_module", "has_starbase_building", "solar_system", "star", "count_starbase_modules",
    "count_starbase_buildings", "starbase_buildable_is_in_queue_before", "planet",
}
OWNER_NEUTRAL_KEYS = {"is_wilderness_empire", "is_homicidal", "has_shroud_dlc"}  # has_shroud_dlc: M46f, the Shroud DLC is in scope (user 2026-12-16)
BLOCK_KEYS = ("OR", "AND", "NOT", "NOR", "NAND", "hidden_trigger", "custom_tooltip")
SITE_NEBULA = "nebula"
SITE_COLONY = "own-colony"
SITE_ICE = "ice-source"
SITE_MULTIPLE = "multiple-star-or-black-hole"  # M43g gravitational_centrifuge possible (starbase_buildings/00_starbase_buildings.txt:2985-2994)
ICE_CLASSES = ("pc_ice_asteroid", "pc_frozen")
DIVISOR_VALUES = {"unusual_senses_mult": "value:unusual_senses_mult", "dark_matter_detection_value": "value:dark_matter_detection_value"}
STATION_FIELDS = {
    "detection": "ship_cloaking_detection_add",
    "sensorRange": "ship_sensor_range_add",
    "hyperlaneRange": "ship_hyperlane_range_add",
    "weaponRange": "ship_weapon_range_mult",
}
BUILDING_MODIFIER_BLOCKS = {
    "country": ("country_modifier", "triggered_country_modifier"),
    "system": ("system_modifier", "triggered_system_modifier"),
}
EXTRA_MODIFIERS = {"external_leader_pool_add": ("external-leader-pool", 1)}
AI_RANDOM_EXTRA = 0.5
PLAIN_SHIPS = ("country_uses_bio_ships", "no")


def entries_named(block: Any, name: str) -> list[Any]:
    return [value for key, value in block if key == name]


def contains_pair(value: Any, pair: tuple[str, str]) -> bool:
    if not isinstance(value, list):
        return False
    for item in value:
        if isinstance(item, tuple):
            if item[0] == pair[0] and item[1] == pair[1]:
                return True
            if contains_pair(item[1], pair):
                return True
    return False


def collect_values(value: Any, name: str) -> list[str]:
    found: list[str] = []
    if not isinstance(value, list):
        return found
    for item in value:
        if isinstance(item, tuple):
            if item[0] == name and isinstance(item[1], str):
                found.append(item[1])
            found += collect_values(item[1], name)
    return found


def has_key(value: Any, names: set[str]) -> bool:
    if not isinstance(value, list):
        return False
    return any(isinstance(item, tuple) and (item[0] in names or has_key(item[1], names)) for item in value)


def plain_blocks(blocks: list[Any]) -> list[Any]:
    chosen = []
    for block in blocks:
        triggers_found = entries_named(block, "trigger")
        if "mult" in source.named(block):
            continue
        if not triggers_found or all(contains_pair(trigger, PLAIN_SHIPS) for trigger in triggers_found):
            chosen.append(block)
    return chosen


def amounts(blocks: list[Any]) -> dict[str, float]:
    total: dict[str, float] = {}
    for block in plain_blocks(blocks):
        for key, value in block:
            ours = renames.resource(key)
            if ours is not None and isinstance(value, str):
                total[ours] = round(total.get(ours, 0) + source.scalar(value), 6)
    return total


def block_resources(fields: dict[str, Any], name: str) -> dict[str, float]:
    return amounts(entries_named(fields.get("resources", []), name))


def tech_of(fields: dict[str, Any], row_id: str) -> list[str] | None:
    techs = [FIRST_SHOWN_TECH.get(row_id, fields["show_in_tech"])] if isinstance(fields.get("show_in_tech"), str) else []  # M32
    techs = [tech for tech in techs if tech not in TECH_AS_FLAG]  # M42b
    missing = tables_ships.missing_techs(techs)
    if missing:
        report.exclude_row(TABLE, row_id, f"unlock tech {missing} is outside the technology tree")
        return None
    return [tables_ships.tech_id(tech) for tech in techs]


def keyed_blocks(relative: str) -> dict[str, list[Any]]:
    return {key: block for key, block in source.parse(relative) if isinstance(block, list)}


def size_blocks() -> dict[str, list[Any]]:
    return keyed_blocks(SIZE_FILE)


def level_rows() -> list[dict[str, Any]]:
    sizes = size_blocks()
    levels = keyed_blocks(LEVEL_FILE)
    rows = []
    for rank, (key, level_id) in enumerate(LEVELS.items()):
        level = source.named(levels[f"starbase_level_{key}"])
        size = source.named(sizes[level["ship_size"]])
        modifier = source.named(size.get("modifier", []))
        ship_modifier = source.named(size["ship_modifier"])
        resources = size["resources"]
        cost = amounts(entries_named(resources, "cost")[:1])
        techs = tables_ships.prerequisite_techs(size)
        rows.append({
            "id": level_id,
            "rank": rank,
            "hp": source.scalar(size["max_hitpoints"]),
            "armor": source.scalar(ship_modifier["ship_armor_add"]),
            "cost": cost,
            "buildDays": source.scalar(size["base_buildtime"]),
            "upkeepEnergy": block_resources(size, "upkeep").get("energy", 0),
            "moduleSlots": len(level.get("module_slots", [])),
            "buildingSlots": len(level.get("building_slots", [])),
            "aiWeight": source.scalar(source.named(level["ai_weight"])["weight"]),
            "platformCapacity": source.scalar(modifier["starbase_defense_platform_capacity_add"]),
            "prerequisites": [tables_ships.tech_id(tech) for tech in techs],
        })
    return rows


def owner_only(entries: Any) -> list[Any]:
    kept: list[Any] = []
    for item in entries:
        if not isinstance(item, tuple):
            kept.append(item)
            continue
        key, value = item
        if key in STARBASE_SCOPE_KEYS or key in OWNER_NEUTRAL_KEYS:
            continue
        if key in ("owner", "owner?") and isinstance(value, list):
            kept.extend(owner_only(value))
        elif key in BLOCK_KEYS and isinstance(value, list):
            inner = owner_only(value)
            if inner:
                kept.append(cw.Entry(key, inner, cw.op_of(item)))
        else:
            kept.append(item)
    return kept


def owner_condition(block: Any, row: str, field: str) -> dict[str, Any] | None:
    kept = owner_only(block if isinstance(block, list) else [])
    if not kept:
        return triggers.TRUE
    predicate, unknown = triggers.compile_condition(kept)
    if predicate is None:
        report.drop_row(TABLE, row, field, unknown or "?")
    return predicate


def silent_condition(block: Any) -> dict[str, Any] | None:
    kept = owner_only(block if isinstance(block, list) else [])
    if not kept:
        return triggers.TRUE
    return triggers.compile_condition(kept)[0]


def walk_possible(entries: Any, negated: bool, info: dict[str, Any]) -> None:
    for item in entries:
        if not isinstance(item, tuple):
            continue
        key, value = item
        if key in ("count_starbase_modules", "count_starbase_buildings", "starbase_buildable_is_in_queue_before"):
            continue
        flipped = negated != (key in ("NOT", "NOR", "NAND"))
        if key == "has_starbase_size" and isinstance(value, str) and not negated:
            info["levels"].append(value.removeprefix("starbase_"))
        elif key == "has_starbase_module" and isinstance(value, str):
            (info["excludes"] if negated else info["modules"]).append(value)
        elif key == "has_starbase_building" and isinstance(value, str) and negated:
            info["excludes"].append(value)
        elif key == "is_inside_nebula" and not negated:
            info["sites"].append(SITE_NEBULA)
        elif key == "any_system_planet_colony" and not negated:
            info["sites"].append(SITE_COLONY)
        elif key == "is_multiple_star" and value == "yes" and not negated:
            info["sites"].append(SITE_MULTIPLE)
        elif key == "is_planet_class" and value in ICE_CLASSES and not negated:
            info["sites"].append(SITE_ICE)
        elif isinstance(value, list):
            walk_possible(value, flipped, info)


def requirements(fields: dict[str, Any]) -> dict[str, Any]:
    info: dict[str, Any] = {"levels": [], "modules": [], "excludes": [], "sites": []}
    walk_possible(fields.get("possible", []), False, info)
    ranks = {name: rank for rank, name in enumerate(LEVELS)}
    sizes = sorted((name for name in info["levels"] if name in LEVELS), key=lambda name: ranks[name])
    modules = [MODULE_IDS[name] for name in info["modules"] if name in MODULE_IDS]
    excludes = [MODULE_IDS.get(name) or BUILDING_IDS.get(name) for name in info["excludes"]]
    return {
        "modules": sorted(set(modules)),
        "level": LEVELS[sizes[0]] if sizes else "outpost",
        "excludes": sorted({name for name in excludes if name}),
        "sites": sorted(set(info["sites"])),
    }


def divisor(value_name: str) -> int:
    block = source.named(keyed_blocks(SCRIPT_VALUE_FILE)[value_name])
    return int(source.scalar(block["divide"]))


def station_bonuses(raw: Any, row: str) -> list[dict[str, Any]]:
    blocks: list[tuple[Any, Any]] = [(triggers.TRUE, source.named(source.named(raw).get("station_modifier", [])))]
    for block in entries_named(raw, "triggered_station_modifier"):
        named = source.named(block)
        when = silent_condition(named.get("potential", []))
        if when is None:
            continue
        blocks.append((when, named))
    bonuses = []
    for when, named in blocks:
        potential = named.get("potential", []) if "potential" in named else []
        needs = [MODULE_IDS[name] for name in collect_values(potential, "has_starbase_module") if name in MODULE_IDS]
        scale = str(named.get("mult", ""))
        per = next((divisor(name) for name, token in DIVISOR_VALUES.items() if scale == token), 0)
        amounts_found = {field: source.scalar(named.get(key), 0) for field, key in STATION_FIELDS.items()}
        if not any(amounts_found.values()):
            continue
        bonuses.append({"when": when, "needsModule": needs[0] if needs else "", "perArrays": per, **amounts_found})
    return bonuses


def conditional_modifiers(raw: Any, scope: str, row: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    plain_name, triggered_name = BUILDING_MODIFIER_BLOCKS[scope]
    plain = modifiers.map_modifiers(source.named(raw).get(plain_name, []), TABLE, row, EXTRA_MODIFIERS)
    conditional = []
    for block in entries_named(raw, triggered_name):
        named = source.named(block)
        potential = named.get("potential", [])
        when = silent_condition(potential)
        if when is None:
            continue
        needs = [BUILDING_IDS[name] for name in collect_values(potential, "has_starbase_building") if name in BUILDING_IDS]
        body = [item for item in block if item[0] not in ("potential", "mult")]
        mapped = modifiers.map_modifiers(body, TABLE, row, EXTRA_MODIFIERS)
        if mapped:
            conditional.append({"when": when, "needsBuilding": needs[0] if needs else "", "modifiers": mapped})
    return plain, conditional


def conditional_produces(fields: dict[str, Any], row: str) -> list[dict[str, Any]]:
    found = []
    for block in entries_named(fields.get("resources", []), "produces"):
        named = source.named(block)
        trigger = named.get("trigger")
        if trigger is None or "mult" in named or contains_pair(trigger, PLAIN_SHIPS) or has_key(trigger, {"has_starbase_building", "has_starbase_module", "is_galactic_community_member"}):
            continue
        when = silent_condition(trigger)
        produced = {renames.resource(key): source.scalar(value) for key, value in block if renames.resource(key) and isinstance(value, str)}
        if when is not None and produced:
            found.append({"when": when, "produces": produced})
    return found


def aura_modifiers() -> dict[str, dict[str, Any]]:
    found = {}
    for _, block in source.parse(AURA_FILE):
        fields = source.named(block)
        key = fields.get("key")
        if key not in AURAS:
            continue
        for side in ("hostile_aura", "friendly_aura"):
            if side in fields:
                inner = source.named(fields[side])
                found[key] = {"side": side.removesuffix("_aura"), "modifiers": modifiers.map_modifiers(inner["modifier"], TABLE, AURAS[key])}
    return found


def building_aura(fields: dict[str, Any], row: str) -> dict[str, Any]:
    key = fields.get("equipped_component", "").strip(chr(34))
    if key not in AURAS:
        return {"side": "none", "modifiers": []}
    return aura_modifiers()[key]


def star_classes(entries: Any) -> list[str]:
    found: list[str] = []
    for item in entries if isinstance(entries, list) else []:
        key, value = item
        if key == "is_star_class":
            found.append(value)
        elif key in STAR_GROUPS and value == "yes":
            found.extend(STAR_GROUPS[key])
        elif isinstance(value, list):
            found.extend(star_classes(value))
    return found


def observatory_outputs() -> list[dict[str, Any]]:
    values = keyed_blocks(OBSERVATORY_FILE)
    rows = []
    for key, produced in OBSERVATORY_OUTPUTS:
        for modifier in entries_named(values[key], "modifier"):
            named = source.named(modifier)
            ids = sorted({renames.STAR_CLASSES[name] for name in star_classes(named.get("star", [])) if name in renames.STAR_CLASSES})
            when = silent_condition(named["owner?"]) if "owner?" in named else triggers.TRUE
            if not ids or when is None:
                continue
            rows.append({
                "stars": ids,
                "when": when,
                "amount": source.scalar(named["add"]),
                "produces": {renames.resource(resource): amount for resource, amount in produced.items() if renames.resource(resource)},
            })
    return rows


def ai_empire_max(fields: dict[str, Any]) -> int:
    for block in entries_named(fields.get("ai_weight", []), "modifier"):
        if source.scalar(source.named(block).get("factor")) != 0:
            continue
        for counted in entries_named(block, "owner"):
            for owned in entries_named(counted, "count_owned_starbase"):
                return int(source.scalar(source.named(owned)["count"]))
            if entries_named(counted, "any_owned_starbase"):  # M32 capital_yards: no other owned starbase has the building
                return 1
    return 0


def potential_of(fields: dict[str, Any], row: str) -> dict[str, Any] | None:
    return owner_condition(fields.get("potential", []), row, "potential")


def battery_slots(fields: dict[str, Any]) -> int:
    section = fields["section"]
    for _, block in source.parse("common/section_templates/starbase.txt"):
        if isinstance(block, list) and source.named(block).get("key") == section:
            return len(entries_named(block, "component_slot"))
    raise SystemExit(f"no section template {section}")


def module_rows(blocks: dict[str, list[Any]]) -> list[dict[str, Any]]:
    rows = []
    for key, module_id in MODULES.items():
        fields = source.named(blocks[key])
        modifier = source.named(fields.get("country_modifier", []))
        station = source.named(fields.get("station_modifier", []))
        techs = tech_of(fields, module_id)
        potential = potential_of(fields, module_id)
        if techs is None or potential is None:
            continue
        info = requirements(fields)
        line, size = BATTERY_LINES.get(module_id, ("", ""))
        system, system_conditional = conditional_modifiers(blocks[key], "system", module_id)
        rows.append({
            "id": module_id,
            "buildDays": source.scalar(fields["construction_days"]),
            "cost": block_resources(fields, "cost"),
            "upkeep": block_resources(fields, "upkeep"),
            "produces": block_resources(fields, "produces"),
            "conditionalProduces": conditional_produces(fields, module_id),
            "navalCap": source.scalar(modifier.get("country_naval_cap_add"), 0),
            "hullMult": source.scalar(station.get("ship_hull_mult"), 0),
            "armorMult": source.scalar(station.get("ship_armor_mult"), 0),
            "weaponLine": line,
            "weaponSize": size,
            "weaponCount": battery_slots(fields) if line else 0,
            "hangars": battery_slots(fields) if module_id in HANGAR_MODULES else 0,
            "station": station_bonuses(blocks[key], module_id),
            "systemModifiers": system,
            "conditionalSystemModifiers": system_conditional,
            "excludes": info["excludes"],
            "shipyardCapacity": source.scalar(station.get("starbase_shipyard_capacity_add"), 0),
            "aiWeight": tables_starbase_ai.module_weight(fields, blocks[key], key, ai_compiler(), module_id),
            "initial": fields.get("initial") == "yes",
            "potential": potential,
            "prerequisites": techs,
        })
    for key, reason in EXCLUDED_MODULES.items():
        report.exclude_row(TABLE, renames.generic(key), reason)
    return rows


def boosts(building_key: str, module_blocks: dict[str, list[Any]]) -> list[dict[str, Any]]:
    found = []
    pair = ("has_starbase_building", building_key)
    for key, module_id in MODULES.items():
        fields = module_blocks[key]
        produced: dict[str, float] = {}
        for block in entries_named(fields, "resources"):
            for item in entries_named(block, "produces"):
                if any(contains_pair(trigger, pair) for trigger in entries_named(item, "trigger")):
                    produced = {renames.resource(k): source.scalar(v) for k, v in item if renames.resource(k)}
        naval = 0
        for block in entries_named(fields, "triggered_country_modifier"):
            if contains_pair(block, pair):
                naval += source.scalar(source.named(block).get("country_naval_cap_add"), 0)
        if produced or naval:
            found.append({"module": module_id, "produces": produced, "navalCap": naval})
    return found


def ai_min_modules(fields: dict[str, Any]) -> dict[str, int]:
    found: dict[str, int] = {}
    for block in entries_named(fields["ai_weight"], "modifier"):
        if source.scalar(source.named(block).get("factor")) != 0:
            continue
        for counted in entries_named(block, "count_starbase_modules"):
            named = source.named(counted)
            found[MODULE_IDS.get(named["type"]) or renames.generic(named["type"])] = source.scalar(named["count"])
    return found


def owner_possible_entries(entries: Any) -> list[Any]:
    def owner_only_block(block: Any) -> bool:
        return isinstance(block, list) and all(isinstance(item, tuple) and item[0] in ("owner", "owner?", "exists") for item in block)

    return [
        item
        for item in entries
        if isinstance(item, tuple) and (item[0] in ("owner", "owner?") or (item[0] == "OR" and owner_only_block(item[1])))
    ]


def building_rows(blocks: dict[str, list[Any]], modules: dict[str, list[Any]]) -> list[dict[str, Any]]:
    rows = []
    for key, building_id in BUILDINGS.items():
        fields = source.named(blocks[key])
        station = source.named(fields.get("station_modifier", []))
        orbit = source.named(fields.get("orbit_modifier", []))
        ship = source.named(fields.get("ship_modifier", []))
        techs = tech_of(fields, building_id)
        potential = potential_of(fields, building_id)
        if techs is None or potential is None:
            continue
        owner_possible = silent_condition(owner_possible_entries(fields.get("possible", [])))
        if owner_possible is not None:
            potential = triggers.conjunction([potential, owner_possible])
        if fields.get("show_in_tech") in TECH_AS_FLAG:  # M42b
            potential = {"op": "and", "args": [potential, {"op": "has-flag", "value": TECH_AS_FLAG[fields["show_in_tech"]]}]}
        required = requirements(fields)
        country, country_conditional = conditional_modifiers(blocks[key], "country", building_id)
        system, system_conditional = conditional_modifiers(blocks[key], "system", building_id)
        rows.append({
            "id": building_id,
            "buildDays": source.scalar(fields["construction_days"]),
            "cost": block_resources(fields, "cost"),
            "upkeep": block_resources(fields, "upkeep"),
            "produces": block_resources(fields, "produces"),
            "conditionalProduces": conditional_produces(fields, building_id),
            "starOutputs": observatory_outputs() if key == "black_hole_observatory" else [],
            "platformCapacity": source.scalar(station.get("starbase_defense_platform_capacity_add"), 0),
            "orbitUpkeepMult": source.scalar(orbit.get("ship_orbit_upkeep_mult"), 0),
            "startingExperience": source.scalar(ship.get("ship_starting_experience_add"), 0),
            "shipyardCapacity": source.scalar(station.get("starbase_shipyard_capacity_add"), 0),
            "station": station_bonuses(blocks[key], building_id),
            "countryModifiers": country,
            "conditionalCountryModifiers": country_conditional,
            "systemModifiers": system,
            "conditionalSystemModifiers": system_conditional,
            "aura": building_aura(fields, building_id),
            "requiresModules": required["modules"],
            "requiresLevel": required["level"],
            "requiresSites": required["sites"],
            "excludes": required["excludes"],
            "empireLimit": int(source.scalar(fields.get("empire_limit"), 0)),
            "initial": fields.get("initial") == "yes",
            "aiMinModules": ai_min_modules(fields),
            "aiEmpireMax": ai_empire_max(fields),
            "boosts": boosts(key, modules),
            "potential": potential,
            "prerequisites": techs,
        })
    for key, reason in EXCLUDED_BUILDINGS.items():
        report.exclude_row(TABLE, renames.generic(key), reason)
    return rows


def priority_rows(block: Any, names: dict[str, str], kept: set[str]) -> list[dict[str, Any]]:
    rows = []
    for key, value in source.pairs(block):
        if key in names and names[key] in kept:
            rows.append({"id": names[key], "priority": source.scalar(source.named(value)["base"])})
    return rows


def ai_compiler() -> tables_starbase_ai.Compiler:
    return tables_starbase_ai.Compiler(MODULES, BUILDINGS, TYPES)


def type_rows(kept_modules: set[str], kept_buildings: set[str]) -> list[dict[str, Any]]:
    return tables_starbase_ai.type_rows(TYPES, MODULES, BUILDINGS, kept_modules, kept_buildings, keyed_blocks(TYPE_FILE))


def cloak_levels() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(CLOAK_FILE):
        fields = source.named(block)
        modifier = source.named(fields.get("modifier", []))
        rows.append({
            "strength": source.scalar(fields["cloaking_strength"]),
            "speedMult": source.scalar(modifier.get("ship_base_speed_mult"), 0),
            "windupMult": source.scalar(modifier.get("ship_windup_mult"), 0),
        })
    return sorted(rows, key=lambda row: row["strength"])


def platform_row() -> dict[str, Any]:
    blocks = tables_ships.parsed_sizes(("military_station_small", "corvette"))
    fields = source.named(blocks["military_station_small"])
    modifier = source.named(fields["modifier"])
    corvette = source.named(blocks["corvette"])
    return {
        "id": "platform",
        "hp": source.scalar(fields["max_hitpoints"]),
        "navalSize": source.scalar(fields["size_multiplier"]),
        "upkeepMult": source.scalar(modifier["ships_upkeep_mult"]),
        "buildDays": source.scalar(corvette["base_buildtime"]),
        "prerequisites": [tables_ships.tech_id(tech) for tech in tables_ships.prerequisite_techs(fields)],
    }


def soldier_naval_cap() -> float:
    soldier = source.named(keyed_blocks(SOLDIER_JOB_FILE)["soldier"])
    return source.scalar(source.named(soldier["country_modifier"])["country_naval_cap_add"])


def outpost_modifier() -> dict[str, Any]:
    return source.named(source.named(size_blocks()["starbase_outpost"])["ship_modifier"])


def constants() -> dict[str, Any]:
    statics = keyed_blocks(MODIFIER_FILE)
    return {
        "starbaseCapacityBase": source.define("STARBASE_CAPACITY_BASE"),
        "starbaseCapacitySystemMult": source.define("STARBASE_CAPACITY_SYSTEM_MULT"),
        "overCapacityUpkeepMult": source.scalar(source.named(statics["over_starbase_capacity"])["starbases_upkeep_mult"]),
        "starbaseFireRateMult": source.scalar(outpost_modifier()["ship_fire_rate_mult"]),
        "navalCapacityBase": source.define("NAVAL_CAPACITY_BASE"),
        "navalCapPerSoldier": soldier_naval_cap(),
        "aiColonyScore": source.define("STARBASE_COLONY_SCORE"),
        "aiHabitablePlanetScore": source.define("STARBASE_HABITABLE_PLANET_SCORE"),
        "aiMegastructureScore": source.define("STARBASE_MEGASTRUCTURE_SCORE"),
        "aiBypassScore": source.define("STARBASE_BYPASS_SCORE"),
        "aiChokepointScore": source.define("STARBASE_CHOKEPOINT_SCORE"),
        "bottleneckRadius": source.define("SYSTEM_BOTTLENECK_RADIUS"),
        "aiSectorCapitalScore": source.define("STARBASE_SECTOR_CAPITAL_SCORE"),
        "aiMinEnergyIncomeForModules": source.define("AI_MIN_CURRENCY_INCOME_TO_BUILD_STARBASE_MODULES"),
        "aiRandomExtra": AI_RANDOM_EXTRA,
    }


def extract_starbases() -> dict[str, Any]:
    modules: dict[str, list[Any]] = {}
    for name in MODULE_FILES:
        modules.update(keyed_blocks(f"{MODULE_DIR}/{name}"))
    buildings = keyed_blocks(BUILDING_FILE)
    module_table = module_rows(modules)
    building_table = building_rows(buildings, modules)
    return {
        "starbaseLevels": level_rows(),
        "starbaseModules": module_table,
        "starbaseBuildings": building_table,
        "starbaseStarts": tables_starbase_ai.start_rows(MODULES, BUILDINGS),
        "starbaseTypes": type_rows({row["id"] for row in module_table}, {row["id"] for row in building_table}),
        "platforms": [platform_row()],
        "cloakLevels": cloak_levels(),
        "constants": [constants()],
    }
