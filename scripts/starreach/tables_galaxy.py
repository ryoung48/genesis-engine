from __future__ import annotations

from typing import Any

import modifiers
import output
import renames
import report
import source
import tables_home_resources
import weights
from output import camel

SHAPE_BLOCKS = ("countries", "fallen_empires", "arms", "ring")
SIZE_BLOCKS = ("home_system_partitions", "open_space_partitions")
SIZE_DEFINES = (
    "HYPERLANE_GEN_REMOVE_PERC", "HYPERLANE_GEN_REMOVED_MAX_DIST", "HYPERLANE_GEN_REMOVE_TOO_MANY_EDGES",
    "GALAXY_GENERATION_DEFAULT_SHAPE", "GALAXY_GENERATION_RELAX_ITERATIONS", "GALAXY_GENERATION_CENTER_DUMMY_POINTS",
    "GUARANTEED_COLONIES_DEFAULT", "GUARANTEED_COLONIES_MIN", "GUARANTEED_COLONIES_MAX",
)
STAR_MODIFIERS = {
    "ship_speed_reduction": ("ship-speed", -1),
    "ship_shield_reduction": ("ship-shield", -1),
    "ship_disengage_chance_reduction": ("ship-disengage", -1),
}
CLASS_FIELDS = (
    "min_distance_from_sun", "max_distance_from_sun", "spawn_odds", "extra_orbit_size", "extra_planet_count",
    "chance_of_ring",
)
DISTRICT_SET_ROWS = [
    {"id": "standard", "districts": ["city", "generator", "mining", "farming"], "city": "city"},
    {"id": "habitat", "districts": ["city", "generator", "mining"], "city": "city"},
    {"id": "ring-segment", "districts": ["city", "generator", "farming"], "city": "city"},
    {"id": "ark", "districts": ["city", "generator", "farming", "mining"], "city": "city"},  # M37 district_ark_city, _generator, _basic (farming category) and _military (mining category)
    {"id": "volcanic-world", "districts": ["city", "generator", "mining"], "city": "city"},
    {"id": "hive-world", "districts": ["city"], "city": "city"},
    {"id": "machine-world", "districts": ["city"], "city": "city"},
    {"id": "ecumenopolis", "districts": ["city"], "city": "arcology-housing"},
]
MADE_CLASS_FILES = (
    "common/planet_classes/00_planet_classes.txt", "common/planet_classes/02_planet_classes_megacorp.txt",
    "common/planet_classes/00_planet_classes_leviathans.txt", "common/planet_classes/03_planet_classes_ancient_relics.txt",  # M24
    "common/planet_classes/03_planet_classes_events.txt",  # M24
    "common/planet_classes/00_planet_classes_distant_stars.txt",  # M25
    "common/planet_classes/06_planet_classes_nomads.txt",  # M37
)
SPECIAL_STARS = ("special_init_01", "special_init_08", "special_init_09")
HOME_TEMPLATES = (
    "random_empire_init_01", "random_empire_init_02", "random_empire_init_03", "random_empire_init_04",
    "random_empire_init_05", "random_empire_init_06",
    "neighbor_t1", "neighbor_t1_first_colony", "neighbor_t2", "neighbor_t2_second_colony",
)
INFERNAL_NEIGHBOR = "neighbor_t1_first_inf_colony"  # M43: the first-colony neighbour of the red giant and cosmic dawn origins (infernals_system_initializers.txt:165, called at :107 and :329)
PLANET_CLASS_FILE = "common/planet_classes/00_planet_classes.txt"
RANDOM_LIST_FILES = (PLANET_CLASS_FILE, "common/planet_classes/00_planet_classes_distant_stars.txt")  # M25
CLASS_MARKERS = {
    "star": "star",
    "random": "random",
    "random_non_colonizable": "random-non-colonizable",
    "random_colonizable": "random-colonizable",
    "random_asteroid": "random-asteroid",
    "ideal_planet_class": "ideal",
    "ideal_design_class": "ideal-design",
}


def extract_shapes() -> dict[str, Any]:
    rows = []
    for shape, block in source.parse("map/galaxy/galaxy_shapes.txt"):
        fields = source.named(block)
        row: dict[str, Any] = {"id": shape}
        row.update(output.numeric_fields(block))
        for name in SHAPE_BLOCKS:
            if name in fields:
                row[camel(name)] = output.numeric_fields(fields[name])
        row.pop("previewIcon", None)
        row.pop("buttonIcon", None)
        row.pop("desc", None)
        rows.append(strip_strings(row))
    return {"shapes": output.sorted_rows(rows)}


def strip_strings(row: dict[str, Any]) -> dict[str, Any]:
    cleaned = {}
    for key, value in row.items():
        if isinstance(value, dict):
            cleaned[key] = strip_strings(value)
        elif isinstance(value, str) and key != "id":
            continue
        else:
            cleaned[key] = value
    if "arms" in cleaned and "seperation" in cleaned["arms"]:
        cleaned["arms"]["separation"] = cleaned["arms"].pop("seperation")
    return cleaned


def extract_size() -> dict[str, Any]:
    scenario = source.named(source.named(source.parse("map/setup_scenarios/huge.txt"))["setup_scenario"])
    size: dict[str, Any] = {}
    for key, value in scenario.items():
        if key in ("name", "priority", "supports_shape") or key.startswith("cluster"):
            continue
        if isinstance(value, str):
            size[camel(key)] = source.scalar(value)
        elif isinstance(value, list) and all(isinstance(item, str) for item in value):
            size[camel(key)] = [source.scalar(item) for item in value]
        elif key in SIZE_BLOCKS:
            size[camel(key)] = output.numeric_fields(value)
        else:
            size[camel(key)] = {camel(k): source.scalar(v) for k, v in source.pairs(value)}
    shapes = [value for key, value in source.parse("map/setup_scenarios/huge.txt")[0][1] if key == "supports_shape"]
    constants = {camel(name): source.define(name) for name in SIZE_DEFINES}
    return {"scenario": [size], "constants": [constants], "supportedShapes": shapes}


def star_planet_keys(block: Any) -> list[str]:
    keys = []
    for key, value in source.pairs(block):
        if key == "planet":
            mapped = renames.planet_class(source.named(value).get("key", ""))
            if mapped:
                keys.append(mapped)
    return keys


def star_class_row(sc_key: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    odds = {}
    for key, value in source.pairs(block):
        mapped = renames.planet_class(key)
        if mapped and isinstance(value, list):
            odds[mapped] = source.scalar(source.named(value)["spawn_odds"])
    star_modifiers = []
    for key, raw in source.pairs(fields.get("modifier", [])):
        entry = STAR_MODIFIERS.get(key)
        if entry:
            star_modifiers.append({"key": entry[0], "value": source.scalar(raw) * entry[1]})
        else:
            report.unmapped_modifier("star-classes", renames.STAR_CLASSES[sc_key], key)
    return {
        "id": renames.STAR_CLASSES[sc_key],
        "bodies": star_planet_keys(block),
        "spawnOdds": source.scalar(fields["spawn_odds"]),
        "numPlanets": weights.fixed_or_range(fields.get("num_planets", "0")),  # M24: sc_quaternary_1 has none
        "planetOdds": odds,
        "environmentalHazard": fields.get("is_environmental_hazard") == "yes",
        "modifiers": star_modifiers,
    }


def extract_star_classes() -> dict[str, Any]:
    classes = [
        star_class_row(key, block)
        for key, block in source.parse("common/star_classes/00_star_classes.txt")
        if key in renames.STAR_CLASSES
    ]
    randomizers = []
    for key, block in source.parse("common/star_classes/randomizers/00_random_lists.txt"):
        if key in renames.STAR_RANDOMIZERS:
            members = [renames.STAR_CLASSES[name] for name in source.named(block)["stars"] if name in renames.STAR_CLASSES]
            randomizers.append({"id": renames.STAR_RANDOMIZERS[key], "stars": members})
    return {"classes": output.sorted_rows(classes), "randomizers": output.sorted_rows(randomizers)}


def class_modifiers(block: Any, row: str) -> list[dict[str, Any]]:
    return modifiers.map_modifiers(source.named(block).get("modifier", []), "planet-classes", row)


def planet_class_row(key: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    row: dict[str, Any] = {"id": renames.PLANET_CLASSES[key]}
    for field in CLASS_FIELDS:
        if field in fields:
            row[camel(field)] = source.scalar(fields[field])
    for field in ("planet_size", "moon_size"):
        if field in fields:
            row[camel(field)] = weights.fixed_or_range(fields[field])
    row["colonizable"] = fields.get("colonizable") == "yes"
    row["climate"] = fields.get("climate") if fields.get("climate") in renames.SPECIES_CLIMATES else None
    row["canBeMoon"] = fields.get("can_be_moon", "yes") == "yes"
    row["isStar"] = fields.get("star") == "yes"
    row["isAsteroid"] = fields.get("asteroid") == "yes"
    row["ideal"] = fields.get("ideal") == "yes"
    row["districtSet"] = renames.DISTRICT_SETS.get(fields.get("district_set", "standard"), "standard")
    row.setdefault("spawnOdds", 0)
    row["modifiers"] = class_modifiers(block, row["id"])
    return row


def extract_planet_classes() -> dict[str, Any]:
    rows = []
    for path in MADE_CLASS_FILES:
        for key, block in source.parse(path):
            if key in renames.PLANET_CLASSES and isinstance(block, list):
                rows.append(planet_class_row(key, block))
    return {"classes": output.sorted_rows(rows), "districtSets": DISTRICT_SET_ROWS}


def random_lists() -> dict[str, list[str]]:
    lists = {}
    for path in RANDOM_LIST_FILES:
        for key, block in source.parse(path):
            if key == "random_list":
                fields = source.named(block)
                lists[fields["name"].strip('"')] = [member for member in fields.get("planets", []) if isinstance(member, str)]
    return lists


def class_entry(raw: str, template: str) -> tuple[str | None, list[str]]:
    if raw in CLASS_MARKERS:
        return CLASS_MARKERS[raw], []
    members = random_lists().get(raw.strip('"'))
    if members is not None:
        mapped = [renames.planet_class(member) for member in members]
        if all(mapped):
            return "list", mapped
        report.exclude_row("system-templates", template, f"class {raw}")
        return None, []
    mapped_class = renames.planet_class(raw)
    if mapped_class is not None and mapped_class.startswith("star-"):
        return "star", []
    if mapped_class is None:
        report.exclude_row("system-templates", template, f"class {raw}")
    return mapped_class, []


def body_entry(block: Any, template: str, kind: str) -> dict[str, Any]:
    fields = source.named(block)
    body: dict[str, Any] = {"kind": kind, "count": weights.fixed_or_range(fields.get("count", "1"))}
    body["class"], body["classList"] = class_entry(fields.get("class", "random"), template)
    for field in ("orbit_distance", "orbit_angle"):
        body[camel(field)] = weights.fixed_or_range(fields.get(field, "0"))
    if "size" in fields:
        body["size"] = weights.fixed_or_range(fields["size"])
    if "has_ring" in fields:
        body["hasRing"] = fields["has_ring"] == "yes"
    if fields.get("home_planet") == "yes" or fields.get("starting_planet") == "yes":
        body["homePlanet"] = True
    if fields.get("deposit_blockers") == "none" or fields.get("starting_planet") == "yes":  # M20c: origin starting planets are cleared of blockers
        body["depositBlockers"] = "none"
    if fields.get("modifiers") == "none":
        body["features"] = "none"
    if kind == "planet":
        body["satelliteOffset"] = source.scalar(fields.get("change_orbit", "0"))
        body["satellites"] = [
            body_entry(value, template, name)
            for name, value in source.pairs(block)
            if name in ("moon", "planet")
        ]
    return body


def neighbor_entry(block: Any, template: str) -> dict[str, Any]:
    fields = source.named(block)
    entry: dict[str, Any] = {"kind": "neighbor", "template": fields["initializer"]}
    entry["jumps"] = weights.fixed_or_range(fields.get("hyperlane_jumps", "1"))
    for key, value in source.pairs(fields.get("trigger", [])):
        if key == "num_guaranteed_colonies":
            entry["requiresGuaranteedColonies"] = source.scalar(value)
    return entry


def template_sequence(block: Any, template: str) -> list[dict[str, Any]]:
    sequence = []
    for key, value in source.pairs(block):
        if key == "planet":
            sequence.append(body_entry(value, template, "planet"))
        elif key == "change_orbit":
            sequence.append({"kind": "change-orbit", "value": source.scalar(value)})
        elif key == "neighbor_system":
            sequence.append(neighbor_entry(value, template))
    return sequence


def star_selector(raw: str) -> dict[str, str]:
    if raw in renames.STAR_RANDOMIZERS:
        return {"randomizer": renames.STAR_RANDOMIZERS[raw]}
    return {"star": renames.STAR_CLASSES.get(raw, "none")}


def template_row(key: str, block: Any, group: str) -> dict[str, Any]:
    fields = source.named(block)
    row: dict[str, Any] = {"id": key, "group": group}
    row.update(star_selector(fields["class"]))
    if "usage_odds" in fields:
        row["usageOdds"] = weights.compile_weight(fields["usage_odds"], "system-templates")
    if "max_instances" in fields:
        row["maxInstances"] = source.scalar(fields["max_instances"])
    row["belts"] = [
        {"type": renames.ASTEROID_BELTS.get(source.named(value)["type"], "other"), "radius": source.scalar(source.named(value)["radius"])}
        for name, value in source.pairs(block)
        if name == "asteroid_belt"
    ]
    row["sequence"] = template_sequence(block, key)
    return row


def collect_templates(path: str, selector: Any, group: Any) -> list[dict[str, Any]]:
    return [
        template_row(key, block, group(key))
        for key, block in source.parse(path)
        if isinstance(block, list) and selector(key, block)
    ]


def basic_group(key: str) -> str:
    return "basic"


def monster_counts(entries: Any, multiplier: float, found: dict[str, float]) -> None:
    for key, value in source.pairs(entries):
        if key == "create_ship":
            design = source.named(value).get("design", "")
            name = renames.generic(design.lower().removeprefix("name_"))
            found[name] = found.get(name, 0) + multiplier
        elif key == "while":
            count = source.scalar(source.named(value).get("count", "1"))
            monster_counts(value, multiplier * (count if isinstance(count, (int, float)) else 1), found)
        elif isinstance(value, list):
            monster_counts(value, multiplier, found)


# M24: monsters the leviathan files create from events on first entry (leviathans_events_2.txt), not in the initializer; they stand in the system from generation
EVENT_GUARDIAN_MONSTERS = {
    "guardians_init_stellarites": [("stellarite", 1)],  # leviathans_events_2.txt 91-131: one NAME_Stellarite
    "guardians_init_horror": [("dimensional-horror", 1)],  # leviathans_events_2.txt 3939-3963: one NAME_Dimensional_Horror
    "guardians_init_hive": [("hive-asteroid", 5)],  # leviathans_events_2.txt 4657-4700: five NAME_Hive_Asteroid, one per ambient hive object
    "guardians_init_wraith": [("spectral-wraith-650thz", 1)],  # leviathans_events_2.txt 2490-2540: one of three NAME_Spectral_Wraith_*; the 650 THz design stands for all
}


def monsters_of(block: Any) -> list[dict[str, Any]]:
    found: dict[str, float] = {}
    monster_counts(block, 1, found)
    return [{"design": name, "count": count} for name, count in sorted(found.items())]


def guardian_id(key: str) -> str:
    return key.replace("_init_", "-").replace("_", "-")


def monster_templates(path: str, group: str, selector: Any) -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(path):
        if isinstance(block, list) and selector(key, block):
            row = template_row(key, block, group)
            name = row["id"].replace("_init_", "-").replace("_", "-")
            row["id"] = name if name.startswith(group) else f"{group}-{name}"
            row["monsters"] = monsters_of(block) + [{"design": design, "count": count} for design, count in EVENT_GUARDIAN_MONSTERS.get(key, [])]
            rows.append(row)
    return rows


def is_guardian(key: str, block: Any) -> bool:
    return "guardian" in source.named(block).get("flags", []) and key.startswith("guardians_init_")


def extract_system_templates() -> dict[str, Any]:
    misc = collect_templates(
        "common/solar_system_initializers/misc_system_initializers.txt",
        lambda key, block: source.named(block).get("usage") == "misc_system_init",
        basic_group,
    )
    special = collect_templates(
        "common/solar_system_initializers/special_system_initializers.txt",
        lambda key, block: key in SPECIAL_STARS,
        lambda key: "special-star",
    )
    home = collect_templates(
        "common/solar_system_initializers/empire_initializers.txt",
        lambda key, block: key in HOME_TEMPLATES,
        lambda key: "home" if key.startswith("random") else "neighbor",
    )
    infernal = collect_templates(
        "common/solar_system_initializers/infernals_system_initializers.txt",
        lambda key, block: key == INFERNAL_NEIGHBOR,
        lambda key: "neighbor",
    )
    hostile = monster_templates(
        "common/solar_system_initializers/hostile_system_initializers.txt",
        "hostile",
        lambda key, block: source.named(block).get("usage") == "misc_system_init",
    )
    guardian = monster_templates(
        "common/solar_system_initializers/leviathans_system_initializers.txt", "guardian", is_guardian
    )
    rows = [renamed_template(row) for row in misc + special + home + infernal]
    return {"templates": rows + hostile + guardian, "homeResources": tables_home_resources.extract_home_resources()}


def renamed_template(row: dict[str, Any]) -> dict[str, Any]:
    names = {
        "neighbor_t1": "neighbor-1",
        "neighbor_t1_first_colony": "neighbor-1-colony",
        "neighbor_t2": "neighbor-2",
        "neighbor_t2_second_colony": "neighbor-2-colony",
        INFERNAL_NEIGHBOR: INFERNAL_NEIGHBOR,
        "special_init_01": "special-black-hole",
        "special_init_08": "special-neutron-star",
        "special_init_09": "special-pulsar",
    }
    row["id"] = names.get(row["id"], row["id"].replace("random_empire_init_", "home-").replace("_init_", "-").replace("_", "-"))
    for entry in row["sequence"]:
        if entry["kind"] == "neighbor":
            entry["template"] = names.get(entry["template"], entry["template"])
    return row
