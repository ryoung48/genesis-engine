from __future__ import annotations

from typing import Any

import output
import renames
import report
import source
import triggers
from source import cw

TABLE = "ai-budget"
DIRECTORY = "common/ai_budget"
TRUE: dict[str, Any] = {"op": "const", "value": True}
FALSE: dict[str, Any] = {"op": "const", "value": False}
RESOURCES = {**renames.RESOURCES, "minor_artifacts": "minor-artifacts"}
OUT_OF_SCOPE_RESOURCES = {
    "astral_threads": "Astral Planes resource (excluded DLC)",
    "biomass": "biomass is a Biogenesis resource the model does not hold (no ResourceId)",
}
OUT_OF_SCOPE_KEYS = {
    "has_astral_planes_dlc": "Astral Planes (excluded DLC)",
}
BLOCK_OPS = {"AND": "and", "OR": "or"}
NEGATED_OPS = {"NOT": "and", "NOR": "or", "NAND": "and"}
COMPARATORS = {">": ">", "<": "<", ">=": ">=", "<=": "<=", "=": "="}
STRUCTURE = {"limit", "count", "COUNT"}


class Unmodelled(Exception):
    pass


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


def literal(value: bool) -> dict[str, Any]:
    return TRUE if value else FALSE


def comparator(item: Any) -> str:
    return COMPARATORS.get(cw.op_of(item), "=")


def number(item: Any) -> float:
    return source.scalar(item[1])


def truth(item: Any) -> bool:
    return triggers.truthy(item[1])


def resource_of(raw: str) -> str:
    ours = RESOURCES.get(raw)
    if ours is None:
        raise Unmodelled(f"resource {raw}")
    return ours


def cmp_op(op: str, item: Any) -> dict[str, Any]:
    return {"op": op, "cmp": comparator(item), "value": number(item)}


def boolean_op(op: str, item: Any) -> dict[str, Any]:
    leaf = {"op": op}
    return leaf if truth(item) else negate(leaf)


def stockpile(item: Any) -> dict[str, Any]:
    fields = {key: value for key, value in item[1] if isinstance(key, str)}
    amount = next(child for child in item[1] if child[0] in ("amount", "value"))
    return {"op": "stockpile", "resource": resource_of(fields["type"] if "type" in fields else fields["resource"]), "cmp": comparator(amount), "value": number(amount)}


def income_block(block: Any) -> dict[str, Any]:
    fields = {key: value for key, value in block if isinstance(key, str)}
    amount = next(child for child in block if child[0] == "value")
    return {"op": "income", "resource": resource_of(fields["resource"]), "cmp": comparator(amount), "value": number(amount)}


def count_block(item: Any) -> tuple[dict[str, Any], Any]:
    count = next(child for child in item[1] if child[0] in ("count", "COUNT"))
    return {"cmp": comparator(count), "value": number(count)}, count


def planet_class_id(raw: str) -> str:
    return renames.planet_class(raw)


class PlanetCompiler:
    def block(self, entries: Any) -> dict[str, Any]:
        return both([self.entry(item) for item in entries if isinstance(item, tuple) and item[0] not in STRUCTURE])

    def entry(self, item: Any) -> dict[str, Any]:
        key = item[0]
        if key in BLOCK_OPS:
            parts = [self.entry(child) for child in item[1] if isinstance(child, tuple)]
            return both(parts) if key == "AND" else either(parts)
        if key in NEGATED_OPS:
            parts = [self.entry(child) for child in item[1] if isinstance(child, tuple)]
            return negate(both(parts) if NEGATED_OPS[key] == "and" else either(parts))
        if key == "root":
            return {"op": "owner", "predicate": owner_predicate(item[1])}
        if key == "is_planet_class":
            return {"op": "planet-class", "value": planet_class_id(item[1])}
        if key == "num_uncleared_blockers":
            return cmp_op("uncleared-blockers", item)
        if key == "free_district_slots":
            return cmp_op("free-district-slots", item)
        if key == "planet_size":
            return cmp_op("planet-size", item)
        if key == "num_free_districts":
            fields = source.named(item[1])
            if fields.get("type") != "any":
                raise Unmodelled("num_free_districts type")
            value = next(child for child in item[1] if child[0] == "value")
            return {"op": "free-districts", "cmp": comparator(value), "value": number(value)}
        if key == "has_deposit":
            return {"op": "planet-deposit", "value": renames.generic(item[1])}
        if key == "is_artificial":
            return boolean_op("planet-artificial", item)
        if key == "is_homeworld":
            return boolean_op("planet-homeworld", item)
        if key == "is_starting_planet_type":
            return boolean_op("planet-starting-type", item)
        if key == "has_modifier":
            return {"op": "planet-modifier", "value": renames.generic(item[1])}
        if key == "is_colony":
            return boolean_op("planet-colony", item)
        if key == "is_under_colonization":
            return literal(not truth(item))
        if key == "has_planetary_ascension_tier":
            return cmp_op("planet-ascension-tier", item)
        if key == "has_major_upgraded_capital":
            return boolean_op("planet-major-capital", item)
        if key == "is_capital":
            return boolean_op("planet-capital", item)
        if key == "pop_amount":
            return cmp_op("planet-pop-amount", item)
        if key == "has_unity_blocker":
            return boolean_op("planet-unity-blocker", item)
        if key in ("exists", "is_scope_valid"):
            return TRUE
        raise Unmodelled(f"planet {key}")


class StarbaseCompiler:
    def block(self, entries: Any) -> dict[str, Any]:
        return both([self.entry(item) for item in entries if isinstance(item, tuple) and item[0] not in STRUCTURE])

    def entry(self, item: Any) -> dict[str, Any]:
        key = item[0]
        if key in BLOCK_OPS:
            parts = [self.entry(child) for child in item[1] if isinstance(child, tuple)]
            return both(parts) if key == "AND" else either(parts)
        if key in NEGATED_OPS:
            parts = [self.entry(child) for child in item[1] if isinstance(child, tuple)]
            return negate(both(parts) if NEGATED_OPS[key] == "and" else either(parts))
        if key == "can_be_upgraded":
            return boolean_op("base-upgradable", item)
        if key == "has_starbase_size":
            return {"op": "base-size", "cmp": comparator(item), "value": item[1]}
        if key in ("exists", "is_scope_valid"):
            return TRUE
        if key == "solar_system":
            return SystemCompiler().block(item[1])
        if key == "planet":
            return {"op": "base-planet", "where": PlanetCompiler().block(item[1])}
        if key == "has_starbase_module":
            return {"op": "base-module", "value": renames.generic(item[1])}
        if key == "is_upgrading":
            return boolean_op("base-upgrading", item)
        if key == "count_starbase_modules":
            return {"op": "base-module-count", **count_block(item)[0]}
        if key == "count_starbase_buildings":
            return {"op": "base-building-count", **count_block(item)[0]}
        if key == "is_arkship_starbase":
            return boolean_op("base-arkship", item)
        if key == "arkship_spinal_slot_free":
            return boolean_op("base-spinal-free", item)
        raise Unmodelled(f"starbase {key}")


class SystemCompiler:
    def block(self, entries: Any) -> dict[str, Any]:
        return both([self.entry(item) for item in entries if isinstance(item, tuple)])

    def entry(self, item: Any) -> dict[str, Any]:
        key = item[0]
        if key in BLOCK_OPS:
            parts = [self.entry(child) for child in item[1] if isinstance(child, tuple)]
            return both(parts) if key == "AND" else either(parts)
        if key in NEGATED_OPS:
            parts = [self.entry(child) for child in item[1] if isinstance(child, tuple)]
            return negate(both(parts) if NEGATED_OPS[key] == "and" else either(parts))
        if key == "has_hyper_relay":
            return boolean_op("system-relay", item)
        if key == "is_capital_system":
            return boolean_op("system-capital", item)
        if key == "any_neighbor_system":
            return {"op": "system-neighbour", "where": self.block(item[1])}
        if key == "prev":
            return {"op": "system-base", "where": StarbaseCompiler().block(item[1])}
        raise Unmodelled(f"system {key}")


class MegastructureCompiler:
    def block(self, entries: Any) -> dict[str, Any]:
        return both([self.entry(item) for item in entries if isinstance(item, tuple)])

    def entry(self, item: Any) -> dict[str, Any]:
        key = item[0]
        if key in BLOCK_OPS:
            parts = [self.entry(child) for child in item[1] if isinstance(child, tuple)]
            return both(parts) if key == "AND" else either(parts)
        if key in NEGATED_OPS:
            parts = [self.entry(child) for child in item[1] if isinstance(child, tuple)]
            return negate(both(parts) if NEGATED_OPS[key] == "and" else either(parts))
        if key == "is_megastructure_type":
            return {"op": "megastructure-type", "value": renames.generic(item[1])}
        if key == "can_be_upgraded":
            return boolean_op("megastructure-upgradable", item)
        if key == "is_upgrading":
            return boolean_op("megastructure-upgrading", item)
        raise Unmodelled(f"megastructure {key}")


def owner(item: Any) -> dict[str, Any]:
    predicate = owner_predicate([item])
    return predicate if predicate["op"] == "const" else {"op": "owner", "predicate": predicate}


def owner_predicate(entries: Any) -> dict[str, Any]:
    with triggers.tech_mode():
        predicate, unknown = triggers.compile_condition(entries)
    if predicate is None:
        raise Unmodelled(unknown or "?")
    return predicate


class Compiler:
    def __init__(self) -> None:
        self.depth = 0

    def block(self, entries: Any) -> dict[str, Any]:
        parts = []
        items = [item for item in entries if isinstance(item, tuple)]
        index = 0
        while index < len(items):
            item = items[index]
            if item[0] == "if":
                follower = items[index + 1] if index + 1 < len(items) and items[index + 1][0] == "else" else None
                limit = self.block(source.named(item[1]).get("limit", []))
                body = self.block([child for child in item[1] if child[0] != "limit"])
                other = self.block(follower[1]) if follower is not None else TRUE
                parts.append(either([both([limit, body]), both([negate(limit), other])]))
                index += 2 if follower is not None else 1
                continue
            parts.append(self.entry(item))
            index += 1
        return both(parts)

    def entry(self, item: Any) -> dict[str, Any]:
        key, value = item[0], item[1]
        if key in BLOCK_OPS:
            return self.block(value) if key == "AND" else either([self.block([child]) for child in value if isinstance(child, tuple)])
        if key in NEGATED_OPS:
            return negate(self.block(value) if NEGATED_OPS[key] == "and" else either([self.block([child]) for child in value if isinstance(child, tuple)]))
        if key in OUT_OF_SCOPE_KEYS:
            raise Unmodelled(OUT_OF_SCOPE_KEYS[key])
        handler = getattr(self, "leaf_" + key.replace("?", "").replace(".", "_"), None)
        if handler is not None:
            return handler(item)
        try:
            return owner(item)
        except Unmodelled:
            if key in triggers.scripted_triggers() and self.depth < triggers.MAX_EXPANSION_DEPTH:
                return self.expand(item)
            raise

    def expand(self, item: Any) -> dict[str, Any]:
        key, value = item[0], item[1]
        parameters = {name: child for name, child in source.pairs(value) if isinstance(child, str)} if isinstance(value, list) else {}
        body = triggers.substitute(triggers.scripted_triggers()[key], parameters)
        self.depth += 1
        try:
            inner = self.block(body) if isinstance(body, list) else TRUE
        finally:
            self.depth -= 1
        return inner if truth(item) or source.pairs(value) else negate(inner)

    def leaf_has_resource(self, item: Any) -> dict[str, Any]:
        return stockpile(item)

    leaf_has_country_resource = leaf_has_resource
    leaf_resource_stockpile_compare = leaf_has_resource

    def leaf_has_monthly_income(self, item: Any) -> dict[str, Any]:
        return income_block(item[1])

    leaf_resource_income_compare = leaf_has_monthly_income

    def leaf_used_naval_capacity_percent(self, item: Any) -> dict[str, Any]:
        return cmp_op("naval-used", item)

    def leaf_used_starbase_capacity_percent(self, item: Any) -> dict[str, Any]:
        return cmp_op("starbase-used", item)

    def leaf_num_owned_colonies(self, item: Any) -> dict[str, Any]:
        return cmp_op("colonies", item)

    def leaf_ai_colonize_plans(self, item: Any) -> dict[str, Any]:
        return cmp_op("colonize-plans", item)

    def leaf_ai_terraform_plans(self, item: Any) -> dict[str, Any]:
        return cmp_op("terraform-plans", item)

    def leaf_has_ai_expansion_plan(self, item: Any) -> dict[str, Any]:
        return boolean_op("expansion-plan", item)

    def leaf_highest_threat(self, item: Any) -> dict[str, Any]:
        return cmp_op("threat", item)

    def leaf_exploitable_planets(self, item: Any) -> dict[str, Any]:
        return cmp_op("exploitable-planets", item)

    def leaf_mid_game_years_passed(self, item: Any) -> dict[str, Any]:
        return {"op": "years-after", "start": source.define("MID_GAME_START_DEFAULT"), "cmp": comparator(item), "value": number(item)}

    def leaf_end_game_years_passed(self, item: Any) -> dict[str, Any]:
        return {"op": "years-after", "start": source.define("END_GAME_START_DEFAULT"), "cmp": comparator(item), "value": number(item)}

    def leaf_recently_lost_war(self, item: Any) -> dict[str, Any]:
        return boolean_op("recently-lost-war", item)

    def leaf_has_potential_claims(self, item: Any) -> dict[str, Any]:
        return boolean_op("potential-claims", item)

    def leaf_has_unlocked_all_traditions(self, item: Any) -> dict[str, Any]:
        return boolean_op("all-traditions", item)

    def leaf_is_overlord(self, item: Any) -> dict[str, Any]:
        return boolean_op("overlord", item)

    def leaf_has_edict(self, item: Any) -> dict[str, Any]:
        return {"op": "edict-active", "value": renames.generic(item[1])}

    def leaf_is_proposing_resolution(self, item: Any) -> dict[str, Any]:
        return {"op": "proposing-resolution"}

    def leaf_has_country_flag(self, item: Any) -> dict[str, Any]:
        return {"op": "owner", "predicate": {"op": "has-flag", "value": str(item[1]).strip('"')}}

    def leaf_ai_wants_to_negotiate_agreement(self, item: Any) -> dict[str, Any]:
        return boolean_op("wants-agreement", item)

    def leaf_any_owned_planet(self, item: Any) -> dict[str, Any]:
        return {"op": "planets", "cmp": ">", "value": 0, "where": PlanetCompiler().block(item[1])}

    def leaf_any_planet_within_border(self, item: Any) -> dict[str, Any]:
        return {"op": "border-planets", "cmp": ">", "value": 0, "where": PlanetCompiler().block(item[1])}

    def leaf_any_owned_colony(self, item: Any) -> dict[str, Any]:
        return self.leaf_any_owned_planet(item)

    def leaf_count_owned_planet(self, item: Any) -> dict[str, Any]:
        limit = next(child for child in item[1] if child[0] == "limit")
        counted, _ = count_block(item)
        return {"op": "planets", **counted, "where": PlanetCompiler().block(limit[1])}

    def leaf_any_owned_starbase(self, item: Any) -> dict[str, Any]:
        return {"op": "bases", "primary": True, "cmp": ">", "value": 0, "where": StarbaseCompiler().block(item[1])}

    def leaf_any_owned_nonprimary_starbase(self, item: Any) -> dict[str, Any]:
        return {"op": "bases", "primary": False, "cmp": ">", "value": 0, "where": StarbaseCompiler().block(item[1])}

    def leaf_count_owned_nonprimary_starbase(self, item: Any) -> dict[str, Any]:
        counted, _ = count_block(item)
        limit = [child for child in item[1] if child[0] == "limit"]
        return {"op": "bases", "primary": False, **counted, "where": StarbaseCompiler().block(limit[0][1]) if limit else TRUE}

    def leaf_any_owned_fleet(self, item: Any) -> dict[str, Any]:
        entries = [child for child in item[1] if child[0] != "controller"]
        if any(child[0] == "can_be_upgraded" for child in entries):
            return {"op": "upgradable-fleet", "value": truth(next(child for child in entries if child[0] == "can_be_upgraded"))}
        spinal = next((child for child in entries if child[0] == "starbase?"), None)
        if spinal is not None:
            return {"op": "fleet-base", "where": StarbaseCompiler().block(spinal[1])}
        raise Unmodelled("any_owned_fleet")

    def leaf_count_owned_fleet(self, item: Any) -> dict[str, Any]:
        limit = next(child for child in item[1] if child[0] == "limit")
        if any(child[0] == "is_arkship_fleet" for child in limit[1]):
            return {"op": "arkship-fleets", **count_block(item)[0]}
        raise Unmodelled("count_owned_fleet")

    def leaf_count_controlled_fleet(self, item: Any) -> dict[str, Any]:
        limit = next(child for child in item[1] if child[0] == "limit")
        if any(child[0] == "is_ship_size" and child[1] == "star_eater" for child in limit[1]):
            return {"op": "star-eaters", **count_block(item)[0]}
        raise Unmodelled("count_controlled_fleet")

    def leaf_any_owned_megastructure(self, item: Any) -> dict[str, Any]:
        return {"op": "megastructures", "cmp": ">", "value": 0, "where": MegastructureCompiler().block(item[1])}

    def leaf_has_megastructure(self, item: Any) -> dict[str, Any]:
        return {"op": "megastructure-type", "value": renames.generic(item[1])}

    def leaf_any_neighbor_country(self, item: Any) -> dict[str, Any]:
        return {"op": "crisis-neighbour"}

    def leaf_any_country(self, item: Any) -> dict[str, Any]:
        return {"op": "crisis-faction"}

    def leaf_any_spynetwork(self, item: Any) -> dict[str, Any]:
        entries = [child for child in item[1] if child[0] != "owner"]
        level = next(child for child in entries if child[0] == "is_spynetwork_level")
        return {"op": "spy-network-level", "value": number(level)}

    def leaf_any_system_within_border(self, item: Any) -> dict[str, Any]:
        inner = source.named(item[1])
        if "any_system_planet" in inner:
            return {"op": "terraform-candidate", "kind": "toxic" if "toxic_terraforming_candidate" in str(inner) else "any"}
        return {"op": "system-border", "where": SystemCompiler().block(item[1])}

    def leaf_uses_fauna_ship_sizes(self, item: Any) -> dict[str, Any]:
        return literal(not truth(item))

    def leaf_has_crisis_perk(self, item: Any) -> dict[str, Any]:
        return FALSE

    def leaf_is_dragon_breeder_country(self, item: Any) -> dict[str, Any]:
        return literal(not truth(item))

    def leaf_if(self, item: Any) -> dict[str, Any]:
        raise Unmodelled("if outside a chain")

    def leaf_resource_expenses_compare(self, item: Any) -> dict[str, Any]:
        raise Unmodelled("resource_expenses_compare category planet_resource_deficit (no expense ledger by category)")

    def leaf_any_exhibit(self, item: Any) -> dict[str, Any]:
        return {"op": "exhibit-locked"}

    def leaf_has_grand_archive(self, item: Any) -> dict[str, Any]:
        return {"op": "owner", "predicate": TRUE}


def weight_modifier(block: Any, compiler: Compiler, table: str) -> dict[str, Any] | None:
    effect: dict[str, Any] = {}
    conditions = []
    for item in block:
        key, raw = item
        if key in ("factor", "weight", "mult", "add") and isinstance(raw, str):
            if raw == "trigger:years_passed":
                effect = {"effect": "times-years", "value": 1}
            else:
                effect = {"effect": "add" if key == "add" else "factor", "value": source.scalar(raw)}
        else:
            conditions.append(item)
    if not effect:
        raise SystemExit(f"{table}: modifier without an effect")
    try:
        when = compiler.block(conditions)
    except Unmodelled as unknown:
        report.drop_weight_modifier(table, str(unknown))
        return None
    if when == FALSE:
        return None
    return {**effect, "when": when}


def value_block(block: Any, compiler: Compiler, table: str) -> dict[str, Any]:
    base = 0.0
    modifiers = []
    for item in source.pairs(block):
        key, raw = item
        if key in ("base", "weight") and isinstance(raw, str):
            base = source.scalar(raw)
        elif key == "modifier" and isinstance(raw, list):
            compiled = weight_modifier(raw, compiler, table)
            if compiled is not None:
                modifiers.append(compiled)
    return {"base": base, "modifiers": modifiers}


def entry_row(name: str, block: Any, compiler: Compiler) -> dict[str, Any] | None:
    fields = source.named(block)
    raw_resource = fields["resource"]
    if raw_resource in OUT_OF_SCOPE_RESOURCES:
        report.exclude_row(TABLE, name, OUT_OF_SCOPE_RESOURCES[raw_resource])
        return None
    try:
        resource = resource_of(raw_resource)
        potential = compiler.block(fields.get("potential", []))
    except Unmodelled as unknown:
        report.exclude_row(TABLE, name, f"potential needs {unknown}")
        return None
    if potential == FALSE:
        report.exclude_row(TABLE, name, "potential never holds in the model")
        return None
    row = {
        "id": name,
        "resource": resource,
        "type": fields["type"],
        "category": fields["category"],
        "requireUsableEdict": fields.get("require_usable_edict") == "yes",
        "potential": potential,
        "weight": value_block(fields.get("weight", []), compiler, TABLE + ":weight"),
        "desiredMin": value_block(fields["desired_min"], compiler, TABLE + ":min") if "desired_min" in fields else None,
        "desiredMax": value_block(fields["desired_max"], compiler, TABLE + ":max") if "desired_max" in fields else None,
    }
    return row


def extract_ai_budget() -> dict[str, Any]:
    compiler = Compiler()
    rows = []
    for path in sorted((source.INSTALL / DIRECTORY).glob("*_budget.txt")):
        for key, block in source.parse(str(path.relative_to(source.INSTALL))):
            if isinstance(block, list):
                row = entry_row(key, block, compiler)
                if row is not None:
                    rows.append(row)
    return {"entries": output.sorted_rows(rows), "constants": [{"midGameStart": source.define("MID_GAME_START_DEFAULT"), "endGameStart": source.define("END_GAME_START_DEFAULT")}]}
