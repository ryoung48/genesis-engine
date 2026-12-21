from __future__ import annotations

from typing import Any

import modifiers
import source
import tables_species_ext
import triggers

CITIZENSHIP_FILE = "common/species_rights/citizenship_types/00_citizenship_types.txt"
SLAVERY_FILE = "common/species_rights/slavery_types/00_slavery_types.txt"
LIVING_FILE = "common/species_rights/living_standards/00_living_standards.txt"
PURGE_FILE = "common/species_rights/purge_types/00_purge_types.txt"
CITIZENSHIP_ROWS = {
    "full": ("citizenship_full", None, ["ruler", "specialist", "worker"]),
    "residence": ("citizenship_limited", None, ["specialist", "worker"]),
    "slave": ("citizenship_slavery", "slavery_normal", ["worker"]),
    "undesirable": ("citizenship_purge", "purge_normal", []),
    "trophy": ("citizenship_organic_trophy", None, []),
    "assimilation": ("citizenship_assimilation", None, []),
}
LIVING_ROWS = {
    "normal": "living_standard_normal",
    "good": "living_standard_good",
    "stratified": "living_standard_stratified",
    "subsistence": "living_standard_subsistence",
    "utopian": "living_standard_utopian",
    "decadent": "living_standard_decadent",
    "shared-burden": "living_standard_shared_burden",
    "dystopian-society": "living_standard_dystopian_society",
    "worker-ownership": "living_standard_worker_ownership",
}
LIVING_FORBIDS = {
    "decadent": ["slave"],
    "shared-burden": ["slave", "servitude-worker", "servitude-specialist", "servitude-any"],
    "worker-ownership": ["slave", "servitude-worker", "servitude-specialist", "servitude-any"],
}
LIVING_AI_ROWS = {"normal", "decadent", "shared-burden", "dystopian-society", "worker-ownership"}
NO_DEFICIT = ("NAND", [("exists", "owner"), ("owner", [("has_deficit", "consumer_goods")])])
TRADE_SCRIPTS = {
    "ruler": "common/inline_scripts/pop_categories/living_standard_ruler_production.txt",
    "specialist": "common/inline_scripts/pop_categories/living_standard_specialist_production.txt",
    "worker": "common/inline_scripts/pop_categories/living_standard_worker_production.txt",
    "civilian": "common/inline_scripts/pop_categories/living_standard_worker_production.txt",
}
PURGE_ROWS = {
    "normal": "purge_normal",
    "neutering": "purge_neutering",
    "displacement": "purge_displacement",
    "labor-camps": "purge_labor_camps",
    "processing": "purge_processing",
}
NO_HAPPINESS_FILE = "common/inline_scripts/pop_categories/social_classes_triggered_modifiers_no_happiness.txt"
SERVITUDE_KEYS = {"pop_housing_usage_base": ("housing-use", 1), "pop_amenities_usage_base": ("amenities-use", 1)}
DEFINED_CONSTANTS = {"resettleUnemployedBaseRate": "RESETTLE_UNEMPLOYED_BASE_RATE", "autoMigrationMinHabitability": "HABITABILITY_AUTO_MIGRATION"}


def strip_breach_blocks(text: str) -> str:
    while (start := text.find("in_breach_of")) >= 0:
        depth = 0
        end = text.index("{", start)
        for index in range(end, len(text)):
            depth += (text[index] == "{") - (text[index] == "}")
            if depth == 0:
                end = index + 1
                break
        text = text[:start] + text[end:]
    return text


def parse_clean(relative: str) -> Any:
    from clausewitz import parse_text, resolve_variables

    text = (source.INSTALL / relative).read_text(encoding="utf-8-sig")
    return resolve_variables(parse_text(strip_breach_blocks(text)), source.global_variables())


def block_of(relative: str, key: str) -> Any:
    for name, value in parse_clean(relative):
        if name == key and isinstance(value, list):
            return value
    raise SystemExit(f"{relative} lacks {key}")


def group_modifiers(block: Any, table: str, row: str, extra: dict[str, tuple[str, float]] | None = None) -> list[dict[str, Any]]:
    pool: list[Any] = []
    for name, value in block:
        if name == "pop_group_modifier" and isinstance(value, list):
            pool.extend(value)
        elif name == "triggered_pop_group_modifier" and isinstance(value, list):
            if source.named(value).get("potential") == [("always", "yes")]:
                pool.extend(item for item in value if item[0] != "potential")
    return modifiers.map_modifiers(pool, table, row, extra)


def fed_modifiers(block: Any, row_id: str) -> list[dict[str, Any]]:
    pool: list[Any] = []
    for name, value in block:
        if name != "triggered_pop_group_modifier" or not isinstance(value, list):
            continue
        potential = [item for item in source.named(value).get("potential", []) if item[0] != "is_pop_category"]
        if len(potential) == 1 and potential[0][0] == "NAND" and potential[0][1][-1][0] in ("owner", "owner?") and len(source.named(value).get("potential", [])) == 1:
            pool.extend(item for item in value if item[0] != "potential")
    return modifiers.map_modifiers(pool, "species-rights", f"{row_id}:fed", SERVITUDE_KEYS)


def living_trade(living_key: str) -> list[dict[str, Any]]:
    entries = []
    for category, relative in TRADE_SCRIPTS.items():
        amounts = [
            source.scalar(source.named(block)["trade"])
            for name, block in source.parse(relative)
            if name == "produces" and isinstance(block, list) and has_living_standard(block, living_key) and "trade" in source.named(block)
        ]
        if len(amounts) != 1:
            raise SystemExit(f"{relative} has {len(amounts)} trade rows for {living_key}")
        entries.append({"key": f"pop-trade:{category}", "value": amounts[0]})
    return entries


def has_living_standard(block: Any, living_key: str) -> bool:
    trigger = source.named(source.named(block).get("trigger", []))
    return source.named(trigger.get("has_living_standard", [])).get("type") == living_key


def merge(first: list[dict[str, Any]], second: list[dict[str, Any]]) -> list[dict[str, Any]]:
    total: dict[str, float] = {}
    for entry in first + second:
        total[entry["key"]] = round(total.get(entry["key"], 0) + entry["value"], 6)
    return [{"key": key, "value": value} for key, value in total.items()]


def citizenship_rows() -> list[dict[str, Any]]:
    rows = []
    for row_id, (citizen_key, extra_key, categories) in CITIZENSHIP_ROWS.items():
        entries = group_modifiers(block_of(CITIZENSHIP_FILE, citizen_key), "species-rights", row_id)
        if extra_key:
            relative = SLAVERY_FILE if row_id == "slave" else PURGE_FILE
            entries = merge(entries, group_modifiers(block_of(relative, extra_key), "species-rights", row_id))
        rows.append({"id": row_id, "jobCategories": categories, "modifiers": entries})
    return rows


def living_possible(block: Any, row_id: str) -> dict[str, Any]:
    empire_side = [item for name, value in source.named(block).get("potential", []) if name == "from" for item in value]
    with triggers.government_dlcs():
        predicate, unknown = triggers.compile_condition(empire_side)
    if predicate is None:
        raise SystemExit(f"living standard {row_id} potential has unknown trigger {unknown}")
    return predicate


def living_ai_factor(block: Any, row_id: str) -> float:
    if row_id not in LIVING_AI_ROWS:
        return 0
    return source.scalar(source.named(source.named(block)["ai_will_do"])["factor"])


def living_row(row_id: str, key: str) -> dict[str, Any]:
    block = block_of(LIVING_FILE, key)
    return {
        "id": row_id,
        "possible": living_possible(block, row_id),
        "forbids": LIVING_FORBIDS.get(row_id, []),
        "aiFactor": living_ai_factor(block, row_id),
        "modifiers": merge(merge(group_modifiers(block, "species-rights", row_id, SERVITUDE_KEYS), fed_modifiers(block, row_id)), living_trade(key)),
    }


def servitude_modifiers() -> list[dict[str, Any]]:
    pool: list[Any] = []
    for name, value in source.parse(NO_HAPPINESS_FILE):
        if name == "triggered_pop_group_modifier" and isinstance(value, list) and source.named(value).get("potential") == [("is_robot_servant", "yes")]:
            pool.extend(item for item in value if item[0] != "potential")
    return modifiers.map_modifiers(pool, "species-rights", "servitude", SERVITUDE_KEYS)


def servitude_living() -> list[dict[str, Any]]:
    block = block_of(LIVING_FILE, "living_standard_servitude")
    if any(name in ("pop_group_modifier", "triggered_pop_group_modifier") for name, _ in block):
        raise SystemExit("living_standard_servitude gained modifiers")
    return []


def servitude_rows() -> list[dict[str, Any]]:
    entries = servitude_modifiers()
    strata = {stage["stratum"]: stage["jobCategories"] for stage in tables_species_ext.ROBOT_STAGES}
    return [{"id": stratum, "jobCategories": categories, "modifiers": entries} for stratum, categories in strata.items()]


def purge_row(row_id: str, key: str) -> dict[str, Any]:
    block = block_of(PURGE_FILE, key)
    fields = source.named(block)
    return {
        "id": row_id,
        "modifiers": group_modifiers(block, "species-rights", row_id),
        "declineRate": source.scalar(fields["pop_decline_rate"]),
        "escapeChance": source.scalar(fields["pop_escape_chance"]),
    }


def extract_rights() -> dict[str, Any]:
    living = [living_row(row_id, key) for row_id, key in LIVING_ROWS.items()]
    purges = [purge_row(row_id, key) for row_id, key in PURGE_ROWS.items()]
    living.append({"id": "servitude", "possible": {"op": "const", "value": True}, "forbids": [], "aiFactor": 0, "modifiers": servitude_living()})
    return {
        "citizenship": citizenship_rows() + servitude_rows(),
        "livingStandards": living,
        "purges": purges,
        "constants": [{name: source.define(define) for name, define in DEFINED_CONSTANTS.items()} | {"decadentGrowth": {"floor": source.variable("decadent_growth_floor"), "proportion": source.variable("decadent_growth_proportion")}}],
    }
