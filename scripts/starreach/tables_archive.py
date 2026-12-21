from __future__ import annotations

import csv
from functools import lru_cache
from typing import Any

import inline
import modifiers
import output
import renames
import report
import source
import tables_actors
import tables_fauna
import tables_policies
import tables_ships
import triggers

TABLE = "archive"
SPECIMEN_FILE = "common/specimens/specimens.txt"
MUTATION_FILES = ("common/mutations/mutations.txt", "common/mutations/unique_mutations.txt")
COMPONENT_DIR = "common/component_templates"
COMPONENT_FILES = (
    "01_mutation_weapon_components.txt", "01_mutation_utilities_components.txt", "01_mutation_strike_craft_components.txt", "01_mutation_unique_components.txt",
)
MUTATION_CSV = "common/component_templates/mutation_weapon_components.csv"
RARITY_FILE = "common/static_modifiers/21_static_modifiers_grand_archive.txt"
SHIP_SIZE_FILES = ("06_crystal_entities", "07_space_monsters", "26_grand_archive")
GRAND_ARCHIVE_VARIABLES = "common/scripted_variables/07_scripted_variables_grand_archive.txt"
RARITIES = ("common", "rare", "epic", "exceptional")
SIZES = ("small", "medium", "large", "extra_large")
CATEGORIES = {
    "crystalline_entity": ("crystalline-entity", "NAME_Small_Crystal_Entity_Blue"),
    "space_amoeba": ("space-amoeba", "NAME_Small_Space_Organism_Blue"),
    "tiyanki": ("tiyanki", "NAME_Tiyanki_Hatchling"),
    "voidworm": ("voidworm", "NAME_Voidworms_Nymph"),
    "cutholoid": ("cutholoid", "NAME_Cutholoids_Hatchling"),  # M39b
}
EXCLUDED_CATEGORIES: dict[str, str] = {}
UTILITY_EFFECTS = {
    "ship_armor_add": ("armor", 1),
    "ship_armor_mult": ("armorMult", 1),
    "ship_shield_add": ("shield", 1),
    "ship_shield_mult": ("shieldMult", 1),
    "ship_shield_regen_add_static": ("shieldRegen", 1),
    "ship_evasion_mult": ("evasionMult", 1),
    "ship_speed_mult": ("speedMult", 1),
    "ship_hull_add": ("hullAdd", 1),
    "ship_hull_mult": ("hullMult", 1),
    "ship_accuracy_add": ("accuracy", 0.01),
    "ship_armor_hardening_add": ("armorHardening", 1),
    "ship_shield_hardening_add": ("shieldHardening", 1),
    "ship_tracking_add": ("tracking", 0.01),
    "ship_cloaking_strength_add": ("cloak", 1),
    "ship_fire_rate_mult": ("fireRate", 1),
    "ship_weapon_damage": ("weaponDamage", 1),
}
RARITY_EFFECTS = {
    "ship_hull_mult": "hullMult", "ship_armor_mult": "armorMult", "ship_shield_mult": "shieldMult", "ship_armor_hardening_add": "armorHardening",
    "ship_shield_hardening_add": "shieldHardening", "ship_weapon_damage": "weaponDamage", "ship_speed_mult": "speedMult", "ship_evasion_mult": "evasionMult",
}
STORAGE_SLOTS_DEFINE = "COLLECTION_STORAGE_SLOTS_COUNT"
DAYS_PER_YEAR = 360

# Documented engine rules (everything else comes from the files):
# upkeepEnergy: the specimen upkeep inline scripts (inline_scripts/grand_archive/specimen_upkeeps/specimen_upkeep_<rarity>.txt) are 2 / 4 / 6 / 8 energy,
#   multiplied by value:grand_archive_size_effect (script_values/05_script_values_grand_archive.txt 79-90): 1 + 0.005 x max(0, empire size - 100).
# upkeepInStorage: the model charges and applies specimens only while they are exhibited (loc SPECIMEN_EFFECTS_DISABLED_IN_STORAGE, grand_archive_l_english.yml 1281).
# costShare: component_dynamic_cost (script_values 553-572) multiplies COST by ship_size_cost_resource_percent of the ship, read as the resource's share of the hull's cost.
# hatchAge: the creature designer builds stage one of a DNA chain (the first design with creature_designer_template); tech_improved_incubators and tech_metabolic_gases
#   (00_grand_archive_tech.txt 313-445) carry no modifier in the files and are not in the tree.
# ageYears: space_fauna_values age_threshold is read in years (loc CRITTER_DETAILS_AGE "Age: $AGE$ years", grand_archive_l_english.yml 1423).
DOCUMENTED = {"sizeEffectBase": 0.005, "sizeEffectOffset": 100, "upkeepEnergy": [2, 4, 6, 8]}


def rarity_of(block: Any) -> str:
    for key, value in source.pairs(block):
        if key == "inline_script":
            call = inline.inline_call(value)
            if call and "RARITY" in call[1]:
                return call[1]["RARITY"]
    raise SystemExit("specimen without rarity")


def passive_rows(block: Any, row: str) -> list[dict[str, Any]]:
    rows = []
    for raw in tables_policies.blocks_named(block, "triggered_country_modifier"):
        predicate = tables_policies.compiled(source.named(raw).get("potential", []), TABLE, row, "potential")
        if predicate is None or triggers.is_const(predicate, False):
            continue
        mapped = modifiers.map_modifiers([item for item in raw if item[0] not in ("potential", "mult")], TABLE, row)
        if mapped:
            rows.append({"when": predicate, "modifiers": mapped})
    return rows


def produces_of(block: Any, row: str) -> dict[str, float]:
    found: dict[str, float] = {}
    for key, raw in source.pairs(source.named(source.named(block).get("resources", [])).get("produces", [])):
        ours = renames.resource(key)
        if ours is None:
            report.unmapped_modifier(TABLE, row, f"produces:{key}")
            continue
        found[ours] = found.get(ours, 0) + source.scalar(raw)
    return found


def specimen_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(SPECIMEN_FILE):
        if not isinstance(block, list):
            continue
        fields = source.named(block)
        row_id = renames.generic(key)
        rows.append({
            "id": row_id,
            "type": fields["type"].replace("_", "-"),
            "rarity": rarity_of(block),
            "tradable": fields.get("is_tradable", "yes") != "no",
            "sellable": fields.get("is_sellable", "yes") != "no",
            "passive": passive_rows(block, row_id),
            "produces": produces_of(block, row_id),
        })
    return output.sorted_rows(rows)


def flatten(block: Any) -> list[Any]:
    entries: list[Any] = []
    for item in block:
        key, value = item
        call = inline.inline_call(value) if key == "inline_script" else None
        if call and "COST" not in call[1] and call[0].startswith("grand_archive/mutations/"):
            entries.extend(flatten(inline.expand(call[0], call[1])))
        else:
            entries.append(item)
    return entries


@lru_cache(maxsize=1)
def components() -> dict[str, tuple[str, list[Any]]]:
    found: dict[str, tuple[str, list[Any]]] = {}
    for name in COMPONENT_FILES:
        for kind, block in source.parse(f"{COMPONENT_DIR}/{name}"):
            if not isinstance(block, list) or not kind.endswith("component_template"):
                continue
            entries = flatten(block)
            fields = source.named(entries)
            if "key" in fields:
                found[fields["key"]] = (kind, entries)
    return found


@lru_cache(maxsize=1)
def mutation_csv() -> dict[str, dict[str, float]]:
    text = (source.INSTALL / MUTATION_CSV).read_text(encoding="utf-8-sig", errors="ignore")
    lines = [line for line in text.splitlines() if line and not line.startswith("#")]
    reader = csv.DictReader(lines, delimiter=";")
    return {row["key"]: {name: float(value) for name, value in row.items() if name and name != "key" and value not in (None, "")} for row in reader}


def cost_base(entries: list[Any]) -> tuple[float, dict[str, float]]:
    dynamic = 0.0
    strategic: dict[str, float] = {}
    for key, value in entries:
        if key != "resources":
            continue
        for inner, raw in source.pairs(value):
            if inner == "inline_script":
                call = inline.inline_call(raw)
                if call and "COST" in call[1]:
                    dynamic = source.scalar(call[1]["COST"])
            elif inner == "cost" and isinstance(raw, list):
                scale = source.scalar(source.named(raw).get("mult"), 1)
                for resource, amount in source.pairs(raw):
                    ours = renames.resource(resource) if resource != "mult" else None
                    if ours is not None and isinstance(amount, str) and source.scalar(amount) > 0:
                        strategic[ours] = strategic.get(ours, 0) + source.scalar(amount) * scale
    return dynamic, strategic


def component_id(key: str) -> str:
    return key.lower().replace("_", "-")


def missing(techs: list[str]) -> list[str]:
    return tables_ships.missing_techs(techs)


def weapon_row(key: str, entries: list[Any], row_id: str) -> dict[str, Any] | None:
    fields = source.named(entries)
    stats = mutation_csv().get(key)
    if stats is None:
        report.exclude_row(TABLE, row_id, "no row in mutation_weapon_components.csv")
        return None
    dynamic, strategic = cost_base(entries)
    return {
        "id": row_id,
        "line": "mutation",
        "size": tables_ships.WEAPON_SIZES[fields["size"].lower()],
        "damageType": tables_ships.damage_type(fields, row_id),
        "tier": 1,
        "prerequisites": [tables_ships.tech_id(tech) for tech in tables_ships.prerequisite_techs(fields)],
        "cost": {},
        "power": 0,
        "minDamage": stats["min_damage"],
        "maxDamage": stats["max_damage"],
        "hullDamage": stats["hull_damage"],
        "shieldDamage": stats["shield_damage"],
        "shieldPenetration": stats["shield_penetration"],
        "armorDamage": stats["armor_damage"],
        "armorPenetration": stats["armor_penetration"],
        "cooldown": stats["cooldown"],
        "accuracy": stats["accuracy"],
        "tracking": stats["tracking"],
        "projectileHealth": stats.get("missile_health", 0),
        "range": stats["range"],
        "roles": tables_ships.role_tags(fields),
        "costBase": dynamic,
        "strategic": strategic,
    }


def craft_row(entries: list[Any], row_id: str) -> dict[str, Any]:
    fields = source.named(entries)
    damage = source.named(fields["damage"])
    dynamic, strategic = cost_base(entries)
    return {
        "id": row_id,
        "tier": 1,
        "prerequisites": [tables_ships.tech_id(tech) for tech in tables_ships.prerequisite_techs(fields)],
        "cost": {},
        "power": 0,
        "count": source.scalar(fields["count"]),
        "launchTime": source.scalar(fields["launch_time"]),
        "health": source.scalar(fields["health"]),
        "regen": source.scalar(fields["regeneration_per_day"]),
        "minDamage": source.scalar(damage["min"]),
        "maxDamage": source.scalar(damage["max"]),
        "cooldown": source.scalar(fields["cooldown"]),
        "accuracy": source.scalar(fields["accuracy"]),
        "tracking": source.scalar(fields["tracking"]),
        "armorDamage": source.scalar(fields.get("armor_damage"), 1),
        "shieldPenetration": source.scalar(fields.get("shield_penetration"), 0),
        "range": source.scalar(fields["engagement_range"]),
        "roles": tables_ships.role_tags(fields),
        "costBase": dynamic,
        "strategic": strategic,
    }


def utility_effects(entries: list[Any], row_id: str) -> dict[str, float]:
    found: dict[str, float] = {}
    for block_name in ("modifier", "ship_modifier"):
        for key, raw in entries:
            if key != block_name or not isinstance(raw, list):
                continue
            for name, amount in source.pairs(raw):
                if not isinstance(amount, str):
                    continue
                entry = UTILITY_EFFECTS.get(name)
                if entry is None:
                    report.unmapped_modifier(TABLE, row_id, name)
                    continue
                found[entry[0]] = found.get(entry[0], 0) + source.scalar(amount) * entry[1]
    return found


def utility_row(key: str, entries: list[Any], row_id: str) -> dict[str, Any]:
    fields = source.named(entries)
    dynamic, strategic = cost_base(entries)
    return {
        "id": row_id,
        "prerequisites": [tables_ships.tech_id(tech) for tech in tables_ships.prerequisite_techs(fields)],
        "effects": utility_effects(entries, row_id),
        "costBase": dynamic,
        "strategic": strategic,
    }


def mutation_blocks() -> list[tuple[str, str, Any]]:
    found = []
    for file in MUTATION_FILES:
        for key, block in source.parse(file):
            if isinstance(block, list) and "type" in source.named(block):
                found.append((file, key, block))
    return found


def build_mutations() -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    parts = components()
    weapons: dict[str, dict[str, Any]] = {}
    craft: dict[str, dict[str, Any]] = {}
    utilities: dict[str, dict[str, Any]] = {}
    mutations: list[dict[str, Any]] = []
    for file, key, block in mutation_blocks():
        fields = source.named(block)
        row_id = renames.generic(key)
        slots = source.named(fields["ship_components"])
        built: dict[str, str] = {}
        techs: set[str] = set()
        raw: set[str] = set()
        usable = True
        for size in SIZES:
            component = slots.get(size)
            if component is None:
                continue
            component = component.strip('"')
            kind, entries = parts[component]
            cid = component_id(component)
            if kind == "weapon_component_template":
                row = weapons.get(cid) or weapon_row(component, entries, cid)
                if row is None:
                    usable = False
                    break
                weapons[cid] = row
            elif kind == "strike_craft_component_template":
                row = craft.get(cid) or craft_row(entries, cid)
                craft[cid] = row
            else:
                row = utilities.get(cid) or utility_row(component, entries, cid)
                utilities[cid] = row
            techs |= set(row["prerequisites"])
            raw |= set(tables_ships.prerequisite_techs(source.named(entries)))
            built[size] = cid
        needed = sorted(techs)
        lost = missing(sorted(raw))
        if lost:
            report.exclude_row(TABLE, row_id, f"unlock tech {lost} is outside the tree")
            usable = False
        if not usable:
            continue
        mutations.append({
            "id": row_id,
            "type": fields["type"],
            "upgradesTo": renames.generic(fields["upgrades_to"].strip('"')) if "upgrades_to" in fields else "",
            "unique": fields.get("is_unique") == "yes",
            "disables": fields.get("component_slot_size_to_disable", ""),
            "sizes": built,
            "prerequisites": needed,
        })
    return output.sorted_rows(mutations), output.sorted_rows(list(weapons.values())), output.sorted_rows(list(craft.values())), output.sorted_rows(list(utilities.values()))


def pruned_mutations(mutations: list[dict[str, Any]], used: set[str]) -> tuple[list[dict[str, Any]], set[str]]:
    kept = {row["id"] for row in mutations}
    rows = []
    for row in mutations:
        if row["upgradesTo"] and row["upgradesTo"] not in kept:
            row = {**row, "upgradesTo": ""}
        rows.append(row)
        used |= set(row["sizes"].values())
    return rows, used


@lru_cache(maxsize=1)
def design_table() -> dict[str, tuple[Any, str]]:
    found: dict[str, tuple[Any, str]] = {}
    for key, block in source.parse_many(tables_actors.DESIGN_DIR):
        if key != "ship_design" or not isinstance(block, list):
            continue
        fields = source.named(block)
        if isinstance(fields.get("name"), str):
            found.setdefault(fields["name"], (block, fields.get("ship_size", "")))
    return found


@lru_cache(maxsize=1)
def size_blocks() -> dict[str, Any]:
    found: dict[str, Any] = {}
    for name in SHIP_SIZE_FILES:
        for key, block in source.parse(f"common/ship_sizes/{name}.txt"):
            if isinstance(block, list):
                found.setdefault(key, block)
    return found


def dna_category(block: Any) -> str | None:
    potential = source.named(source.named(block).get("potential_country", []))
    return source.named(potential.get("has_dna", [])).get("ship_category")


def upkeep_of(block: Any) -> dict[str, float]:
    found: dict[str, float] = {}
    for key, raw in source.pairs(source.named(block).get("resources", [])):
        if key == "inline_script":
            call = inline.inline_call(raw)
            if call and "UPKEEP" in call[1]:
                found[renames.resource(call[1]["RESOURCE"])] = source.scalar(call[1]["UPKEEP"])
    return found


def cost_of(block: Any) -> dict[str, float]:
    cost = source.named(source.named(source.named(block).get("resources", [])).get("cost", []))
    scale = source.scalar(cost.get("mult"), 1)
    return {renames.resource(key): source.scalar(amount) * scale for key, amount in cost.items() if key != "mult" and renames.resource(key) is not None}


def culling_of(block: Any) -> dict[str, float]:
    values = source.named(source.named(block).get("space_fauna_values", []))
    produces = source.named(source.named(values.get("culling_value", [])).get("produces", []))
    return {renames.resource(key): source.scalar(amount) for key, amount in produces.items() if renames.resource(key) is not None}


def natural_weapon(design: str, row_id: str) -> dict[str, Any] | None:
    stats = tables_fauna.design_stats(design)
    if stats["damage"] <= 0:
        return None
    block = tables_fauna.design_blocks()[design]
    best: tuple[float, str, dict[str, float]] | None = None
    for template in tables_fauna.design_components(block):
        row = tables_fauna.weapon_stats().get(template)
        if row is not None and (best is None or tables_fauna.weapon_damage(template) > best[0]):
            best = (tables_fauna.weapon_damage(template), template, row)
    if best is None:
        report.exclude_row(TABLE, row_id, "natural attack is strike craft only")
        return None
    _, template, row = best
    fields = source.named(tables_fauna.component_blocks()[template])
    cooldown = row["cooldown"]
    return {
        "id": row_id,
        "line": "mutation",
        "size": "large",
        "damageType": tables_ships.damage_type(fields, row_id),
        "tier": 1,
        "prerequisites": [],
        "cost": {},
        "power": 0,
        "minDamage": round(stats["damage"] * cooldown, 4),
        "maxDamage": round(stats["damage"] * cooldown, 4),
        "hullDamage": row["hull_damage"],
        "shieldDamage": row["shield_damage"],
        "shieldPenetration": row["shield_penetration"],
        "armorDamage": row["armor_damage"],
        "armorPenetration": row["armor_penetration"],
        "cooldown": cooldown,
        "accuracy": row["accuracy"],
        "tracking": row["tracking"],
        "projectileHealth": row.get("missile_health", 0),
        "range": row["range"],
        "roles": tables_ships.role_tags(fields),
        "costBase": 0,
        "strategic": {},
    }


def stage_chain(first: str, category: str) -> list[str]:
    chain = []
    name: str | None = first
    while name is not None:
        block, size = design_table()[name]
        if dna_category(size_blocks()[size]) != category:
            break
        chain.append(name)
        upgrade = source.named(block).get("upgrades_to")
        name = (upgrade[0] if isinstance(upgrade, list) else upgrade) if upgrade else None
    return chain


def stage_row(design: str, category: str) -> tuple[dict[str, Any], dict[str, Any] | None]:
    block, size_key = design_table()[design]
    size = size_blocks()[size_key]
    fields = source.named(size)
    modifier = source.named(fields.get("modifier", []))
    age = source.named(source.named(fields["space_fauna_values"]).get("age_threshold", []))
    design_id = tables_fauna.design_id(design)
    stats = tables_fauna.design_stats(design_id)
    naval = source.scalar(fields.get("size_multiplier"), 1)
    natural = natural_weapon(design_id, f"natural-{design_id}")
    return {
        "id": design_id,
        "category": category,
        "hull": tables_actors.hull_for(naval),
        "hp": source.scalar(fields["max_hitpoints"]) + stats["hullAdd"],
        "armorAdd": source.scalar(modifier.get("ship_armor_add"), 0) + stats["armorAdd"],
        "shieldAdd": source.scalar(modifier.get("ship_shield_add"), 0),
        "shieldRegenAdd": source.scalar(modifier.get("ship_shield_regen_add_static"), 0),
        "evasionAdd": source.scalar(modifier.get("ship_evasion_add"), 0),
        "speed": source.scalar(fields["max_speed"]),
        "navalSize": naval,
        "buildDays": source.scalar(fields["base_buildtime"]),
        "mutationSize": fields["mutation_components_size"],
        "cost": cost_of(size),
        "upkeep": upkeep_of(size),
        "culling": culling_of(size),
        "ageMin": source.scalar(age.get("min"), 0),
        "ageMax": source.scalar(age.get("max"), 0),
        "natural": natural["id"] if natural is not None else "",
    }, natural


def creature_rows() -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    rows: list[dict[str, Any]] = []
    naturals: list[dict[str, Any]] = []
    for category, (slug, first) in CATEGORIES.items():
        stages = []
        for design in stage_chain(first, category):
            row, natural = stage_row(design, category)
            stages.append(row)
            if natural is not None:
                naturals.append(natural)
        rows.append({"id": slug, "category": category, "stages": stages})
    for category, reason in EXCLUDED_CATEGORIES.items():
        report.exclude_row(TABLE, category, reason)
    return rows, naturals


def rarity_buffs() -> list[dict[str, Any]]:
    blocks = dict(source.parse(RARITY_FILE))
    rows = []
    for rarity in RARITIES:
        fields = source.named(blocks[f"space_critter_rarity_{rarity}"])
        row: dict[str, Any] = {"id": rarity}
        for name, field in RARITY_EFFECTS.items():
            row[field] = source.scalar(fields.get(name), 0)
        rows.append(row)
    return rows


def constants() -> dict[str, Any]:
    defines = source.defines()
    return {
        "exhibitions": source.define("GRAND_ARCHIVE_EXHIBITIONS_COUNT"),
        "exhibits": source.define("GRAND_ARCHIVE_EXHIBITS_COUNT"),
        "storageSlots": source.define(STORAGE_SLOTS_DEFINE),
        "cooldownDays": source.define("SPECIMEN_STORAGE_COOLDOWN_DAYS"),
        "types": [value.replace("_", "-") for value in defines["SPECIMEN_TYPES"]],
        "sellValues": source.define("SELL_SPECIMEN_ENERGY_VALUES"),
        "unlockCosts": source.define("EXHIBIT_UNLOCK_COSTS"),
        "tradeMult": source.define("TRADE_VALUE_SPECIMEN_MULT"),
        "completeMult": source.define("TRADE_VALUE_SPECIMEN_COMPLETE_CATEGORY_MULT"),
        "emptyMult": source.define("TRADE_VALUE_SPECIMEN_EMPTY_CATEGORY_MULT"),
        "minRelation": source.define("MIN_RELATION_TO_TRADE_SPECIMENS"),
        "tradeFlagDays": source.define("SPECIMEN_TRADE_FLAG_DAYS"),
        "rarityModifiers": [source.define(f"RARITY_MODIFIER_{name.upper()}") for name in RARITIES],
        "vivariumCapacity": source.variable("grand_archive_vivarium_capacity"),
        "costScaling": source.variable("fauna_cost_scaling"),
        "uniqueThreshold": source.variable("unique_mutation_space_fauna_special_project_clone_threshold"),
        "mutationPreferences": source.define("CREATURE_DESIGNER_MUTATION_TYPE_PREFERENCES"),
        "upkeepEnergyPerCost": 0.00624,
        "upkeepResourcePerCost": 0.0015,
        "sizeEffectBase": DOCUMENTED["sizeEffectBase"],
        "sizeEffectOffset": DOCUMENTED["sizeEffectOffset"],
        "upkeepEnergy": DOCUMENTED["upkeepEnergy"],
        "rarities": list(RARITIES),
        "daysPerYear": DAYS_PER_YEAR,
    }


def extract_archive() -> dict[str, Any]:
    mutations, weapons, craft, utilities = build_mutations()
    mutations, used = pruned_mutations(mutations, set())
    creatures, naturals = creature_rows()
    return {
        "constants": [constants()],
        "specimens": specimen_rows(),
        "mutations": mutations,
        "mutationWeapons": [row for row in weapons if row["id"] in used] + naturals,
        "mutationCraft": [row for row in craft if row["id"] in used],
        "mutationUtilities": [row for row in utilities if row["id"] in used],
        "creatures": creatures,
        "rarityBuffs": rarity_buffs(),
    }
