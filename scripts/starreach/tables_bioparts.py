from __future__ import annotations

import re
from functools import lru_cache
from typing import Any

import inline
import report
import source
import tables_bioships

TABLE = "bio-ships"
COMPONENTS = "common/component_templates"
WEAPON_FILES = ("00_biogenesis_weapons.txt", "00_shroud_weapons.txt")
UTILITY_FILES = ("00_biogenesis_utilities.txt", "00_biogenesis_special_utilities.txt")
STANDARD_PARTS = (
    "00_weapons_projectile.txt", "00_weapons_energy.txt", "00_weapons_missiles.txt", "00_weapons_pointdefence.txt", "00_weapons_extra_large.txt", "00_shroud_weapons.txt",
    "00_strike_craft.txt", "00_utilities.txt", "00_utilities_shields.txt", "00_utilities_reactors.txt", "00_utilities_thrusters.txt", "00_utilities_sensors.txt",
    "00_utilities_aux.txt", "00_utilities_drives.txt", "00_utilities_afterburners.txt", "00_utilities_aux_first_contact.txt", "00_utilities_roles.txt",
)
SIZE_TRIGGERS = ("mauler", "weaver", "harbinger", "stinger")
GENERIC_SIZES = ("corvette", "destroyer", "cruiser", "battleship", "titan")
SPECIAL_FAMILIES = ("MAULER", "WEAVER", "HARBINGER", "STINGER")
SPECIAL_LINES = ("PURSUIT", "BITER", "GROWTH_AURA", "BOOSTER", "INCUBATOR", "CHITIN", "RANGE", "FIRE_RATE")
BIO_ONLY_WEAPONS = (
    ("mandible", "launcher", 1, "MANDIBLE_1"), ("mandible", "launcher", 2, "MANDIBLE_2"), ("mandible", "launcher", 3, "MANDIBLE_3"),
    ("missile", "launcher", 1, "TORPEDO_BIO_SWARMER_MISSILE_1"), ("missile", "launcher", 2, "TORPEDO_BIO_SWARMER_MISSILE_2"),
)
PLAIN_WEAPON = re.compile(r"^(SMALL|MEDIUM|LARGE)_(MASS_DRIVER|AUTOCANNON|PLASMA)_(\d)$")
LASER_WEAPON = re.compile(r"^(SMALL|MEDIUM|LARGE)_(\w+)_LASER$")
PREFIXED_WEAPON = re.compile(r"^(ENERGY_TORPEDO|KINETIC_ARTILLERY|ENERGY_LANCE|ARC_EMITTER|MASS_ACCELERATOR|POINT_DEFENCE|FLAK_BATTERY)_(\d)$")
SHARED_WEAPONS = re.compile(r"^(MISSILE_\d|TORPEDO_\d|PERDITION_BEAM_TITAN)$")


@lru_cache(maxsize=1)
def size_names() -> dict[str, set[str]]:
    text = (source.INSTALL / tables_bioships_trigger_file()).read_text(encoding="utf-8-sig")
    found: dict[str, set[str]] = {}
    for name in (*SIZE_TRIGGERS, *GENERIC_SIZES):
        body = re.search(rf"^ship_uses_{name}_components = \{{(.*?)\n\}}\n", text, re.S | re.M)
        if body is None:
            raise SystemExit(f"ship_uses_{name}_components not found")
        found[name] = set(re.findall(r"is_ship_size = (\w+)", re.sub(r"#.*", "", body.group(1))))
    return found


def tables_bioships_trigger_file() -> str:
    return "common/scripted_triggers/07_scripted_triggers_ships.txt"


def all_hulls() -> dict[str, str]:
    import tables_ships

    return {**{hull: hull for hull in tables_ships.HULLS}, **tables_ships.EMBER_HULLS, **tables_bioships.BIO_HULLS}


def passes(entries: Any, bio: bool, size: str | None) -> bool:
    for key, value in entries if isinstance(entries, list) else []:
        if key == "OR" and not any(passes([item], bio, size) for item in value):
            return False
        if key == "NOR" and any(passes([item], bio, size) for item in value):
            return False
        if key == "NOT" and passes(value, bio, size):
            return False
        if key == "AND" and not passes(value, bio, size):
            return False
        if key == "from" and not passes(value, bio, size):
            return False
        if key == "country_uses_bio_ships" and (value == "yes") != bio:
            return False
        if size is not None and key == "is_ship_size" and value != size:
            return False
        if key == "is_arkship_ship" and value == "yes":
            return False
        match = re.fullmatch(r"ship_uses_(\w+)_components", key) if isinstance(key, str) else None
        if size is not None and match and match.group(1) in size_names() and (size in size_names()[match.group(1)]) != (value == "yes"):
            return False
    return True


def withheld_from_bio(fields: dict[str, Any]) -> bool:
    return not passes(fields.get("potential", []), True, None)


def hulls_for(fields: dict[str, Any], bio_only: bool) -> list[str]:
    sizes = {hull: key for hull, key in all_hulls().items() if (not bio_only or hull in tables_bioships.BIO_HULLS)}
    allowed = [hull for hull, key in sizes.items() if passes(fields.get("potential", []), True, key)]
    return [] if len(allowed) == len(sizes) else allowed


def expanded(fields: dict[str, Any]) -> dict[str, Any]:
    merged: dict[str, Any] = {}
    for key, value in fields["_entries"]:
        if key == "inline_script":
            call = inline.inline_call(value)
            if call is not None:
                merged.update(source.named(inline.expand(call[0], call[1])))
        else:
            merged[key] = value
    merged["_entries"] = fields["_entries"]
    return merged


def bio_weapon_key(key: str) -> str | None:
    if SHARED_WEAPONS.match(key):
        return None
    plain = PLAIN_WEAPON.match(key)
    if plain:
        return f"{plain.group(1)}_BIO_{plain.group(2)}_{plain.group(3)}"
    laser = LASER_WEAPON.match(key)
    if laser:
        return f"{laser.group(1)}_{laser.group(2)}_BIO_LASER"
    prefixed = PREFIXED_WEAPON.match(key)
    if prefixed:
        return f"BIO_{prefixed.group(1)}_{prefixed.group(2)}"
    swarmer = re.fullmatch(r"SWARMER_MISSILE_(\d)", key)
    if swarmer:
        return f"MEDIUM_BIO_SWARMER_MISSILE_{swarmer.group(1)}"
    if key == "PSIONIC_LIGHTNING":
        return "BIO_PSIONIC_LIGHTNING"
    if key == "PSIONIC_TORPEDO":
        return "BIO_PSIONIC_TORPEDO"
    disruptor = re.fullmatch(r"(SMALL|MEDIUM)_PSIONIC_DISRUPTOR", key)
    if disruptor:
        return f"{disruptor.group(1)}_BIO_PSIONIC_DISRUPTOR"
    raise SystemExit(f"no bio counterpart rule for weapon {key}")


def weapon_rows() -> tuple[list[dict[str, Any]], list[str], list[dict[str, Any]]]:
    import tables_ships

    standard = tables_ships.keyed(COMPONENTS, tables_ships.WEAPON_FILES)
    bio = tables_ships.keyed(COMPONENTS, WEAPON_FILES)
    rows: list[dict[str, Any]] = []
    withheld: list[str] = []
    restricted: list[dict[str, Any]] = []
    for line, entries in tables_ships.WEAPON_MANIFEST.items():
        for size, tier, key in entries:
            row_id = f"{line}-{tier}" if size in tables_ships.SINGLE_SIZE else f"{line}-{size}-{tier}"
            bio_key = bio_weapon_key(key)
            if bio_key is None:
                limit = hulls_for(standard[key], False)
                if limit:
                    restricted.append({"id": row_id, "hulls": limit})
                continue
            if not withheld_from_bio(standard[key]):
                raise SystemExit(f"{key} has a bio counterpart but is not withheld from bio ships")
            withheld.append(row_id)
            bio_fields = bio.get(bio_key)
            if bio_fields is None:
                report.exclude_row(TABLE, f"bio-{row_id}", f"{bio_key} is not in the bio weapon files")
                continue
            row = built_weapon(f"bio-{row_id}", line, size, tier, bio_fields)
            if row is not None:
                rows.append(row)
                limit = hulls_for(bio_fields, True)
                if limit:
                    restricted.append({"id": row["id"], "hulls": limit})
    for line, size, tier, key in BIO_ONLY_WEAPONS:
        row_id = f"{line}-{tier}" if line == "mandible" else f"bio-{line}-{size}-{tier}"
        row = built_weapon(row_id, line, size, tier, bio[key])
        if row is not None:
            rows.append(row)
            limit = hulls_for(bio[key], True)
            if limit:
                restricted.append({"id": row["id"], "hulls": limit})
    return rows, withheld, restricted


def built_weapon(row_id: str, line: str, size: str, tier: int, fields: dict[str, Any]) -> dict[str, Any] | None:
    import tables_ships

    techs = tables_ships.prerequisite_techs(fields)
    if tables_ships.missing_techs(techs):
        report.exclude_row(TABLE, row_id, f"unlock tech {tables_ships.missing_techs(techs)} is outside the tree")
        return None
    cost = tables_ships.cost_of(fields, row_id)
    if cost is None:
        return None
    if tables_ships.WEAPON_SIZES[fields["size"]] != size:
        raise SystemExit(f"{fields['key']} is {fields['size']}, expected {size}")
    return tables_ships.weapon_row(row_id, line, size, tier, fields, techs, cost)


def craft_rows() -> tuple[list[dict[str, Any]], list[str]]:
    import tables_ships

    standard = tables_ships.keyed(COMPONENTS, tables_ships.STRIKE_CRAFT_FILES)
    bio = tables_ships.keyed(COMPONENTS, WEAPON_FILES)
    rows: list[dict[str, Any]] = []
    withheld: list[str] = []
    for row_id, tier, key in tables_ships.CRAFT_KEYS:
        if not withheld_from_bio(standard[key]):
            continue
        withheld.append(row_id)
        bio_fields = bio.get(f"BIO_{key}")
        if bio_fields is None:
            report.exclude_row(TABLE, f"bio-{row_id}", f"BIO_{key} is not in the bio weapon files")
            continue
        techs = tables_ships.prerequisite_techs(bio_fields)
        if tables_ships.missing_techs(techs):
            report.exclude_row(TABLE, f"bio-{row_id}", f"unlock tech {tables_ships.missing_techs(techs)} is outside the tree")
            continue
        cost = tables_ships.cost_of(bio_fields, f"bio-{row_id}")
        if cost is None:
            continue
        rows.append(tables_ships.craft_row(f"bio-{row_id}", tier, bio_fields, techs, cost))
    return rows, withheld


def bio_utility_key(kind: str, key: str) -> str | None:
    if kind == "armor":
        return key.replace("_ARMOR_", "_BIO_ARMOR_")
    if kind == "shield":
        return key.replace("_PSI_SHIELD", "_PSI_BIO_SHIELD") if key.endswith("_PSI_SHIELD") else key.replace("_SHIELD_", "_BIO_SHIELD_")
    if kind == "reactor":
        return re.sub(r"^(\w+?)_(FISSION|FUSION|COLD_FUSION|ANTIMATTER|ZERO_POINT)_REACTOR$", r"\1_BIO_\2_REACTOR", key)
    if kind == "thruster":
        return key.replace("SHIP_THRUSTER", "BIO_SHIP_THRUSTER")
    if kind == "sensor":
        return key.replace("SENSOR_", "BIOSHIP_SENSOR_")
    if kind == "jump-drive":
        return f"BIO_{key}"
    return None


def utility_rows() -> tuple[list[dict[str, Any]], list[str]]:
    import tables_ships

    standard = tables_ships.keyed(COMPONENTS, tables_ships.UTILITY_FILES)
    bio = tables_ships.keyed(COMPONENTS, UTILITY_FILES + ("00_utilities_thrusters.txt", "00_utilities_sensors.txt", "00_utilities_drives.txt"))
    rows: list[dict[str, Any]] = []
    withheld: list[str] = []
    for kind, slot, hull, tier, row_id, key in tables_ships.UTILITY_MANIFEST:
        if not withheld_from_bio(standard[key]):
            continue
        withheld.append(row_id)
        bio_key = bio_utility_key(kind, key)
        fields = bio.get(bio_key) if bio_key is not None else None
        if fields is None:
            report.exclude_row(TABLE, f"bio-{row_id}", f"no bio counterpart {bio_key} of {key}")
            continue
        fields = expanded(fields)
        techs = tables_ships.prerequisite_techs(fields)
        if tables_ships.missing_techs(techs):
            report.exclude_row(TABLE, f"bio-{row_id}", f"unlock tech {tables_ships.missing_techs(techs)} is outside the tree")
            continue
        cost = tables_ships.cost_of(fields, f"bio-{row_id}")
        if cost is None:
            continue
        rows.append({**tables_ships.utility_row(f"bio-{row_id}", kind, slot, hull, tier, fields, techs, cost), "upkeepFood": 0})
    return rows, withheld


def special_rows() -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    import tables_ships

    templates = tables_ships.keyed(COMPONENTS, ("00_biogenesis_special_utilities.txt",))
    rows: list[dict[str, Any]] = []
    restricted: list[dict[str, Any]] = []
    for family in SPECIAL_FAMILIES:
        for line in SPECIAL_LINES:
            for tier in (1, 2):
                key = f"{family}_{line}_{tier}"
                if key not in templates:
                    continue
                fields = templates[key]
                techs = tables_ships.prerequisite_techs(fields)
                if tables_ships.missing_techs(techs):
                    raise SystemExit(f"{key} needs techs outside the tree: {tables_ships.missing_techs(techs)}")
                cost = tables_ships.cost_of(fields, key.lower())
                if cost is None:
                    raise SystemExit(f"{key} cost outside the kept resources")
                row = tables_ships.utility_row(key.lower().replace("_", "-"), "special", "small", "any", tier, fields, techs, cost)
                rows.append(row)
                restricted.append({"id": row["id"], "hulls": hulls_for(fields, True)})
    return rows, restricted


def computer_rows() -> tuple[list[dict[str, Any]], list[str]]:
    import tables_ships

    standard = tables_ships.keyed(COMPONENTS, (tables_ships.COMPUTER_FILE,))
    bio = tables_ships.keyed(COMPONENTS, ("00_biogenesis_utilities.txt",))
    hulls = tables_ships.role_hulls()
    rows: list[dict[str, Any]] = []
    withheld: list[str] = []
    default = tables_ships.computer_row("bio-computer-default", "default", 0, "BIO_COMBAT_COMPUTER_DEFAULT", bio, list(tables_bioships.BIO_HULLS))
    if default is not None:
        rows.append(default)
    withheld.append("computer-default")
    for role in tables_ships.BIO_COMPUTER_ROLES:
        for name, tier, suffix in tables_ships.COMPUTER_TIERS:
            key = f"COMBAT_COMPUTER_{role.upper()}_{suffix}"
            if key in standard:
                if not withheld_from_bio(standard[key]):
                    raise SystemExit(f"{key} is not withheld from bio ships")
                withheld.append(f"computer-{role}-{name}")
            if f"BIO_{key}" not in bio:
                continue
            row = tables_ships.computer_row(f"bio-computer-{role}-{name}", role, tier, f"BIO_{key}", bio, [hull for hull in hulls[role] if hull in tables_bioships.BIO_HULLS])
            if row is not None:
                rows.append(row)
    return rows, withheld


def extract_parts() -> dict[str, Any]:
    weapons, weapon_withheld, restricted = weapon_rows()
    craft, craft_withheld = craft_rows()
    utilities, utility_withheld = utility_rows()
    specials, special_restricted = special_rows()
    computers, computer_withheld = computer_rows()
    return {
        "weapons": weapons,
        "craft": craft,
        "utilities": utilities + specials,
        "computers": computers,
        "withheld": [{"id": row_id} for row_id in weapon_withheld + craft_withheld + utility_withheld + computer_withheld],
        "restrictions": restricted + special_restricted,
    }
