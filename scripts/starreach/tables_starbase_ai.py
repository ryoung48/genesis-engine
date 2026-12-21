from __future__ import annotations

from typing import Any

import report
import source
import tables_ship_preferences
import triggers
from source import cw

TABLE = "starbases"
TYPE_FILE = "common/starbase_types/00_starbase_types.txt"
WEIGHT_SCRIPT = "common/inline_scripts/starbase_modules/ship_construction_ai_weight.txt"
START_FILE = "events/game_start.txt"
VOID_DWELLER_FILE = "common/scripted_effects/01_start_of_game_effects.txt"
TRUE: dict[str, Any] = {"op": "const", "value": True}
FALSE: dict[str, Any] = {"op": "const", "value": False}
OWNER_KEYS = ("owner", "owner?")
BLOCK_OPS = {"AND": "and", "OR": "or"}
NEGATED_OPS = {"NOT": "and", "NOR": "or", "NAND": "and"}
FRIENDLY_KEYS = {
    "is_same_value", "is_in_federation_with", "has_association_status", "has_defensive_pact", "has_non_aggression_pact", "has_overlord", "has_subject", "has_loyalty",
}
TUNNEL_FLAGS = {"shroud_tunnel_nexus": "tunnel", "spawned_shroud_tunnel": "tunnel"}
OWNER_LEAVES: dict[str, Any] = {
    "is_preferred_starbase_weapons": tables_ship_preferences.weapon_leaf,  # triggers.log:730 falls back to the empire-wide preference; game_start.140 rolls a starbase one only when is_ai = no
    "uses_standard_ship_sizes": lambda raw, entry_op: {"op": "not", "arg": {"op": "has-flag", "value": "uses_bio_ships"}} if triggers.truthy(raw) else {"op": "has-flag", "value": "uses_bio_ships"},
    "is_militarist": lambda raw, entry_op: triggers.ethic_leaf("martial", "fanatic-martial")(raw, entry_op),
    "is_xenophobe": lambda raw, entry_op: triggers.ethic_leaf("insular", "fanatic-insular")(raw, entry_op),
    "is_xenophile": lambda raw, entry_op: triggers.ethic_leaf("open", "fanatic-open")(raw, entry_op),
    "is_flight_schools_empire": lambda raw, entry_op: triggers.disjunction([
        {"op": "has-valid-civic", "value": "flight-schools"},
        {"op": "has-valid-civic", "value": "corporate-flight-schools"},
    ]),
    "is_mechanical_species": lambda raw, entry_op: triggers.trait_leaf("trait_mechanical", entry_op) if triggers.truthy(raw) else triggers.negation(triggers.trait_leaf("trait_mechanical", entry_op)),
    "uses_fauna_ship_sizes": lambda raw, entry_op: triggers.literal(not triggers.truthy(raw)),
}


class Unmodelled(Exception):
    pass


def owner_predicate(entries: Any) -> dict[str, Any]:
    scalars = {**triggers.TECH_SCALAR_LEAVES, **OWNER_LEAVES}
    with triggers.leaf_mode(scalars, triggers.TECH_BLOCK_LEAVES):
        predicate, unknown = triggers.compile_condition(entries)
    if predicate is None:
        raise Unmodelled(unknown or "?")
    return predicate


def both(parts: list[dict[str, Any]]) -> dict[str, Any]:
    kept = [part for part in parts if part != TRUE]
    if any(part == FALSE for part in kept):
        return FALSE
    if not kept:
        return TRUE
    return kept[0] if len(kept) == 1 else {"op": "and", "args": kept}


def either(parts: list[dict[str, Any]]) -> dict[str, Any]:
    kept = [part for part in parts if part != FALSE]
    if any(part == TRUE for part in kept):
        return TRUE
    if not kept:
        return FALSE
    return kept[0] if len(kept) == 1 else {"op": "or", "args": kept}


def negate(part: dict[str, Any]) -> dict[str, Any]:
    if part == TRUE:
        return FALSE
    if part == FALSE:
        return TRUE
    return {"op": "not", "arg": part}


def compare(entry_op: str) -> str:
    return entry_op if entry_op in (">", "<", ">=", "<=", "=") else "="


def count_check(op: str, block: Any, extra: dict[str, Any]) -> dict[str, Any]:
    count = next(item for item in block if item[0] == "count")
    return {"op": op, "cmp": compare(cw.op_of(count)), "value": source.scalar(count[1]), **extra}


def modules_ids(modules: dict[str, str], key: str) -> str:
    if key not in modules:
        raise Unmodelled(key)
    return modules[key]


class Compiler:
    def __init__(self, modules: dict[str, str], buildings: dict[str, str], types: dict[str, str]) -> None:
        self.modules = modules
        self.buildings = buildings
        self.types = types

    def block(self, entries: Any) -> dict[str, Any]:
        return both([self.entry(item) for item in entries if isinstance(item, tuple)])

    def entry(self, item: Any) -> dict[str, Any]:
        key, value = item[0], item[1]
        entry_op = cw.op_of(item)
        if key in BLOCK_OPS:
            parts = [self.entry(child) for child in value if isinstance(child, tuple)]
            return both(parts) if key == "AND" else either(parts)
        if key in NEGATED_OPS:
            parts = [self.entry(child) for child in value if isinstance(child, tuple)]
            return negate(both(parts) if NEGATED_OPS[key] == "and" else either(parts))
        if key in ("exists", "has_first_contact_dlc") or (key == "is_scope_valid"):
            return TRUE
        if key == "has_starbase_size":
            if entry_op == ">" and value == "starbase_outpost":
                return TRUE
            raise Unmodelled(f"{key} {entry_op} {value}")
        if key == "has_starbase_module":
            return {"op": "has-module", "module": self.modules[value]} if value in self.modules else FALSE
        if key == "has_starbase_building":
            return FALSE
        if key in OWNER_KEYS:
            return self.owner(value)
        if key in ("solar_system", "solar_system?"):
            return self.system(value)
        if key == "sector":
            return self.sector(value)
        if key == "closest_system":
            return self.closest(value)
        if key == "count_starbase_modules":
            return count_check("module-count", value, {"module": modules_ids(self.modules, source.named(value)["type"])})
        if key == "has_global_flag":
            return owner_condition({"op": "global-flag", "value": str(value).strip(chr(34))})
        raise Unmodelled(key)

    def owner(self, value: Any) -> dict[str, Any]:
        parts = []
        plain = []
        for child in value:
            key = child[0]
            if key in ("any_owned_starbase", "count_owned_starbase"):
                parts.append(self.owned_bases(child))
            elif key == "controlled_systems":
                parts.append({"op": "controlled-systems", "cmp": compare(cw.op_of(child)), "value": source.scalar(child[1])})
            elif key == "used_naval_capacity_percent":
                parts.append({"op": "naval-used-percent", "cmp": compare(cw.op_of(child)), "value": source.scalar(child[1])})
            elif key in ("OR", "AND", "NOT", "NOR") and self.mentions_bases(child[1]):
                parts.append(self.group(key, child[1]))
            elif key == "is_ai":
                parts.append(TRUE if source.scalar(child[1]) is True else FALSE)
            else:
                plain.append(child)
        if plain:
            parts.append({"op": "owner", "predicate": owner_predicate(plain)})
        return both(parts)

    def mentions_bases(self, entries: Any) -> bool:
        if not isinstance(entries, list):
            return False
        return any(isinstance(item, tuple) and (item[0] in ("any_owned_starbase", "count_owned_starbase", "controlled_systems", "used_naval_capacity_percent") or self.mentions_bases(item[1])) for item in entries)

    def group(self, key: str, entries: Any) -> dict[str, Any]:
        if key == "AND":
            return self.owner(entries)
        parts = [self.owner([child]) for child in entries]
        if key == "OR":
            return either(parts)
        if key == "NOT":
            return negate(both(parts))
        if key == "NOR":
            return negate(either(parts))
        raise Unmodelled(key)

    def owned_bases(self, item: Any) -> dict[str, Any]:
        key, body = item[0], item[1]
        fields = body if key == "any_owned_starbase" else next(child[1] for child in body if child[0] == "limit")
        scoped = [child for child in fields if isinstance(child, tuple) and child[0] != "controller"]
        names = [child for child in scoped if child[0] == "has_starbase_module"]
        if key == "any_owned_starbase" and len(scoped) == 1 and scoped[0][0] == "has_starbase_module":
            return {"op": "empire-module-bases", "module": modules_ids(self.modules, scoped[0][1]), "cmp": ">", "value": 0}
        if key == "any_owned_starbase" and len(scoped) == 1 and scoped[0][0] == "NOR":
            kinds = [self.types[child[1]] for child in scoped[0][1] if child[0] == "is_starbase_type" and child[1] in self.types]
            return {"op": "empire-base-not-types", "types": kinds}
        if key == "count_owned_starbase" and len(names) == 1:
            count_entry = next(child for child in body if child[0] == "count")
            return {"op": "empire-module-bases", "module": modules_ids(self.modules, names[0][1]), "cmp": compare(cw.op_of(count_entry)), "value": source.scalar(count_entry[1])}
        raise Unmodelled(f"{key} {scoped}")

    def system(self, value: Any) -> dict[str, Any]:
        parts = []
        for child in value:
            key = child[0]
            if key == "is_same_value":
                parts.append({"op": "sector-capital"})
            elif key == "is_bottleneck_system":
                parts.append({"op": "bottleneck"} if source.scalar(child[1]) is True else negate({"op": "bottleneck"}))
            elif key == "is_capital_system":
                parts.append({"op": "capital-system"} if source.scalar(child[1]) is True else negate({"op": "capital-system"}))
            elif key == "is_inside_nebula":
                parts.append({"op": "inside-nebula"} if source.scalar(child[1]) is True else negate({"op": "inside-nebula"}))
            elif key in ("count_ship_in_system", "count_orbital_station"):
                parts.append(count_check("stations", child[1], {}))
            elif key == "owner":
                parts.append(self.owner(child[1]))
            elif key in ("OR", "AND", "NOT", "NOR"):
                parts.append(self.group_system(key, child[1]))
            elif key == "has_star_flag":
                parts.append({"op": "system-bypass", "kind": TUNNEL_FLAGS[child[1]]} if child[1] in TUNNEL_FLAGS else FALSE)
            elif key == "has_natural_wormhole":
                parts.append({"op": "system-bypass", "kind": "wormhole"})
            elif key == "has_megastructure":
                parts.append({"op": "system-bypass", "kind": "lgate"} if child[1] == "lgate_base" else FALSE)
            elif key == "any_country_neighbor_to_system":
                parts.append({"op": "foreign-neighbor"})
            elif key == "prev.owner":
                parts.append(self.owner(child[1]))
            elif key in ("exists", "has_global_flag"):
                parts.append(TRUE)
            elif key == "closest_system":
                parts.append(self.closest(child[1]))
            else:
                raise Unmodelled(key)
        return both(parts)

    def group_system(self, key: str, entries: Any) -> dict[str, Any]:
        parts = [self.system([child]) for child in entries]
        if key == "AND":
            return both(parts)
        if key == "OR":
            return either(parts)
        if key == "NOT":
            return negate(both(parts))
        return negate(either(parts))

    def sector(self, value: Any) -> dict[str, Any]:
        for child in value:
            if child[0] == "any_system_within_border":
                body = child[1]
                if any(item[0] == "is_capital_system" for item in body):
                    return {"op": "sector-has-capital-system"}
                starbase = next(item for item in body if item[0] == "starbase")
                kinds = [self.types[inner[1]] for inner in next(item for item in starbase[1] if item[0] == "NOT")[1] if inner[0] == "is_starbase_type"]
                return {"op": "sector-base-not-types", "types": kinds}
        return TRUE

    def closest(self, value: Any) -> dict[str, Any]:
        fields = source.named(value)
        steps = int(source.scalar(fields["max_steps"]))
        limit = source.named(fields.get("limit", []))
        owner = source.named(limit.get("owner", []))
        if "OR" in owner:
            return {"op": "hostile-near", "steps": steps}
        if "NOR" in owner:
            return {"op": "foreign-near", "steps": steps}
        raise Unmodelled("closest_system")


def owner_condition(predicate: dict[str, Any]) -> dict[str, Any]:
    return {"op": "owner", "predicate": predicate}


def weight_modifiers(blocks: list[Any], compiler: Compiler, row: str) -> list[dict[str, Any]]:
    found = []
    for block in blocks:
        named = source.named(block)
        body = [item for item in block if item[0] not in ("add", "factor", "weight")]
        try:
            when = compiler.block(body)
        except (Unmodelled, KeyError, StopIteration) as unknown:
            report.drop_weight_modifier(TABLE, f"{row}: {unknown}")
            continue
        entry: dict[str, Any] = {"when": when}
        if "factor" in named:
            entry["factor"] = source.scalar(named["factor"])
        if "add" in named:
            entry["add"] = source.scalar(named["add"])
        found.append(entry)
    return found


def weight_of(entries: Any, compiler: Compiler, row: str, default: float) -> dict[str, Any]:
    named = source.named(entries)
    base = source.scalar(named.get("base", named.get("weight")), default)
    return {"base": base, "modifiers": weight_modifiers([value for key, value in entries if key == "modifier"], compiler, row)}


def inline_weight(entries: Any, module: str) -> list[Any]:
    expanded = []
    script_path = source.INSTALL / WEIGHT_SCRIPT
    text = script_path.read_text(encoding="utf-8-sig").replace("$MODULE$", module)
    inline = cw.parse_text(text)
    for key, value in entries:
        if key == "inline_script":
            expanded.extend(inline)
        else:
            expanded.append(cw.Entry(key, value, cw.op_of((key, value))))
    return expanded


def module_weight(fields: dict[str, Any], raw: Any, key: str, compiler: Compiler, row: str) -> dict[str, Any]:
    entries = inline_weight(list(fields["ai_weight"]), key)
    return weight_of(entries, compiler, row, 100)


def type_weight(fields: dict[str, Any], compiler: Compiler, row: str) -> dict[str, Any]:
    entries = fields.get("weight_modifier", [])
    per_module = []
    for key, value in entries:
        if key != "complex_trigger_modifier":
            continue
        named = source.named(value)
        parameters = source.named(named["parameters"])
        module = compiler.modules.get(parameters["type"])
        if module is not None:
            per_module.append({"module": module, "mult": source.scalar(named["mult"])})
    return {
        "base": source.scalar(source.named(entries).get("base"), 0),
        "perModule": per_module,
        "modifiers": weight_modifiers([value for key, value in entries if key == "modifier"], compiler, row),
    }


def priority_rows(block: Any, names: dict[str, str], kept: set[str], compiler: Compiler, row: str) -> list[dict[str, Any]]:
    rows = []
    for key, value in source.pairs(block):
        if key in names and names[key] in kept:
            rows.append({"id": names[key], "priority": weight_of(value, compiler, f"{row}.{names[key]}", 1)})
    return rows


def type_rows(kinds: dict[str, str], modules: dict[str, str], buildings: dict[str, str], kept_modules: set[str], kept_buildings: set[str], blocks: dict[str, list[Any]]) -> list[dict[str, Any]]:
    compiler = Compiler(modules, buildings, kinds)
    rows = []
    for key, type_id in kinds.items():
        fields = source.named(blocks[key])
        design = source.named(fields["ai_design"])
        try:
            potential = compiler.block(fields["potential"])
        except (Unmodelled, KeyError, StopIteration) as unknown:
            raise SystemExit(f"starbase type {key} potential: {unknown}")
        rows.append({
            "id": type_id,
            "potential": potential,
            "weight": type_weight(fields, compiler, type_id),
            "min": weight_of(design.get("min", []), compiler, f"{type_id}.min", 0),
            "ratio": weight_of(design.get("ratio", []), compiler, f"{type_id}.ratio", 0),
            "modules": priority_rows(design.get("modules", []), modules, kept_modules, compiler, type_id),
            "buildings": priority_rows(design.get("buildings", []), buildings, kept_buildings, compiler, type_id),
        })
    return rows


def void_dweller_condition() -> dict[str, Any]:
    text = """
        OR = {
            AND = {
                is_lithoid_empire = no
                is_mechanical_species = no
                is_infernal_empire = no
            }
            is_catalytic_empire = yes
            country_uses_bio_ships = yes
        }
    """
    return owner_predicate(cw.parse_text(text))


def start_rows(modules: dict[str, str], buildings: dict[str, str]) -> list[dict[str, Any]]:
    mining = owner_predicate(cw.parse_text("has_valid_civic = civic_machine_astromining_drones"))
    privatized = owner_predicate(cw.parse_text("has_civic = civic_privatized_exploration"))
    void_dwellers = owner_predicate(cw.parse_text("has_origin = origin_void_dwellers"))
    return [
        {"source": f"{START_FILE}:562-576 Astro-Mining Drones", "when": mining, "level": "", "modules": [{"slot": 2, "id": modules["astromining_bay"]}], "buildings": []},
        {
            "source": f"{START_FILE}:1264-1290 civic_privatized_exploration",
            "when": privatized,
            "level": "starhold",
            "modules": [{"slot": 2, "id": modules["shipyard"]}, {"slot": 3, "id": modules["trading_hub"]}, {"slot": 4, "id": modules["trading_hub"]}],
            "buildings": [{"slot": 2, "id": buildings["resource_silo"]}],
        },
        {
            "source": f"{VOID_DWELLER_FILE}:2804-2827 void_dwellers home starbase",
            "when": both_owner(void_dwellers, void_dweller_condition()),
            "level": "",
            "modules": [],
            "buildings": [{"slot": 1, "id": buildings["hydroponics_bay"]}],
        },
    ]


def both_owner(first: dict[str, Any], second: dict[str, Any]) -> dict[str, Any]:
    return triggers.conjunction([first, second])
