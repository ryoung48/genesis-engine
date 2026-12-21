from __future__ import annotations

import re
from typing import Any

import clausewitz as cw
import renames
import report
import source
import triggers
import weights

FOCUS_DIR = "common/country_focus"
CATEGORY_FILE = f"{FOCUS_DIR}/card_categories/00_base_focus_categories.txt"
CARD_FILES = {
    "core_focus": f"{FOCUS_DIR}/focus_cards/00_core_focus_cards.txt",
    "exploration": f"{FOCUS_DIR}/focus_cards/00_exploration_focus_cards.txt",
    "conquest": f"{FOCUS_DIR}/focus_cards/00_conquest_focus_cards.txt",
    "development": f"{FOCUS_DIR}/focus_cards/00_development_focus_cards.txt",
}
REWARD_FILES = {
    "exploration": f"{FOCUS_DIR}/focus_rewards/00_exploration_focus_rewards.txt",
    "conquest": f"{FOCUS_DIR}/focus_rewards/00_conquest_focus_rewards.txt",
    "development": f"{FOCUS_DIR}/focus_rewards/00_development_focus_rewards.txt",
}
SELECTABLE = ("exploration", "conquest", "development")
EVENT_FLAGS = {
    "focus_agendas_completed": "politics/council: agenda finished",
    "focus_terraformed_worlds": "terraform: link completed",
    "focus_built_corvettes": "fleets/yards: corvette launched",
    "focus_built_destroyers": "fleets/yards: destroyer launched",
    "focus_built_battleship": "fleets/yards: battleship launched",
    "focus_built_titans": "fleets/yards: titan launched",
    "focus_built_juggernaut": "fleets/yards: juggernaut launched",
    "has_conquered_homeworld": "territory/transfer: capital system transferred",
    "has_forced_planet_surrender": "armies/bombardment: bombarded colony has no defending armies",
}
DERIVED_FLAGS = (
    "planet_building_built", "first_colony_finished", "built_city_district", "built_generator_district", "built_mining_district",
    "built_farming_district", "built_hive_district", "built_nexus_district", "has_declared_war", "has_won_war", "has_declared_rival",
    "has_non_aggression_pact", "has_defensive_pact", "has_research_pact", "federation_formed", "joined_council", "had_first_contact",
    "first_system_survey_finished", "hired_scientist", "hired_commander", "hired_official", "scientist_level_up", "commander_level_up",
    "official_level_up", "scientist_level_4", "commander_level_4", "official_level_4", "scientist_governor_assigned",
    "commander_governor_assigned", "official_governor_assigned", "level_5_scientist", "level_5_commander", "level_5_official",
    "pop_amount", "num_unique_species", "first_anomaly_finished", "first_special_project_finished", "first_archaeology_site_finished",
    "research_option_added", "has_activated_edict", "num_tradition_categories", "num_repeatable_techs", "num_active_research_labs",
    "focus_built_platforms", "focus_built_armies", "focus_activated_relics", "focus_conquered_worlds", "conquest_subjects",
    "focus_goal_stockpile_energy", "focus_goal_stockpile_minerals", "focus_goal_stockpile_food", "focus_goal_stockpile_consumer_goods",
    "focus_goal_stockpile_alloys", "income_minerals", "income_consumer_goods", "research_income_1000", "mining_station_built",
    "built_dyson_sphere", "built_dyson_sphere_swarm", "has_ring_world", "built_think_tank", "has_assembly", "build_mega_shipyard",
    "built_dyson_sphere_contingency", "built_dyson_sphere_contingency_swarm", "built_think_tank_contingency",  # M29
    "has_won_space_battle", "new_weapon_1", "has_promoted_faction", "hired_mercenaries", "formed_mercenaries", "defeated_fallen_empire",
    "has_excellent_relations", "has_good_relationships", "federation_level_5", "starbase_module_built", "starbase_building_built",
    "starbase_expanded", "can_form_federation", "encountered_leviathan", "conquered_fallen_empire_world", "curator_insight_obtained",  # M24
    "has_established_branch_office", "branch_offices_established",  # M31
    "contract_completed", "completed_contract_harvest_resource",  # M38
)
NEVER_FLAGS = {
    "affluence_emporium_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "nourishment_complex_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "dimensional_replicator_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "class_3_singularity_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "micro_forge_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_sky_dome_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_fortress_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_administration_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_administration_hive_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_administration_machine_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_assembly_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "affluence_center_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_clinic_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_security_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_market_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_silo_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_entertainment_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_lab_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "fe_mine_1_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "nano_forge_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "skydome_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "dimensional_fabricator_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "nourishment_center_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "class_4_singularity_can_build": "M24: fallen empire buildings are not built (can_build_fallen_empire_buildings, 00_scripted_triggers.txt 2720)",
    "unplugged_faction_allowed": "M45: Unplugged factions",
    "suppress_vanilla_factions": "M45: Unplugged factions",
}
ACHIEVEMENT_OVERRIDES = {
    "core_focus_108": "starbase_module_built",
    "core_focus_110": "starbase_building_built",
    "conquest_focus_105": "starbase_expanded",
}
COMPLETION_FLAGS = re.compile(r"^(core|exploration|conquest|development)_focus_\d+(_\d+)?_completed$")
INCOME_RESOURCES = ("minerals", "consumer_goods")
TOOLTIP_TEXT_KEYS = ("fail_text", "success_text", "text")
PROGRESS_KEYS = ("mode", "current_val_coeff", "final_val_coeff")
UNWRAPPED = ("simple_progress", "custom_progress")
DEFINES = {
    "tierMin": "COUNTRY_FOCUS_CARDS_TIER_MIN",
    "tierMax": "COUNTRY_FOCUS_CARDS_TIER_MAX",
    "nextTierCoefficient": "COUNTRY_FOCUS_NEXT_TIER_ENABLING_COEFFICIENT",
    "costWaivedYears": "COUNTRY_FOCUS_COST_WAIVED_YEARS",
}
COUNT_LEAVES = ("pop_amount", "num_unique_species", "num_tradition_categories", "num_repeatable_techs")
DEFERRED = {
    "core_focus_106": "M50: colony designations (set a designation on a non-capital colony)",
    "exploration_focus_115": "M23: alien life found on a surveyed world (first_alien_life)",
    "exploration_focus_210": "M23: pre-FTL natives and observation stations",
    "development_focus_420": "M37: waystation networks",
    "development_focus_425": "M37: arkship fleets",
    "core_focus_138": "M50: planetary decisions (planetary_decision_enacted)",
    "exploration_focus_220": "tech_wormhole_stabilization is not in the model, so the card can never be possible (entered_wormhole needs a wormhole jump)",
    "exploration_focus_300": "M40: Machine Age dyson swarm output (swarm_30_research)",
    "exploration_focus_315": "excluded by user decision: Astral Planes",
    "exploration_focus_410": "M52: debris of fallen empires and crises is not modelled",
    "exploration_focus_415": "M52: debris of fallen empires and crises is not modelled",
    "conquest_focus_405": "M52: total wars (is_total_war)",
    "conquest_focus_410": "M52: marauder crisis (fought_khan)",
    "conquest_focus_415": "M52: gray goo crisis (fought_tempest)",
    "conquest_focus_515": "reanimator leviathans: the Machine Age reanimation project is not in the model (reanimated_leviathan)",
    "development_focus_225": "M51: diplomatic favors (favor_gained)",
    "development_focus_300": "M40: Machine Age dyson swarm output (swarm_80)",
    "development_focus_305": "M47: arc furnace planets (furnace_15)",
    "development_focus_515": "M36: Biogenesis behemoth egg (menace crisis perk)",
    "development_focus_520": "M36: Biogenesis genomic research facility",
}


def metric(name: str, value: float, cmp: str = ">=") -> dict[str, Any]:
    return {"op": "focus-metric", "name": name, "cmp": cmp, "value": value}


def provided(name: str) -> bool:
    return name in DERIVED_FLAGS or name in EVENT_FLAGS


def flag_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    if provided(raw):
        return metric(raw, 1)
    if raw in NEVER_FLAGS:
        return triggers.FALSE
    if COMPLETION_FLAGS.match(raw):
        return metric(raw, 1)
    raise triggers.UnknownTrigger(f"has_country_flag:{raw}")


def count_leaf(name: str) -> Any:
    return lambda raw, entry_op: metric(name, source.scalar(raw), entry_op)


def variable_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    which = str(fields["which"]).strip(chr(34))
    if which.startswith("value:"):
        which = which[len("value:"):]
    if not provided(which):
        raise triggers.UnknownTrigger(f"check_variable:{which}")
    value = next(item for item in block if item[0] == "value")
    return metric(which, source.scalar(value[1]), cw.op_of(value))


def income_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    resource = fields["resource"]
    if resource not in INCOME_RESOURCES:
        raise triggers.UnknownTrigger(f"has_monthly_income:{resource}")
    value = next(item for item in block if item[0] == "value")
    return metric(f"income_{resource}", source.scalar(value[1]), cw.op_of(value))


def federation_level_leaf(block: Any) -> dict[str, Any]:
    level = source.scalar(source.named(block).get("federation_level"))
    if level != 5:
        raise triggers.UnknownTrigger("federation_level")
    return metric("federation_level_5", 1)


def focus_leaves() -> tuple[dict[str, Any], dict[str, Any]]:
    scalars = {
        "has_country_flag": flag_leaf,
        "has_global_flag": lambda raw, entry_op: triggers.TRUE if raw == "game_started" else triggers.FALSE,
        "has_menace_perk": lambda raw, entry_op: triggers.FALSE,
        "has_crisis_perk": lambda raw, entry_op: triggers.FALSE,
        "has_good_relationships": lambda raw, entry_op: metric("has_good_relationships", 1) if raw == "yes" else triggers.negation(metric("has_good_relationships", 1)),
        "has_encountered_other_species": lambda raw, entry_op: metric("had_first_contact", 1),
        "days_passed": lambda raw, entry_op: triggers.TRUE,
        "is_crowdsourcing_empire": lambda raw, entry_op: triggers.literal(raw != "yes"),
        **{name: count_leaf(name) for name in COUNT_LEAVES},
    }
    blocks = {
        "check_variable": variable_leaf,
        "check_variable_arithmetic": variable_leaf,
        "has_monthly_income": income_leaf,
        "any_relation": lambda block: metric("can_form_federation", 1),
        "federation": federation_level_leaf,
    }
    return scalars, blocks


def entry(key: str, raw: Any, op: str) -> Any:
    return cw.Entry(key, raw, op)


def limit_of(raw: Any) -> list[Any]:
    limits = [item[1] for item in raw if item[0] == "limit"]
    return limits[0] if limits else [item for item in raw if item[0] != "custom_progress"]


def flatten(block: Any) -> Any:
    if not isinstance(block, list) or all(isinstance(item, str) for item in block):
        return block
    flat: list[Any] = []
    skip_else = False
    for item in block:
        key, raw = item
        if key == "else" and skip_else:
            skip_else = False
            continue
        skip_else = False
        if key in PROGRESS_KEYS or key in TOOLTIP_TEXT_KEYS and key != "text":
            continue
        if key == "if" and isinstance(raw, list):
            flat += flatten(limit_of(raw))
            skip_else = True
        elif key in UNWRAPPED and isinstance(raw, list):
            flat += flatten(raw)
        elif key == "custom_tooltip" and isinstance(raw, list):
            flat += [part for part in flatten(raw) if part[0] not in TOOLTIP_TEXT_KEYS]
        else:
            flat.append(entry(key, flatten(raw), cw.op_of(item)))
    return flat


def with_base(key: str, blocks: dict[str, Any], field: str) -> Any:
    block = source.named(blocks[key])
    if field in block:
        return block[field]
    base = block.get("base")
    return with_base(base, blocks, field) if isinstance(base, str) and base in blocks else None


def compile_condition(block: Any, row: str, field: str) -> dict[str, Any] | None:
    scalars, blocks = focus_leaves()
    with triggers.leaf_mode(scalars, blocks):
        return weights.compile_row_condition(flatten(block), "country-focus", row, field)


def card_progress(card: Any, category: str) -> list[dict[str, Any]]:
    gains = []
    for key, raw in source.pairs(card or []):
        if key == "add_focus_progress" and isinstance(raw, list):
            fields = source.named(raw)
            gains.append({"category": fields["category"], "amount": source.scalar(fields["amount"])})
    return gains


def card_flags(card: Any) -> list[str]:
    return [raw for key, raw in source.pairs(card or []) if key == "set_country_flag" and isinstance(raw, str)]


def possible_pairs(block: Any) -> list[tuple[str, Any]]:
    found: list[tuple[str, Any]] = []
    for key, raw in source.pairs(block or []):
        if key in ("NOT", "NOR"):
            continue
        found.append((key, raw))
        if isinstance(raw, list):
            found += possible_pairs(raw)
    return found


def deferral(key: str, possible: Any, achievement: Any) -> str | None:
    if key in DEFERRED:
        return DEFERRED[key]
    pairs = possible_pairs(possible) + possible_pairs(achievement)
    if ("is_nomadic", "yes") in pairs:
        names = [str(value).strip(chr(34)) for name, value in pairs if isinstance(value, str) and (name == "which" or value.startswith(("completed_contract", "contract_completed")))]
        contracts = [name for name in names if name.startswith(("completed_contract", "contract_completed"))]
        if contracts and all(provided(name) for name in contracts):
            return None
        return "M38: nomad contracts" if contracts else "M37: nomad empires (arkships, waystations, arkship districts)"
    if ("is_wilderness_empire", "yes") in pairs:
        return "M48: wilderness districts of the Plantoids pack"
    if ("country_uses_bio_ships", "yes") in pairs or ("has_civic", "civic_beastmasters") in pairs:
        return "M35: bio ships (maulers, weavers, space amoebas)"
    return None


def card_rows() -> list[dict[str, Any]]:
    rows = []
    for default_category, path in CARD_FILES.items():
        blocks = {key: value for key, value in source.parse(path) if isinstance(value, list)}
        for key in blocks:
            category = with_base(key, blocks, "category") or default_category
            tier = with_base(key, blocks, "tier")
            achievement = with_base(key, blocks, "condition_for_achievement")
            possible = with_base(key, blocks, "possible")
            if achievement is None or tier is None:
                report.exclude_row("country-focus", key, "card has no achievement condition or tier")
                continue
            reason = deferral(key, possible, achievement)
            if reason is not None:
                report.exclude_row("country-focus", key, f"deferred, {reason}")
                continue
            override = ACHIEVEMENT_OVERRIDES.get(key)
            condition = metric(override, 1) if override else compile_condition(achievement, key, "condition_for_achievement")
            gate = compile_condition(possible, key, "possible") if possible else triggers.TRUE
            if condition is None or gate is None:
                continue
            rows.append({
                "id": key.replace("_focus_", "-"),
                "category": "core" if category == "core_focus" else category,
                "tier": source.scalar(tier),
                "achievement": condition,
                "possible": gate,
                "progress": card_progress(with_base(key, blocks, "on_success"), category),
                "raises": card_flags(with_base(key, blocks, "on_success")),
            })
    return rows


def prune_missing_completions(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    while True:
        raised = {flag for row in rows for flag in row["raises"]}
        missing = {row["id"]: name for row in rows if (name := missing_completion(row, raised))}
        if not missing:
            return rows
        for row_id, name in missing.items():
            report.exclude_row("country-focus", row_id.replace("-", "_focus_", 1), f"deferred, M38: needs {name} from a deferred nomad contract card")
        rows = [row for row in rows if row["id"] not in missing]


def missing_completion(row: dict[str, Any], raised: set[str]) -> str:
    for predicate in (row["achievement"], row["possible"]):
        for name in metric_names(predicate):
            if COMPLETION_FLAGS.match(name) and name not in raised:
                return name
    return ""


def metric_names(predicate: Any) -> list[str]:
    if not isinstance(predicate, dict):
        return []
    found = [predicate["name"]] if predicate.get("op") == "focus-metric" else []
    for key in ("args",):
        for child in predicate.get(key, []):
            found += metric_names(child)
    if "arg" in predicate:
        found += metric_names(predicate["arg"])
    return found


def weapon_techs() -> list[str]:
    body = source.named(source.parse("common/scripted_triggers/00_scripted_triggers.txt"))["weapon_tech_increased"]
    return [renames.generic(raw) for key, raw in source.pairs(source.named(body).get("OR", [])) if key == "last_increased_tech"]


def flag_providers() -> list[dict[str, str]]:
    derived = [{"flag": flag, "kind": "derived", "source": ""} for flag in DERIVED_FLAGS]
    events = [{"flag": flag, "kind": "event", "source": text} for flag, text in EVENT_FLAGS.items()]
    return derived + events


def reward_branches(block: Any) -> list[dict[str, Any]]:
    branches: list[dict[str, Any]] = []
    guards: list[dict[str, Any]] = []
    for key, raw in source.pairs(block):
        if key == "add_research_option" and isinstance(raw, str):
            branches.append({"when": triggers.TRUE, "tech": renames.generic(raw)})
        elif key in ("if", "else_if") and isinstance(raw, list):
            limit = source.named(raw).get("limit", [])
            when, unknown = triggers.compile_condition(limit)
            if when is None:
                report.drop_row("country-focus", "reward", "limit", unknown or "?")
                continue
            guards.append(when)
            branches += [{**branch, "when": triggers.conjunction([when, branch["when"]])} for branch in reward_branches([item for item in raw if item[0] != "limit"])]
        elif key == "else" and isinstance(raw, list):
            others = triggers.negation(triggers.disjunction(guards)) if guards else triggers.TRUE
            branches += [{**branch, "when": triggers.conjunction([others, branch["when"]])} for branch in reward_branches(raw)]
    return branches


def reward_rows() -> list[dict[str, Any]]:
    scalars, blocks = focus_leaves()
    with triggers.leaf_mode(scalars, blocks):
        return _reward_rows()


def _reward_rows() -> list[dict[str, Any]]:
    rows = []
    for category, path in REWARD_FILES.items():
        for key, block in source.parse(path):
            if not isinstance(block, list):
                continue
            fields = source.named(block)
            branches = reward_branches(fields.get("on_success", []))
            if not branches:
                report.exclude_row("country-focus", key, "reward grants no research option")
                continue
            rows.append({"id": key.replace("_rewards_", "-"), "category": category, "cost": source.scalar(fields["cost"]), "options": branches})
    return rows


def category_rows() -> list[dict[str, Any]]:
    blocks = {key: value for key, value in source.parse(CATEGORY_FILE) if isinstance(value, list)}
    rows = []
    for category in SELECTABLE:
        fields = source.named(blocks[category])
        cost = source.named(source.named(fields["resources"]).get("cost", []))
        rows.append({
            "id": category,
            "switchCost": {"unity": source.scalar(cost["unity"])},
            "startingWeight": weights.compile_weight(fields["starting_weight"], "country-focus", guarded_row=category),
        })
    return rows


def extract_focus() -> dict[str, Any]:
    constants = {name: source.define(define) for name, define in DEFINES.items()}
    return {
        "categories": category_rows(),
        "cards": prune_missing_completions(card_rows()),
        "rewards": reward_rows(),
        "constants": [constants],
        "flagProviders": flag_providers(),
        "weaponTechs": weapon_techs(),
    }
