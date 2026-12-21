from __future__ import annotations

from typing import Any

import source
import tables_ships

FALLEN_DESIGN_FILE = "common/global_ship_designs/fallen_empire_ship_designs.txt"
FLEET_EFFECT_FILE = "common/scripted_effects/fallen_empire_scripted_effects.txt"
FLEET_EFFECT = "create_fallen_empire_starting_battle_fleet"
SIZE_DIR = "common/ship_sizes"
SECTION_DIR = "common/section_templates"
MARAUDER_DESIGN_FILE = "common/global_ship_designs/marauder_ship_designs.txt"
FALLEN_BRANCH_TYPES = ("fallen-machine", "fallen-rational", "fallen-devout", "fallen-insular", "fallen-open")  # branch order of create_fallen_empire_starting_battle_fleet: is_machine_empire, fanatic materialist, fanatic spiritualist, fanatic xenophobe or militarist, fanatic xenophile
SIZE_CLASSES = {
    "massive_ship_fallen_empire": "fallen-titan",
    "large_ship_fallen_empire": "fallen-battleship",
    "small_ship_fallen_empire": "fallen-destroyer",
    "marauder_corvette": "marauder-corvette",
    "marauder_destroyer": "marauder-destroyer",
    "marauder_cruiser": "marauder-cruiser",
    "marauder_galleon": "marauder-galleon",
}
MARAUDER_OWNER = "marauder"
EXTRA_WEAPON_FILES = ("00_weapons_archaeotechnology.txt",)
EXTRA_LINES = {"DISRUPTOR": "disruptor", "TITAN_LASER": "titan-laser", "ARCHAEO_TITAN": "archaeo-titan"}
EXTRA_UTILITY_KINDS = (("DEFLECTOR", "shield"), ("REACTOR", "reactor"), ("THRUSTER", "thruster"))


def weapon_ids() -> dict[str, str]:
    return {key: f"{line}-{tier}" if size in tables_ships.SINGLE_SIZE else f"{line}-{size}-{tier}" for line, entries in tables_ships.WEAPON_MANIFEST.items() for size, tier, key in entries}


def utility_ids() -> dict[str, str]:
    return {key: row_id for _, _, _, _, row_id, key in tables_ships.UTILITY_MANIFEST}


def craft_ids() -> dict[str, str]:
    return {key: row_id for row_id, _, key in tables_ships.CRAFT_KEYS}


def slug(key: str) -> str:
    return key.lower().replace("_", "-")


def size_blocks() -> dict[str, dict[str, Any]]:
    return {key: source.named(block) for key, block in source.parse_many(SIZE_DIR) if isinstance(block, list)}


def section_blocks() -> dict[str, dict[str, Any]]:
    found: dict[str, dict[str, Any]] = {}
    for _, block in source.parse_many(SECTION_DIR):
        fields = source.named(block) if isinstance(block, list) else {}
        if "key" in fields:
            found[fields["key"]] = {**fields, "_entries": block}
    return found


def design_blocks(relative: str = FALLEN_DESIGN_FILE) -> dict[str, Any]:
    found = {}
    for key, block in source.parse(relative):
        if key == "ship_design" and isinstance(block, list):
            found[source.named(block)["name"]] = block
    return found


def fleet_branches() -> list[list[dict[str, Any]]]:
    effect = next(block for key, block in source.parse(FLEET_EFFECT_FILE) if key == FLEET_EFFECT)
    owner = next(value for key, value in source.pairs(effect) if key == "owner")
    branches = []
    for key, value in source.pairs(owner):
        if key not in ("if", "else_if"):
            continue
        fleet = next((entry for name, entry in source.pairs(value) if name == "create_random_fleet"), None)
        if fleet is None:
            continue
        designs = next(entry for name, entry in source.pairs(fleet) if name == "ship_designs")
        branches.append([{"name": source.named(entry)["design"], "weight": source.scalar(source.named(entry)["weight"]), "max": source.scalar(source.named(entry).get("max"), 0)} for _, entry in source.pairs(designs) if isinstance(entry, list)])
    return branches[: len(FALLEN_BRANCH_TYPES)]


class Collector:
    def __init__(self) -> None:
        self.weapon_templates = tables_ships.keyed("common/component_templates", (*tables_ships.WEAPON_FILES, *EXTRA_WEAPON_FILES))
        self.utility_templates = tables_ships.keyed("common/component_templates", tables_ships.UTILITY_FILES)
        self.weapons = weapon_ids()
        self.utilities = utility_ids()
        self.craft = craft_ids()
        self.extra_weapons: dict[str, dict[str, Any]] = {}
        self.extra_utilities: dict[str, dict[str, Any]] = {}

    def weapon(self, key: str) -> str:
        if key in self.weapons:
            return self.weapons[key]
        fields = self.weapon_templates[key]
        row_id = slug(key)
        line = next((name for marker, name in EXTRA_LINES.items() if marker in key), None)
        if line is None:
            raise SystemExit(f"{key}: no weapon line for an imported fallen design")
        cost = tables_ships.cost_of(fields, row_id) or {}
        size = tables_ships.WEAPON_SIZES[fields["size"]]
        self.extra_weapons[row_id] = tables_ships.weapon_row(row_id, line, size, 0, fields, [], cost)
        self.weapons[key] = row_id
        return row_id

    def utility(self, key: str, hull: str) -> str:
        if key in self.utilities:
            return self.utilities[key]
        fields = self.utility_templates[key]
        kind = next((kind for marker, kind in EXTRA_UTILITY_KINDS if marker in key), None)
        if kind is None:
            raise SystemExit(f"{key}: no utility kind for an imported fallen design")
        row_id = slug(key)
        cost = tables_ships.cost_of(fields, row_id) or {}
        slot = "fixed" if kind in ("reactor", "thruster") else str(fields["size"])
        self.extra_utilities[row_id] = tables_ships.utility_row(row_id, kind, slot, hull, 0, fields, [], cost)
        self.utilities[key] = row_id
        return row_id

    def classify(self, key: str) -> str:
        if key in self.craft:
            return "craft"
        if key in self.weapon_templates:
            return "weapon"
        return "utility"


def computer_id(key: str) -> str:
    role, tier = key.removeprefix("COMBAT_COMPUTER_").split("_", 1)
    names = {suffix: name for name, _, suffix in tables_ships.COMPUTER_TIERS}
    return f"computer-{role.lower()}-{names[tier]}"


def section_row(template: str, sections: dict[str, dict[str, Any]]) -> dict[str, Any]:
    fields = sections[template]
    slots = [source.named(value)["template"] for key, value in fields["_entries"] if key == "component_slot"]
    return {
        "id": template,
        "hull": "battleship",
        "position": fields["fits_on_slot"],
        "weapons": [tables_ships.SLOT_SIZES.get(slot, "large") for slot in slots],
        "utility": {size: source.scalar(fields.get(f"{size}_utility_slots"), 0) for size in ("small", "medium", "large", "aux")},
        "cost": tables_ships.cost_of(fields, template) or {},
        "prerequisites": [],
        "roles": [],
    }


def design_row(fallen: str, design_id: str, block: Any, collector: Collector, classes: dict[str, dict[str, Any]], sections: dict[str, dict[str, Any]]) -> tuple[dict[str, Any], dict[str, Any]]:
    fields = source.named(block)
    size = fields["ship_size"]
    ship_class = SIZE_CLASSES[size]
    hull = classes[ship_class]["hull"]
    parts: dict[str, list[str]] = {"weapons": [], "craft": [], "utilities": []}
    template = ""
    for key, value in source.pairs(block):
        if key != "section":
            continue
        template = source.named(value)["template"]
        for name, component in source.pairs(value):
            if name != "component":
                continue
            part = source.named(component)["template"]
            kind = collector.classify(part)
            if kind == "craft":
                parts["craft"].append(collector.craft[part])
            elif kind == "weapon":
                parts["weapons"].append(collector.weapon(part))
            else:
                parts["utilities"].append(collector.utility(part, hull))
    named = {"computer": "", "reactor": "", "thruster": "", "sensor": "", "ftl": ""}
    for key, part in source.pairs(block):
        if key != "required_component":
            continue
        if part.startswith("COMBAT_COMPUTER"):
            named["computer"] = computer_id(part)
        elif part.startswith("SENSOR"):
            named["sensor"] = collector.utility(part, hull)
        elif part.startswith("HYPER_DRIVE"):
            continue
        elif part.startswith(("JUMP_DRIVE", "PSI_JUMP")):
            named["ftl"] = collector.utility(part, hull)
        elif part.endswith("REACTOR"):
            named["reactor"] = collector.utility(part, hull)
        elif "THRUSTER" in part:
            named["thruster"] = collector.utility(part, hull)
    size_fields = size_blocks()[size]
    modifier = source.named(size_fields.get("modifier", []))
    ship_modifier = source.named(size_fields.get("ship_modifier", []))
    row = {
        "id": design_id,
        "owner": fallen,
        "ship": ship_class,
        "section": template,
        **named,
        **parts,
        "hullRegen": source.scalar(modifier.get("ship_hull_regen_add_perc"), 0),
        "armorRegen": source.scalar(modifier.get("ship_armor_regen_add_perc"), 0),
        "rangeMult": source.scalar(ship_modifier.get("ship_weapon_range_mult"), 0),
    }
    return row, section_row(template, sections)


def extract_designs(classes: dict[str, dict[str, Any]]) -> dict[str, Any]:
    collector = Collector()
    blocks = design_blocks()
    sections = section_blocks()
    designs: dict[str, dict[str, Any]] = {}
    section_rows: dict[str, dict[str, Any]] = {}
    fleets = []
    for fallen, branch in zip(FALLEN_BRANCH_TYPES, fleet_branches()):
        for entry in branch:
            row, section = design_row(fallen, f"{fallen}-{entry['name'].removeprefix('NAME_').lower()}", blocks[entry["name"]], collector, classes, sections)
            designs[row["id"]] = row
            section_rows[section["id"]] = section
            fleets.append({"type": fallen, "ship": row["id"], "weight": entry["weight"], "max": entry["max"]})
    for name, block in design_blocks(MARAUDER_DESIGN_FILE).items():
        ship_class = SIZE_CLASSES.get(source.named(block)["ship_size"])
        if ship_class is None:
            continue
        row, section = design_row(MARAUDER_OWNER, ship_class, block, collector, classes, sections)
        designs[row["id"]] = row
        section_rows[section["id"]] = section
    return {
        "actorDesigns": sorted(designs.values(), key=lambda row: row["id"]),
        "fallenFleets": fleets,
        "designSections": sorted(section_rows.values(), key=lambda row: row["id"]),
        "designWeapons": sorted(collector.extra_weapons.values(), key=lambda row: row["id"]),
        "designUtilities": sorted(collector.extra_utilities.values(), key=lambda row: row["id"]),
    }
