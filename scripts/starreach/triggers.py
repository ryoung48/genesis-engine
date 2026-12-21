from __future__ import annotations

import re
from functools import lru_cache
from contextlib import contextmanager
from typing import Any, Callable, Iterator

import renames
import source
from source import cw

Predicate = dict[str, Any]

TRUE: Predicate = {"op": "const", "value": True}
FALSE: Predicate = {"op": "const", "value": False}

TRUE_DLCS = {
    "Utopia", "Megacorp", "Federations", "Apocalypse", "Nemesis", "Overlord",
    "Leviathans Story Pack", "Distant Stars Story Pack", "Ancient Relics Story Pack",
    "Synthetic Dawn Story Pack", "Infernals Species Pack", "The Machine Age",
    "Humanoids Species Pack", "Plantoids Species Pack", "Lithoids Species Pack",
    "Necroids Species Pack", "Aquatics Species Pack", "Toxoids Species Pack",
}

SPECIES_BLOCKS = {
    "ethics": "has-ethic",
    "civics": "has-civic",
    "authority": "has-authority",
    "origin": "has-origin",
    "species_archetype": "species-archetype",
    "preferred_planet_class": "ideal-class",
    "traits": "has-trait",
    # M20b species class and graphical culture (M20d: species_class is the portrait class)
    "species_class": "species-class",
    "graphical_culture": "graphical-culture",
}
LEAF_MAPPERS: dict[str, Callable[[str], str | None]] = {
    "has-ethic": renames.ethic_id,
    "has-authority": renames.AUTHORITIES.get,
    "species-archetype": renames.ARCHETYPES.get,
    "species-class": renames.SPECIES_CLASSES.get,
    "ideal-class": renames.planet_class,
    "graphical-culture": lambda raw: None,
}
SPECIES_SCOPES = {"founder_species?", "owner_species", "owner", "owner?", "owner_or_space_owner", "owner_or_space_owner?"}
IGNORED_KEYS = {"optimize_memory", "show_at_empire_creation", "show_if_met", "show_if_trigger_false", "show_trigger_if_true", "text", "custom_tooltip", "fail_text", "show_only_custom_tooltip", "success_text"}
MAX_EXPANSION_DEPTH = 12

# M20b: DLCs whose civics and origins are in scope (all but Willpower, Astral Planes, Cosmic Storms)
GOVERNMENT_DLCS = {"Galactic Paragons", "Grand Archive", "BioGenesis", "Shadows of the Shroud", "Nomads", "First Contact Story Pack"}


class UnknownTrigger(Exception):
    pass


def literal(value: Any) -> Predicate:
    return {"op": "const", "value": bool(value)}


def truthy(value: Any) -> bool:
    return value in ("yes", True)


def is_const(predicate: Predicate, value: bool) -> bool:
    return predicate.get("op") == "const" and predicate["value"] is value


def conjunction(parts: list[Predicate]) -> Predicate:
    flat: list[Predicate] = []
    for part in parts:
        if is_const(part, False):
            return FALSE
        if is_const(part, True):
            continue
        flat.extend(part["args"] if part["op"] == "and" else [part])
    if not flat:
        return TRUE
    return flat[0] if len(flat) == 1 else {"op": "and", "args": flat}


def disjunction(parts: list[Predicate]) -> Predicate:
    flat: list[Predicate] = []
    for part in parts:
        if is_const(part, True):
            return TRUE
        if is_const(part, False):
            continue
        flat.extend(part["args"] if part["op"] == "or" else [part])
    if not flat:
        return FALSE
    return flat[0] if len(flat) == 1 else {"op": "or", "args": flat}


def negation(part: Predicate) -> Predicate:
    if part.get("op") == "const":
        return literal(not part["value"])
    if part["op"] == "not":
        return part["arg"]
    return {"op": "not", "arg": part}


def comparison(op: str, entry_op: str, raw: Any, extra: dict[str, Any] | None = None) -> Predicate:
    predicate: Predicate = {"op": op, "cmp": entry_op, "value": source.scalar(raw)}
    if extra:
        predicate.update(extra)
    return predicate


def boolean_leaf(op: str, raw: Any, extra: dict[str, Any] | None = None) -> Predicate:
    predicate: Predicate = {"op": op, "value": True}
    if extra:
        predicate.update(extra)
    return predicate if truthy(raw) else negation(predicate)


GALCOM_GLOBAL_FLAGS = {  # M51: global flags the galactic community writes (common/resolutions) or derives from the crisis state
    "galactic_community_resolution_passed", "galactic_council_formed", "resolution_with_breach_effect_passed", "recent_galcom_sanctions_passed",
    "war_in_heaven_ongoing", "resolution_council_denouncement_abolished", "galactic_market_founded", "galactic_focus_war_in_heaven",
    "organic_slave_trade_banned_flag", "sentient_slave_trade_banned_flag", "galactic_community_crisis_fighting", "tiyanki_extinct",
    "galactic_council_veto", "resolution_galactic_market_relocated_recently", "ongoing_prethoryn_invasion", "great_khan_dead",
    "great_khan_announcement", "gray_goo_crisis_active", "galactic_focus_crisis_unbidden", "galactic_focus_crisis_prethoryn",
    "galactic_focus_crisis_nanites", "galactic_focus_crisis_greatkhan", "galactic_focus_crisis_contingency",
    "galactic_community_resolution_divinity_right_to_work", "galactic_community_resolution_divinity_comfort_the_fallen",
    "extradimensional_invasion_defeated", "extradimensional_invasion_happened", "ai_invasion_ongoing", "ai_invasion_defeated",
    "ongoing_market_nomination", "ongoing_market_relocation_nomination", "prethoryn_invasion_defeated", "graygoo_defeated",
    "war_in_heaven_ended", "marauder_crisis_ongoing", "imperial_charter_granted", "independent_gdf", "gdf_active",
    "galactic_focus_pass_a_resolution_completed", "ongoing_unbidden_invasion", "galactic_focus_crisis_synth_queen", "synth_queen_defeated",
    "voidworms_plague_crisis_ended", "voidworms_plague_crisis_started", "crisis_stage_1", "crisis_stage_2", "crisis_stage_3", "crisis_stage_4",
}


def global_flag_leaf(raw: Any, value: bool = True) -> Predicate:
    name = str(raw).strip(chr(34))
    if name not in GALCOM_GLOBAL_FLAGS:
        return FALSE
    predicate: Predicate = {"op": "global-flag", "value": name}
    return predicate if value else negation(predicate)


def tech_gate(tech: str) -> Predicate:
    return {"op": "has-technology", "value": renames.generic(tech.strip(chr(34)))}


def planet_class_leaf(raw: str) -> Predicate:
    mapped = renames.planet_class(raw)
    return {"op": "planet-class", "value": mapped} if mapped else FALSE


def climate_leaf(climate: str, raw: Any) -> Predicate:
    predicate = {"op": "climate", "value": climate}
    return predicate if truthy(raw) else negation(predicate)


def star_flag_leaf(raw: str) -> Predicate:
    if raw == "empire_home_system":
        return {"op": "home-system", "value": True}
    if raw == "empire_cluster":
        return {"op": "home-cluster", "value": True}
    return FALSE


def dlc_leaf(raw: str) -> Predicate:
    return literal(raw in TRUE_DLCS)


STATION_DEPOSITS = {"shipclass_mining_station": "mining", "shipclass_research_station": "research", "shipclass_observation_station": "observation"}  # M45: common/deposits station classes, see tables_deposits.STATIONS


def deposit_leaf(raw: Any) -> Predicate:  # M45: `has_deposit = yes|no` asks whether the planet carries any deposit, `has_deposit = d_x` names one
    if raw in ("yes", "no"):
        return negation({"op": "deposit-count", "cmp": "=", "value": 0}) if truthy(raw) else {"op": "deposit-count", "cmp": "=", "value": 0}
    return {"op": "has-deposit", "value": renames.generic(raw)}


def referenced(op: str, mapper: Callable[[str], str | None]) -> Callable[[Any, str], Predicate]:
    def build(raw: Any, entry_op: str) -> Predicate:
        mapped = mapper(raw) if isinstance(raw, str) else None
        return {"op": op, "value": mapped} if mapped else FALSE

    return build


def free_districts_leaf(block: Any) -> Predicate:
    fields = source.named(block)
    district = renames.DISTRICT_TYPES.get(fields.get("type"))
    value = None
    entry_op = ">"
    for item in block:
        if item[0] == "value":
            value, entry_op = source.scalar(item[1]), cw.op_of(item)
    if district is None or value is None:
        raise UnknownTrigger("num_free_districts")
    return {"op": "free-districts", "district": district, "cmp": entry_op, "value": value}


def num_districts_leaf(block: Any) -> Predicate:
    fields = source.named(block)
    district = renames.DISTRICT_TYPES.get(fields.get("type")) or renames.SET_DISTRICT_TYPES.get(fields.get("type"))
    value = None
    entry_op = ">"
    for item in block:
        if item[0] == "value":
            value, entry_op = source.scalar(item[1]), cw.op_of(item)
    if fields.get("type") == "any" and value is not None:
        return {"op": "num-districts", "district": "any", "cmp": entry_op, "value": value}
    if value is None or fields.get("type") not in renames.KNOWN_DISTRICTS:
        raise UnknownTrigger("num_districts")
    if district is None:
        return literal(compare_zero(entry_op, value))
    return {"op": "num-districts", "district": district, "cmp": entry_op, "value": value}


def compare_zero(entry_op: str, value: float) -> bool:
    return {"<": 0 < value, "<=": 0 <= value, ">": 0 > value, ">=": 0 >= value, "=": value == 0}[entry_op]


def artificial_leaf(raw: Any) -> Predicate:
    either = disjunction([{"op": "planet-class", "value": name} for name in renames.ARTIFICIAL_CLASSES])
    return either if truthy(raw) else negation(either)


def spiritualist_leaf(raw: Any) -> Predicate:
    either = disjunction([{"op": "has-ethic", "value": "devout"}, {"op": "has-ethic", "value": "fanatic-devout"}])
    return either if truthy(raw) else negation(either)


def archetype_leaf(archetype: str, raw: Any) -> Predicate:
    predicate = {"op": "species-archetype", "value": archetype}
    return predicate if truthy(raw) else negation(predicate)


OWNER_PLANETS = {"scope": False}


def modifier_leaf(raw: str) -> Predicate:
    if raw in renames.DECISION_MODIFIERS:
        op = "owner-colony-modifier" if OWNER_PLANETS["scope"] else "has-colony-modifier"
        return {"op": op, "value": renames.DECISION_MODIFIERS[raw]}
    mapped = renames.FEATURES.get("pm_" + raw)
    return {"op": "has-feature", "value": mapped} if mapped else FALSE


def regulation_leaf(modifier: str, raw: str) -> Predicate:
    leaf = modifier_leaf(modifier)
    return leaf if truthy(raw) else negation(leaf)


ZONE_GROUPS = {
    "research": ["research-unity", "research", "research-physics", "research-society", "research-engineering"],
    "unspecialized_research": ["research-unity", "research"],
    "research_unity": ["research-unity"],
    "research_physics": ["research-physics"],
    "research_society": ["research-society"],
    "research_engineering": ["research-engineering"],
    "industrial": ["industrial", "foundry", "factory"],
    "foundry": ["industrial", "foundry"],
    "factory": ["industrial", "factory"],
    "agriculture": ["food"],
    "mining": ["minerals"],
    "generator": ["energy"],
    "trade": ["trade"],
    "fortress": ["fortress"],
    "unity": ["research-unity", "unity"],
}
BUILT_MEGASTRUCTURE_FLAG = "has_built_or_repaired_megastructure"
UNSET_FLAG_KEYS = {"has_country_flag", "has_carrier_flag"}
MODELLED_CARRIER_FLAGS = {"cosmic_dawn_homeworld"}  # M43d: planet flag of the cosmic dawn capital (events/infernals_1_events.txt:139), kept in the empire ledger
MERCENARY_ENCLAVE_TARGET = "event_target:mercenary_enclave_country"
UNMODELLED_ENCLAVE_MODIFIERS = {"mercenary_fleet_size_upgrade_2", "mercenary_fleet_size_upgrade_4", "merc_financial_troubles"}


JOB_IDS = {"physicist": "researcher:physics", "biologist": "researcher:society", "engineer": "researcher:engineering", "foundry": "metallurgist", "patrol_drone": "enforcer"}


def job_id(raw: str) -> str:
    return JOB_IDS.get(raw) or raw.replace("_", "-")


def zone_group_leaf(zones: list[str]) -> Callable[[Any, str], Predicate]:
    def build(raw: Any, entry_op: str) -> Predicate:
        found = disjunction([{"op": "has-zone", "value": zone} for zone in zones])
        return found if truthy(raw) else negation(found)

    return build


HYPERTHERMIA_TARGET = "event_target:hyperthermia_empire"


def same_value_leaf(raw: Any) -> Predicate:
    if raw != HYPERTHERMIA_TARGET:
        raise UnknownTrigger("is_same_value")
    return {"op": "has-ascension-perk", "value": "galactic-hyperthermia"}  # M43c: the saved event target is the empire holding the perk (events/infernals_crisis_events.txt:403)


def num_buildings_leaf(block: Any) -> Predicate:
    fields = source.named(block)
    building = fields.get("type")
    value = None
    entry_op = "<"
    for item in block:
        if item[0] == "value":
            value, entry_op = source.scalar(item[1]), cw.op_of(item)
    if not isinstance(building, str) or value is None:
        raise UnknownTrigger("num_buildings")
    return {"op": "building-count", "building": renames.generic(building), "cmp": entry_op, "value": value}


def without_absent_flags(value: Any) -> Any:
    if not isinstance(value, list) or all(isinstance(item, str) for item in value):
        return value
    cleaned = []
    for item in value:
        key, child = item
        if key == "has_country_flag" and child == BUILT_MEGASTRUCTURE_FLAG:
            cleaned.append(cw.Entry("has_built_or_repaired_megastructure", "yes", cw.op_of(item)))
        elif key in ("has_country_flag", "has_global_flag") and child in MODELLED_FLAGS:  # M29b, M42b: global flags of the Paragons chains live in the empire ledger
            cleaned.append(cw.Entry("has_modelled_flag", child, cw.op_of(item)))
        elif key in ("owner", "any_owned_planet") and isinstance(child, list) and any(flag in str(child) for flag in MODELLED_CARRIER_FLAGS) and "any_owned_planet" in (str(child) + key):  # M43d: [owner = ] { any_owned_planet = { has_carrier_flag = cosmic_dawn_homeworld } }
            cleaned.append(cw.Entry("has_modelled_flag", next(flag for flag in MODELLED_CARRIER_FLAGS if flag in str(child)), cw.op_of(item)))
        elif key == "has_carrier_flag" and child in MODELLED_CARRIER_FLAGS:  # M43d
            cleaned.append(cw.Entry("has_modelled_flag", child, cw.op_of(item)))
        elif key in UNSET_FLAG_KEYS:
            cleaned.append(cw.Entry("always", "no", cw.op_of(item)))
        elif key == "is_infernal_empire":  # M43g: scripted_triggers/00_scripted_triggers.txt:1873 owner_species has trait_infernal (the infernal species class)
            cleaned.append(cw.Entry("is_species_class", "INF", "=") if child == "yes" else cw.Entry("NOT", [cw.Entry("is_species_class", "INF", "=")], "="))
        elif key == "is_hive_empire_with_machines":  # M27: machine subspecies are not modelled
            cleaned.append(cw.Entry("always", "no" if child == "yes" else "yes", cw.op_of(item)))
        elif key == "is_lithoid_or_infernal_empire":  # M27: infernal empires are absent
            cleaned.append(cw.Entry("is_lithoid_empire", child, cw.op_of(item)))
        elif key == MERCENARY_ENCLAVE_TARGET and isinstance(child, list):
            cleaned.extend(without_absent_flags(child))
        elif key == "has_modifier" and child in UNMODELLED_ENCLAVE_MODIFIERS:
            cleaned.append(cw.Entry("always", "no", cw.op_of(item)))
        else:
            cleaned.append(cw.Entry(key, without_absent_flags(child), cw.op_of(item)))
    return cleaned


def system_resource_leaf(block: Any) -> Predicate:
    resource = next((source.named(value).get("type") for key, value in block if key == "has_resource" and isinstance(value, list)), None)
    mapped = renames.resource(resource) if isinstance(resource, str) else None
    return {"op": "system-resource", "value": mapped} if mapped else FALSE


def has_zone_leaf(block: Any) -> Predicate:
    zone = source.named(block).get("zone")
    mapped = renames.generic(zone) if isinstance(zone, str) else None
    return {"op": "has-zone", "value": mapped} if mapped in renames.ZONES else FALSE


def council_trait_leaf(block: Any) -> Predicate:
    return {"op": "council-trait", "value": renames.generic(source.named(block)["TRAIT"])}


def scalar_leaves() -> dict[str, Callable[[Any, str], Predicate]]:
    boolean = lambda op: (lambda raw, entry_op: boolean_leaf(op, raw))
    numeric = lambda op: (lambda raw, entry_op: comparison(op, entry_op, raw))
    return {
        "is_planet_class": lambda raw, entry_op: planet_class_leaf(raw),
        "is_star": boolean("is-star"),
        "is_primary_star": boolean("primary-star"),
        "is_asteroid": boolean("asteroid"),
        "is_artificial": lambda raw, entry_op: artificial_leaf(raw),
        "is_inside_nebula": boolean("in-nebula"),
        "is_dry": lambda raw, entry_op: climate_leaf("dry", raw),
        "is_wet": lambda raw, entry_op: climate_leaf("wet", raw),
        "is_cold": lambda raw, entry_op: climate_leaf("cold", raw),
        "has_climate": lambda raw, entry_op: {"op": "climate", "value": raw},
        "planet_size": numeric("planet-size"),
        "num_modifiers": numeric("num-features"),
        "num_moons": numeric("num-moons"),
        "is_moon": boolean("is-moon"),
        "has_moon": boolean("has-moon"),
        "is_colonizable": boolean("colonizable"),
        "is_terraforming_candidate": lambda raw, entry_op: literal(not truthy(raw)),
        "has_planet_modifier": referenced("has-feature", lambda raw: FEATURES_KEPT.get(raw)),
        "has_deposit": lambda raw, entry_op: deposit_leaf(raw),  # M45
        "has_deposit_for": lambda raw, entry_op: {"op": "has-station-deposit", "value": STATION_DEPOSITS[raw]},  # M45
        "has_any_strategic_resource": lambda raw, entry_op: boolean_leaf("has-strategic-deposit", raw),  # M45
        "num_planets_in_system": lambda raw, entry_op: comparison("system-planets", entry_op, raw),  # M45
        "has_star_flag": lambda raw, entry_op: star_flag_leaf(raw),
        "has_planet_flag": lambda raw, entry_op: FALSE,
        "has_global_flag": lambda raw, entry_op: global_flag_leaf(raw),  # M51
        "has_active_tenet": lambda raw, entry_op: FALSE,
        "is_same_value": lambda raw, entry_op: same_value_leaf(raw),  # M43c
        "has_crisis_level": lambda raw, entry_op: {"op": "has-flag", "value": f"crisis_level:{raw}"},  # M43c: CRISIS_PATH raises the flag for every unlocked level
        "host_has_dlc": lambda raw, entry_op: dlc_leaf(raw),
        "local_has_dlc": lambda raw, entry_op: dlc_leaf(raw),
        "has_technology": lambda raw, entry_op: {"op": "has-technology", "value": renames.generic(raw)},
        "has_ethic": referenced("has-ethic", renames.ethic_id),
        "has_civic": lambda raw, entry_op: {"op": "has-civic", "value": renames.generic(raw)},
        "has_valid_civic": lambda raw, entry_op: {"op": "has-valid-civic", "value": renames.generic(raw)},
        "has_authority": referenced("has-authority", renames.AUTHORITIES.get),
        "has_origin": lambda raw, entry_op: {"op": "has-origin", "value": renames.generic(raw)},
        "has_tradition": lambda raw, entry_op: {"op": "has-tradition", "value": renames.generic(raw)},
        "has_ascension_perk": lambda raw, entry_op: {"op": "has-ascension-perk", "value": renames.generic(raw)},
        "num_ascension_perks": numeric("num-ascension-perks"),
        "num_tradition_categories": numeric("num-tradition-trees"),  # M36: ascension_perks/00_ascension_paths.txt:73 path limit
        "has_policy_flag": lambda raw, entry_op: {"op": "has-policy-flag", "value": renames.generic(raw)},
        "has_built_or_repaired_megastructure": boolean("built-megastructure"),
        "is_subject": boolean("is-subject"),
        "is_at_war": boolean("at-war"),
        "has_federation": boolean("has-federation"),
        "is_galactic_community_member": boolean("community-member"),
        "is_galactic_community_formed": boolean("community-formed"),
        "is_active_resolution": lambda raw, entry_op: {"op": "resolution-active", "value": renames.resolution_id(str(raw).strip(chr(34)))},
        "has_ai_personality": lambda raw, entry_op: {"op": "has-personality", "value": renames.generic(raw)},
        "has_ai_personality_behaviour": lambda raw, entry_op: {"op": "has-behaviour", "value": raw},
        "is_part_of_galactic_council": boolean("on-council"),
        "is_galactic_custodian": boolean("is-custodian"),  # M51
        "is_galactic_emperor": boolean("is-emperor"),
        "has_galactic_custodian": boolean("has-custodian"),
        "has_galactic_emperor": boolean("has-emperor"),
        "is_galactic_council_established": lambda raw, entry_op: global_flag_leaf("galactic_council_formed", truthy(raw)),
        "is_permanent_councillor": boolean("permanent-councillor"),
        "is_in_breach_of_any": boolean("in-breach"),
        "in_breach_of": lambda raw, entry_op: {"op": "in-breach-of", "value": renames.resolution_id(str(raw).strip(chr(34)))},
        "is_denounced": boolean("denounced"),
        "is_custodianship_extended": boolean("custodian-extended"),
        "is_years_since_community_formation": numeric("years-since-community"),
        "galactic_community_rank": numeric("community-rank"),
        "num_council_positions": numeric("council-size"),
        "years_passed": numeric("years-passed"),
        "galaxy_percentage": numeric("galaxy-percentage"),  # M41
        "is_gestalt": boolean("gestalt"),
        "is_machine_empire": boolean("machine-empire"),
        "is_hive_empire": boolean("hive-empire"),
        "is_megacorp": boolean("megacorp"),
        "is_regular_empire": boolean("regular-empire"),
        "is_nomadic": boolean("nomadic"),  # M37: nomad empires exist (Government.nomadic)
        "species_archetype": lambda raw, entry_op: {"op": "species-archetype", "value": renames.ARCHETYPES.get(raw, "none")},
        "always": lambda raw, entry_op: literal(truthy(raw)),
        "is_country_type": lambda raw, entry_op: literal(raw == "default"),
        "country_type": lambda raw, entry_op: literal(raw == "default"),
        "is_ai": lambda raw, entry_op: literal(True) if truthy(raw) else FALSE,
        "exists": lambda raw, entry_op: TRUE,
        "country_uses_bio_ships": lambda raw, entry_op: literal(not truthy(raw)),
        "country_uses_consumer_goods": lambda raw, entry_op: boolean_leaf("gestalt", "no" if truthy(raw) else "yes"),
        "is_low_tech_start": lambda raw, entry_op: literal(not truthy(raw)),
        "is_eager_explorer_empire": lambda raw, entry_op: literal(not truthy(raw)),
        "is_archetype": lambda raw, entry_op: {"op": "species-archetype", "value": renames.ARCHETYPES.get(raw, "none")},
        "is_scope_valid": lambda raw, entry_op: literal(truthy(raw)),
        "is_species_class": lambda raw, entry_op: {"op": "species-class", "value": renames.SPECIES_CLASSES[raw]} if raw in renames.SPECIES_CLASSES else FALSE,
        "has_designation": referenced("has-designation", renames.DESIGNATIONS.get),
        "is_capital": boolean("is-capital"),
        "has_unlocked_pleasure_worlds": lambda raw, entry_op: literal(not truthy(raw)),
        "uses_district_set": lambda raw, entry_op: {"op": "district-set", "value": renames.DISTRICT_SETS[raw]} if raw in renames.DISTRICT_SETS else FALSE,
        "is_special_colony_type": lambda raw, entry_op: literal(not truthy(raw)),
        "is_wilderness_empire": lambda raw, entry_op: literal(not truthy(raw)),
        "country_uses_food": lambda raw, entry_op: boolean_leaf("machine-empire", "no" if truthy(raw) else "yes"),
        "is_spiritualist": lambda raw, entry_op: spiritualist_leaf(raw),
        "has_make_spiritualist_perk": lambda raw, entry_op: literal(not truthy(raw)),
        "has_modifier": lambda raw, entry_op: modifier_leaf(raw),
        "has_default_planet_regulation_modifier": lambda raw, entry_op: regulation_leaf("planet_population_control", raw),  # M50: scripted_triggers/10_scripted_triggers_forceofwill.txt:741
        "has_gestalt_planet_regulation_modifier": lambda raw, entry_op: regulation_leaf("planet_population_control_gestalt", raw),
        "is_individual_machine": boolean("machine-empire"),
        "is_lithoid_empire": lambda raw, entry_op: archetype_leaf("lithoid", raw),
        "has_building": lambda raw, entry_op: {"op": "has-building", "value": renames.generic(raw)},
        "pop_amount": numeric("pop-amount"),
        "free_housing": numeric("free-housing"),
        "free_amenities": numeric("free-amenities"),
        "planet_crime": numeric("planet-crime"),
        "planet_devastation": numeric("planet-devastation"),  # events/*.txt `planet_devastation >= N`; value is 100 minus planet health
    }


FEATURES_KEPT: dict[str, str] = dict(renames.FEATURES)


def check_variable_leaf(block: Any) -> Predicate:  # M42b: country variables of the Paragons chains are counters in the flag ledger
    entries = [item for item in block if isinstance(item, tuple)]
    which = str(next(value for key, value in entries if key == "which")).strip('"')
    compared = next(item for item in entries if item[0] == "value")
    return {"op": "flag-compare", "flag": which, "cmp": cw.op_of(compared), "value": source.scalar(compared[1])}


def relic_leaf(raw: Any, entry_op: str) -> Predicate:
    import tables_relics_events

    key = str(raw).strip('"')
    return {"op": "has-relic", "value": tables_relics_events.RELIC_IDS.get(key, renames.generic(key.removeprefix("r_")))}


MODELLED_FLAGS = {  # M29b: country flags raised by story ops (`flag`) and read back by decisions and artifact actions
    "city_of_bones_completed", "oracle_completed", "relic_last_baol_activated", "not_activated_baol", "artifact_yuht_research_completed",
    "irassian_world_found", "yuht_world_found", "vultaum_world_found", "cybrex_world_found", "league_world_found", "baol_world_found", "zroni_world_found",
    "irassian_research_started", "yuht_research_started", "vultaum_research_started", "cybrex_research_started", "league_research_started", "baol_research_started", "zroni_research_started",
    "last_baol_system", "last_zroni_system", "vultaum_intro", "yuht_intro", "first_league_intro", "irassian_intro", "cybrex_intro", "zroni_intro", "baol_intro",
}
MODELLED_FLAGS |= {  # ORIGINS24: country flags of the doorstep and fear of the dark chains (events/origin_events_2.txt, origin_events_3.txt)
    "fotd_leader_cooldown", "fotd_requested_aid_recently", "fotd_exploited_seperatists", "fotd_aided_seperatists", "angered_seperatists",
    "terraforming_tech", "unity_tech", "cloaking_tech", "laser_tech", "mining_tech", "building_tech",
    "slowed_science_ships", "slowed_first_contact", "break_defensive_pact", "break_migration_pact", "support_speratists", "stop_communing_with_shroud", "leave_federation", "have_no_voice",
    "mineral_seperatist_deficit", "food_seperatist_deficit", "energy_seperatist_deficit", "alloy_seperatist_deficit", "consumer_goods_seperatist_deficit",
    "gateway_swarm", "gateway_reactivated", "encountered_first_gateway", "breached_shroud",
}
MODELLED_FLAGS |= {  # M40: country flags of the machine age situations, buildings and the cybernetic creed origin (situations/08_machine_age_situations.txt, events/machine_age_situation_events_1.txt:629, buildings/20_machine_age_buildings.txt:2128)
    "augmentation_center_available", "identity_complex_available",
    "cybernetic_creed_research", "cybernetic_creed_war", "cybernetic_creed_labor", "cybernetic_creed_construction", "cybernetic_creed_general",
    "origin_synthetic_fertility_synths",
}
MODELLED_FLAGS |= {"cosmic_dawn_homeworld"}  # M43d
MODELLED_FLAGS |= {"has_encountered_psionic_auras", "has_encountered_end_aura", "digest_accord_active"}  # M46f: raised by the aura module (shroud/auras)
MODELLED_FLAGS |= {"unlock_accord_creation", "unlock_accord_fractalization", "unlock_accord_distortion", "unlock_accord_intensification", "intensification_activated"}  # M46e: End of the Cycle accord gates, patron_types.txt:1051-1304; set by the situation and update_eotc_accords
MODELLED_FLAGS |= {"allow_terraforming_into_volcanic"}  # M50: set by the infernal crisis (events/infernals_crisis_events.txt:207, M43), read by the volcanic terraform links
MODELLED_FLAGS |= {"crisis_perk_held_elsewhere", "cosmogenesis_aborted", "cosmogenesis_world_built", "cosmogenesis_needle_built"}  # M41: raised by the crisis path module
MODELLED_FLAGS |= {"situation_red_giant_expansion_approach1", "situation_red_giant_expansion_approach2", "situation_red_giant_expansion_approach3", "situation_red_giant_expansion_approach4", "situation_red_giant_continue_siphoning", "situation_red_giant_reverse_inflation", "situation_red_giant_stabilize_the_star", "situation_red_giant_ended", "CD_situation_trigger", "has_cd_storm_project", "has_cd_bribe_project", "Hyperthermia_Lv1_unlocked", "Hyperthermia_Lv2_unlocked", "Hyperthermia_Lv3_unlocked", "Hyperthermia_Lv4_unlocked", "Hyperthermia_Lv5_unlocked", "Hyperthermia_Lv4_project", "Hyperthermia_Peaceful", "red_giant_discovered_crystallized_entropy", "Hyperthermia_Lv4_denied", "built_galactic_crucible", "hyperthermia_perk_held_elsewhere"}  # M43, M43c: flags of the infernal situations and crisis path (13_infernal_situations.txt, 22_galactic_crucible.txt, 00_projects_infernals.txt)
MODELLED_FLAGS |= {"red_giant_reached_stage_2", "red_giant_reached_stage_3", "red_giant_reached_stage_4", "red_giant_reached_stage_5"}  # M43d: set by infernals.65-80, read by the spawn guards of infernals.60 (events/infernals_1_events.txt:1273-1318)
MODELLED_FLAGS |= {"skrand_recruited", "studied_talon", "talon_upgraded"}  # M42: Skrand chain flags (events/paragon_events_3.txt 3005, 3041, 3061)
MODELLED_FLAGS |= {  # M42b: flags of the Beholder, Azaryn, Exakeides and legendary leader origin chains (events/paragon_events*.txt, events/origin_events_paragon.txt)
    "beholder_chain_owner", "azaryn_chain_started", "azaryn_dead", "first_colony", "increase_leader_upkeep", "had_paragon_5010", "leader_visited_1st_system", "leader_visited_2nd_system", "leader_visited_3rd_system",
    "flag_azaryn_option_hesitate", "flag_azaryn_option_intro_done", "flag_azaryn_option_invaluable", "flag_azaryn_option_sacrifice", "flag_azaryn_option_take_life", "flag_azaryn_option_virus", "flag_azaryn_what_is_astrocreation",
    "frozen_legendary_leader_found", "leader_raised_xenophile", "leader_raised_xenophobe", "leader_raised_pacifist", "leader_raised_militarist", "leader_raised_egalitarian", "leader_raised_authoritarian", "leader_raised_spiritualist", "leader_raised_materialist",
    "forgotten_destroyed", "forgotten_imprisoned", "forgotten_negotiated", "paragon_origin_finished_story", "paragon_origin_purges", "paragon_origin_reformists_gone", "paragon_origin_small_problems", "took_reformists_side",
    "made_paragon_speech_custodian", "made_paragon_speech_emperor", "made_paragon_speech_lost", "made_paragon_speech_overlord", "made_paragon_speech_vassal", "made_paragon_speech_win", "luminary_ascension_path", "sr_zro_found",
}


SCALAR_LEAVES = scalar_leaves()
SCALAR_LEAVES.update({
    "has_relic": relic_leaf,  # M29b
    "has_ancrel": lambda raw, entry_op: literal(truthy(raw)),  # M29b: the Ancient Relics Story Pack is in scope
    "has_modelled_flag": lambda raw, entry_op: {"op": "has-flag", "value": str(raw).strip('"')},  # M29b
    "ruler_has_ethic": referenced("ruler-ethic", renames.ethic_id),
    "council_has_ethic": referenced("council-ethic", renames.ethic_id),
    "ruler_ethic_in_empire": lambda raw, entry_op: boolean_leaf("ruler-in-empire", raw),
    "resolution_flag": lambda raw, entry_op: {"op": "resolution-flag", "value": renames.generic(raw)},
})
def any_relation_leaf(block: Any) -> Predicate:
    fields = source.named(block)
    types = [str(raw) for key, raw in source.pairs(fields.get("OR", [])) if key == "is_country_type"]
    if str(fields.get("has_communications")) != "root" or sorted(types) != ["awakened_fallen_empire", "fallen_empire"]:
        raise UnknownTrigger("any_relation")
    return {"op": "contact-fallen", "value": True}


def overlord_leaf(block: Any) -> Predicate:
    parts: list[Predicate] = []
    for item in block:
        key, raw = item
        if key == "opinion_level" and source.named(raw) == {"who": "prev", "level": "neutral"} and cw.op_of(raw[1]) == ">=":
            parts.append({"op": "overlord-neutral", "value": True})
        elif key == "is_part_of_galactic_council" and isinstance(raw, str):
            parts.append({"op": "overlord-on-council", "value": truthy(raw)})
        elif key == "is_galactic_emperor" and isinstance(raw, str):
            parts.append({"op": "overlord-emperor", "value": truthy(raw)})
        elif key == "galactic_community_rank" and isinstance(raw, str):
            parts.append(comparison("overlord-rank", cw.op_of(item), raw))
        else:
            raise UnknownTrigger("overlord")
    return conjunction(parts)


BLOCK_LEAVES: dict[str, Callable[[Any], Predicate]] = {
    "overlord": overlord_leaf,  # resolutions/00_resolutions.txt:7844,7973,8003 (overlord that likes us, on the council or of a given rank)
    "any_relation": any_relation_leaf,  # ascension_perks/00_ascension_perks.txt:1756 (ap_galactic_contender)
    "has_zone": has_zone_leaf,
    "num_free_districts": free_districts_leaf,
    "has_trait_in_council": council_trait_leaf,
    "check_variable": lambda block: check_variable_leaf(block),  # M42b
    "any_neighbor_system": lambda block: TRUE,  # M45: an anomaly rolls when a ship surveys the system, which it reached over a lane from a system its empire already surveyed (anomalies/103_anomaly_categories_extreme_frontiers.txt:732 asks for exactly that), so the neighbour test always holds
    "num_assigned_jobs": lambda block: TRUE,  # M29b: museum-exhibits asks for 100 assigned bureaucrat jobs on the planet (05_ancient_relics_decisions.txt:~270); per-planet job counts are not a predicate, so the gate is open (deviation)
}


BUILDING_SCALAR_LEAVES: dict[str, Callable[[Any, str], Predicate]] = {
    "free_jobs": lambda raw, entry_op: comparison("free-jobs", entry_op, raw),
    "free_district_slots": lambda raw, entry_op: comparison("free-district-slots", entry_op, raw),
    "free_building_slots": lambda raw, entry_op: comparison("free-building-slots", entry_op, raw),
    "num_uncleared_blockers": lambda raw, entry_op: comparison("uncleared-blockers", entry_op, raw),
    "has_carrier_flag": lambda raw, entry_op: FALSE,
    "has_building_construction": lambda raw, entry_op: boolean_leaf("constructing", raw),
    "planet_is_habitat_equivalent": lambda raw, entry_op: artificial_leaf(raw),
    "days_passed": lambda raw, entry_op: FALSE,
    "has_forbidden_jobs": lambda raw, entry_op: FALSE,
    "has_available_jobs": lambda raw, entry_op: {"op": "has-open-job", "value": job_id(raw)},
    "has_any_capped_planet_farming_district": lambda raw, entry_op: TRUE,
    "has_any_capped_planet_mining_district": lambda raw, entry_op: TRUE,
    "has_any_capped_planet_generator_district": lambda raw, entry_op: TRUE,
    "has_district": lambda raw, entry_op: TRUE,
    "has_any_generator_district_or_building": lambda raw, entry_op: TRUE,
    "has_any_mining_district_or_building": lambda raw, entry_op: TRUE,
    "has_any_farming_district_or_building": lambda raw, entry_op: TRUE,
    **{f"has_any_{name}_zone": zone_group_leaf(zones) for name, zones in ZONE_GROUPS.items()},
}
def any_owned_planet_leaf(block: Any) -> Predicate:
    OWNER_PLANETS["scope"] = True
    try:
        return compile_block(block)
    finally:
        OWNER_PLANETS["scope"] = False


def any_owned_pop_group_leaf(block: Any) -> Predicate:
    citizenship = next((value for key, value in source.pairs(block) if key == "has_citizenship_type"), None)
    if citizenship is None or source.named(citizenship).get("type") != "citizenship_slavery" or len(block) != 1:
        raise UnknownTrigger("any_owned_pop_group")
    return {"op": "has-slaves", "value": True}


BUILDING_BLOCK_LEAVES: dict[str, Callable[[Any], Predicate]] = {
    "any_owned_planet": any_owned_planet_leaf,
    "any_owned_pop_group": any_owned_pop_group_leaf,
    "num_districts": num_districts_leaf,
    "num_buildings": num_buildings_leaf,
    "check_modifier_value": lambda block: FALSE,
    "any_system_planet": system_resource_leaf,
}
BUILDING_MODE = {"chains": False}
ABSENT_ORIGINS = {"origin_mindwardens"}
VARIANT_DLCS = ("has_biogenesis_dlc", "has_shroud_dlc")


def dlc_variant_leaf(raw: Any, entry_op: str) -> Predicate:
    return literal(truthy(raw))


def absent_origin_country_leaf(block: Any) -> Predicate:
    origins = [value for key, value in source.pairs(block) if key == "has_origin"]
    if not origins or any(origin not in ABSENT_ORIGINS for origin in origins):
        raise UnknownTrigger("any_country")
    return FALSE


PERK_FLAGS = {
    "purity_tradition_unlocked": ("ap_engineered_evolution",),
    "cloning_tradition_unlocked": ("ap_engineered_evolution",),
    "mutation_tradition_unlocked": ("ap_engineered_evolution",),
    "cybernetics_traditions_unlocked": ("ap_the_flesh_is_weak", "ap_organo_machine_interfacing", "ap_organo_machine_interfacing_assimilator"),
    "synthetics_traditions_unlocked": ("ap_synthetic_evolution",),
    "psionic_traditions_unlocked": ("ap_mind_over_matter",),
    "virtuality_traditions_unlocked": ("ap_synthetic_age",),
    "modularity_traditions_unlocked": ("ap_synthetic_age",),
    "nanotech_traditions_unlocked": ("ap_synthetic_age",),
    "colossus_project": ("ap_colossus",),  # M32 the flag is set when the colossus project ends; tech_colossus (granted only then) is also required
}


def perk_flag_leaf(raw: Any, entry_op: str) -> Predicate:
    if raw in MODELLED_FLAGS:  # M29b
        return {"op": "has-flag", "value": raw}
    perks = PERK_FLAGS.get(raw)
    if perks is None:
        return FALSE
    return disjunction([{"op": "has-ascension-perk", "value": renames.generic(perk)} for perk in perks])


def trait_leaf(raw: Any, entry_op: str) -> Predicate:
    if raw == "trait_cybernetic":
        return TRUE
    return {"op": "machine-empire", "value": True} if raw == "trait_mechanical" else FALSE


def active_tradition_leaf(raw: Any, entry_op: str) -> Predicate:
    return {"op": "has-tradition", "value": renames.generic(raw)}


VARIANT_SCALAR_LEAVES: dict[str, Callable[[Any, str], Predicate]] = {
    **{key: dlc_variant_leaf for key in VARIANT_DLCS},
    "has_country_flag": perk_flag_leaf,
    "has_trait": trait_leaf,
    "has_active_tradition": active_tradition_leaf,
    "exists": lambda raw, entry_op: TRUE,
    "num_owned_planets": lambda raw, entry_op: comparison("owned-planets", entry_op, raw),
}
VARIANT_BLOCK_LEAVES: dict[str, Callable[[Any], Predicate]] = {
    "any_country": absent_origin_country_leaf,
    "from": lambda block: compile_block(block),
    "country_has_situation": lambda block: FALSE,
    "any_situation": lambda block: FALSE,
}
def ethic_leaf(*ids: str) -> Callable[[Any, str], Predicate]:  # M32 is_pacifist and is_spiritualist for the planet killer techs
    def leaf(raw: Any, entry_op: str) -> Predicate:
        found = disjunction([{"op": "has-ethic", "value": item} for item in ids])
        return found if truthy(raw) else {"op": "not", "arg": found}

    return leaf


PLANET_KILLER_LEAVES: dict[str, Callable[[Any, str], Predicate]] = {  # M32
    "is_pacifist": ethic_leaf("peaceful", "fanatic-peaceful"),
    "is_spiritualist": ethic_leaf("devout", "fanatic-devout"),
    "has_psionic_ascension": lambda raw, entry_op: {"op": "has-ascension-perk", "value": "mind-over-matter"} if truthy(raw) else {"op": "not", "arg": {"op": "has-ascension-perk", "value": "mind-over-matter"}},
}
def bio_ships_leaf(raw: Any, entry_op: str) -> Predicate:  # M35: the ship set is a country flag raised at generation (bio-ships/index.ts)
    flag: Predicate = {"op": "has-flag", "value": "uses_bio_ships"}
    return flag if truthy(raw) else {"op": "not", "arg": flag}


TECH_SCALAR_LEAVES: dict[str, Callable[[Any, str], Predicate]] = {
    "country_uses_bio_ships": bio_ships_leaf,  # M35
    "has_grand_archive_dlc": lambda raw, entry_op: literal(truthy(raw)),  # M35 Grand Archive is part of the ported game
    "has_encountered_any_fauna": lambda raw, entry_op: literal(truthy(raw)),  # M35 deviation: the model has no first-contact record for fauna, so gravity wells is always researchable
    "is_beastmasters_empire": lambda raw, entry_op: literal(not truthy(raw)),  # M35 the Beastmasters origin is not modelled
    "can_research_technology": lambda raw, entry_op: TRUE,  # M35 tech_alien_cloning gate (tech_genome_mapping is in the tree)
    "has_any_dna": lambda raw, entry_op: literal(truthy(raw)),  # M35
    "days_passed": lambda raw, entry_op: TRUE,
    **PLANET_KILLER_LEAVES,  # M32
    "has_relic": relic_leaf,  # M29b
    "has_first_contact_dlc": lambda raw, entry_op: literal(truthy(raw)),
    **VARIANT_SCALAR_LEAVES,
}
TECH_BLOCK_LEAVES: dict[str, Callable[[Any], Predicate]] = {
    "any_relation": lambda block: TRUE,
    **VARIANT_BLOCK_LEAVES,
}


EXPANSION: dict[str, Callable[[Any], Any] | None] = {"normalize": None}


@contextmanager
def leaf_mode(scalars: dict[str, Callable[[Any, str], Predicate]], blocks: dict[str, Callable[[Any], Predicate]]) -> Iterator[None]:
    saved = (dict(SCALAR_LEAVES), dict(BLOCK_LEAVES))
    SCALAR_LEAVES.update(scalars)
    BLOCK_LEAVES.update(blocks)
    try:
        yield
    finally:
        SCALAR_LEAVES.clear()
        SCALAR_LEAVES.update(saved[0])
        BLOCK_LEAVES.clear()
        BLOCK_LEAVES.update(saved[1])


@contextmanager
def government_dlcs() -> Iterator[None]:
    added = GOVERNMENT_DLCS - TRUE_DLCS
    TRUE_DLCS.update(added)
    try:
        yield
    finally:
        TRUE_DLCS.difference_update(added)


@contextmanager
def variant_mode(normalize: Callable[[Any], Any] | None = None) -> Iterator[None]:
    previous = EXPANSION["normalize"]
    EXPANSION["normalize"] = normalize
    try:
        with leaf_mode(VARIANT_SCALAR_LEAVES, VARIANT_BLOCK_LEAVES):
            yield
    finally:
        EXPANSION["normalize"] = previous


def tech_mode() -> Any:
    return leaf_mode(TECH_SCALAR_LEAVES, TECH_BLOCK_LEAVES)


@contextmanager
def building_mode() -> Iterator[None]:
    BUILDING_MODE["chains"] = True
    try:
        with leaf_mode(BUILDING_SCALAR_LEAVES, BUILDING_BLOCK_LEAVES):
            yield
    finally:
        BUILDING_MODE["chains"] = False


JOB_SCALAR_LEAVES: dict[str, Callable[[Any, str], Predicate]] = {
    "has_active_building": lambda raw, entry_op: {"op": "has-building", "value": renames.generic(raw)},
    "has_branch_office": lambda raw, entry_op: literal(truthy(raw)),  # only ever paired with has_holding, which implies the office
    "has_country_flag": lambda raw, entry_op: FALSE,
    "is_cyborg_empire": lambda raw, entry_op: {"op": "has-trait", "value": "cybernetic"} if truthy(raw) else {"op": "not", "arg": {"op": "has-trait", "value": "cybernetic"}},  # M40 species form cyborg is exposed as the trait id `cybernetic` by EMPIRE_TYPES.context
    "has_active_tradition": lambda raw, entry_op: {"op": "has-tradition", "value": renames.generic(raw)},  # M40
}
def job_holding(block: Any) -> Predicate:
    fields = source.named(block)
    return {"op": "has-holding", "value": renames.generic(fields["holding"])} if fields.get("owner") == "branch_office_owner" else FALSE


JOB_BLOCK_LEAVES: dict[str, Callable[[Any], Predicate]] = {
    "colony?": lambda block: compile_block(block),
    "planet": lambda block: compile_block(block),
    "has_holding": job_holding,
    "habitability": lambda block: FALSE,
    "ruler": lambda block: FALSE,
    "owner.ruler?": lambda block: FALSE,
}


@contextmanager
def job_mode() -> Iterator[None]:
    with building_mode(), leaf_mode(JOB_SCALAR_LEAVES, JOB_BLOCK_LEAVES):
        yield


@lru_cache(maxsize=1)
def scripted_triggers() -> dict[str, Any]:
    return source.named(source.parse_many("common/scripted_triggers"))


def substitute(value: Any, parameters: dict[str, str]) -> Any:
    if isinstance(value, str):
        return re.sub(r"\$(\w+)\$", lambda match: parameters.get(match.group(1), match.group(0)), value)
    if isinstance(value, list):
        if all(isinstance(item, str) for item in value):
            return [substitute(item, parameters) for item in value]
        return [
            cw.Entry(substitute(key, parameters), substitute(child, parameters), cw.op_of(item))
            for item in value
            for key, child in [item]
        ]
    return value


def expand_scripted(name: str, raw: Any, depth: int) -> Predicate:
    body = scripted_triggers()[name]
    parameters = {key: value for key, value in source.pairs(raw) if isinstance(value, str)}
    if isinstance(body, list):
        body = substitute(body, parameters)
        if EXPANSION["normalize"] is not None:
            body = EXPANSION["normalize"](body)
    inner = compile_block(body if isinstance(body, list) else [], depth + 1) if body else TRUE
    return inner if truthy(raw) or source.pairs(raw) else negation(inner)


def compile_species_block(op: str, block: Any, depth: int) -> Predicate:
    return compile_block(block, depth, leaf=op)


def compile_leaf(leaf: str, key: str, raw: Any) -> Predicate | None:
    if key == "value" and leaf == "country-type":
        return literal(raw == "default")
    if key == "value":
        mapped = LEAF_MAPPERS.get(leaf, renames.generic)(raw)
        return {"op": leaf, "value": mapped} if mapped else FALSE
    return None


def compile_entry(item: Any, depth: int, leaf: str | None) -> Predicate | None:
    key, raw = item
    entry_op = cw.op_of(item)
    if key is None:
        if raw in IGNORED_KEYS:
            return None
        raise UnknownTrigger("bare-token")
    if key in IGNORED_KEYS:
        return None
    if leaf is not None and key == "value":
        return compile_leaf(leaf, key, raw)
    if key in ("AND", "NAND"):
        inner = compile_block(raw, depth, leaf)
        return inner if key == "AND" else negation(inner)
    if key in ("OR", "or"):
        return disjunction(children(raw, depth, leaf))
    if key in ("NOR", "NOT"):
        return negation(disjunction(children(raw, depth, leaf)))
    if key in ("hidden_trigger", "country_trigger") or key == "solar_system" or (key in SPECIES_SCOPES and isinstance(raw, list)):
        return compile_block(raw, depth, leaf)
    if key == "country_type" and isinstance(raw, list):
        return compile_block(raw, depth, "country-type")
    if key in SPECIES_BLOCKS and isinstance(raw, list):
        return compile_species_block(SPECIES_BLOCKS[key], raw, depth)
    if key in BLOCK_LEAVES and isinstance(raw, list):
        return BLOCK_LEAVES[key](raw)
    if key in SCALAR_LEAVES and isinstance(raw, str):
        return SCALAR_LEAVES[key](raw, entry_op)
    if key in scripted_triggers():
        if depth >= MAX_EXPANSION_DEPTH:
            raise UnknownTrigger(key)
        return expand_scripted(key, raw, depth)
    raise UnknownTrigger(key)


def chains(entries: Any) -> list[list[Any]]:
    groups: list[list[Any]] = []
    for item in entries:
        if BUILDING_MODE["chains"] and item[0] in ("else_if", "else") and groups and groups[-1][0][0] in ("if",):
            groups[-1].append(item)
        else:
            groups.append([item])
    return groups


def chain_predicate(chain: list[Any], depth: int) -> Predicate | None:
    if chain[0][0] != "if":
        return compile_entry(chain[0], depth, None)
    result = TRUE
    branches = []
    for key, raw in chain:
        if key == "else":
            result = compile_block(raw, depth + 1)
        else:
            limit = compile_block(source.named(raw).get("limit", []), depth + 1)
            branches.append((limit, compile_block([item for item in raw if item[0] != "limit"], depth + 1)))
    for limit, body in reversed(branches):
        result = disjunction([conjunction([limit, body]), conjunction([negation(limit), result])])
    return result


def children(raw: Any, depth: int, leaf: str | None) -> list[Predicate]:
    if not isinstance(raw, list):
        return []
    compiled = [chain_predicate(chain, depth) if chain[0][0] == "if" and BUILDING_MODE["chains"] else compile_entry(chain[0], depth, leaf) for chain in chains(raw)]
    return [part for part in compiled if part is not None]


def compile_block(entries: Any, depth: int = 0, leaf: str | None = None) -> Predicate:
    if not isinstance(entries, list):
        return TRUE
    return conjunction(children(entries, depth, leaf))


def compile_condition(entries: Any) -> tuple[Predicate | None, str | None]:
    try:
        return compile_block(entries), None
    except UnknownTrigger as unknown:
        return None, str(unknown)


def simplify(predicate: Predicate, alive: dict[str, set[str]]) -> Predicate:
    op = predicate["op"]
    if op in alive and predicate["value"] not in alive[op]:
        return FALSE
    if op == "and":
        return conjunction([simplify(arg, alive) for arg in predicate["args"]])
    if op == "or":
        return disjunction([simplify(arg, alive) for arg in predicate["args"]])
    if op == "not":
        return negation(simplify(predicate["arg"], alive))
    return predicate
