from __future__ import annotations

from functools import lru_cache
from typing import Any

import clausewitz as cw
import modifiers
import output
import renames
import report
import source
import tables_factions
import tables_federations
import tables_traditions
import triggers
import tables_worlds
from contextlib import contextmanager
from typing import Callable, Iterator

RESOLUTION_FILES = ("common/resolutions/00_resolutions.txt", "common/resolutions/01_resolutions_nemesis.txt")
CATEGORY_FILES = ("common/resolution_categories/00_resolution_categories.txt", "common/resolution_categories/01_resolution_categories_nemesis.txt")
PASSED_MODIFIER = "resolution_passed_diplomatic_weight"
FAILED_MODIFIER = "resolution_failed_diplomatic_weight"
MARKET_FORM = "galactic-market-form"
CATEGORY_PREFIX = "resolution_category_"
DEFINES = (
    "RESOLUTION_VOTE_PROPOSE_THRESHOLD",
    "RESOLUTION_VOTE_ABSTAIN_THRESHOLD",
    "RESOLUTION_VOTE_SUPPORT_THRESHOLD",
    "RESOLUTION_VOTE_VETO_THRESHOLD",
    "RESOLUTION_VOTE_EMERGENCY_THRESHOLD",
    "GALACTIC_EMPIRE_BASE_AUTHORITY",
    "GALACTIC_EMPIRE_MAX_AUTHORITY",
    "RESOLUTION_VOTE_FREEZE_THRESHOLD_DELTA",
    "RESOLUTION_USE_FAVORS_THRESHOLD_DELTA",
    "FAVOR_CAP",
    "FAVORS_PER_RESOLUTION_CAP",
    "BORROWED_DIPLO_WEIGHT_FAVOR_MULT",
    "MAX_SUPPORT_PERCENTAGE_FOR_FAVORS_SUPPORTING",
    "MIN_SUPPORT_PERCENTAGE_FOR_FAVORS_OPPOSING",
    "RESOLUTION_VOTE_TIMER",
    "RESOLUTION_VOTE_PREMATURE_TIMER",
    "SENATE_RECESS_TIMER",
    "CHANGE_VOTE_COOLDOWN",
    "EMERGENCY_MEASURES_COOLDOWN",
    "COMMUNITY_FREEZE_RESOLUTION_MONTHS",
    "DEFAULT_COUNCIL_EMERGENCY_MEASURES",
    "RESOLUTION_PROPOSER_OPINION_MIN_FACTOR",
    "RESOLUTION_PROPOSER_OPINION_BASE_FACTOR",
    "RESOLUTION_PROPOSER_OPINION_MAX_FACTOR",
    "COUNCIL_DIPLOMACY_WEIGHT_MODIFIER",
    "CATEGORY_VOTE_COOLDOWN",
    "VETO_COOLDOWN",
    "DEFAULT_VETO_COST_MULT",
    "JOIN_COMMUNITY_INFLUENCE_COST",
    "LEAVE_COMMUNITY_MIN_INFLUENCE_COST",
    "LEAVE_COMMUNITY_MAX_INFLUENCE_COST",
    "LEAVE_COMMUNITY_INFLUENCE_COST_FACTOR",
    "LEFT_COMMUNITY_MODIFIER_TIMER",
    "RELATIVE_POWER_SUPERIOR",
    "RELATIVE_POWER_OVERWHELMING",
    "RELATIVE_POWER_FLEET_MULT",
    "RELATIVE_POWER_ECONOMY_MULT",
    "RELATIVE_POWER_TECH_MULT",
    "ECON_POWER_COST_DIV",
    "TECH_POWER_COST_DIV",
    "TECH_BASE_POWER",
    "DIPLOMACY_WEIGHT_ECONOMY_FACTOR",
    "DIPLOMACY_WEIGHT_TECHNOLOGY_FACTOR",
    "DIPLOMACY_WEIGHT_NAVAL_FACTOR",
    "DIPLOMACY_WEIGHT_POP_BASE",
    "DIPLOMACY_WEIGHT_POP_HAPPINESS",
    "DIPLOMACY_WEIGHT_GESTALT_WEIGHT",
    "RESOLUTION_TARGET_OPINION_MIN_FACTOR",
    "RESOLUTION_TARGET_OPINION_BASE_FACTOR",
    "RESOLUTION_TARGET_OPINION_MAX_FACTOR",
)
ACTIONS_FILE = "common/galactic_community_actions/00_galactic_community_actions.txt"
FOCUS_FILE = "common/galactic_focuses/00_galactic_focus.txt"
EVENT_FILE = "events/galactic_community_events.txt"
TRIGGER_FILE = "common/scripted_triggers/00_scripted_triggers.txt"
FORMATION_CONSTANTS = {  # events/galactic_community_events.txt: galcom.1 (minimum 3 playable, 0.7 communications), galcom.20 (0.5), galcom.3 delay 360, galcom.20 delay 18000, galcom.15 first 20 and every 90, galcom.16 pending 1800, galcom.14 decade pulse
    "formationMinPlayable": 3,
    "formationCommsFirst": 0.7,
    "formationCommsRetry": 0.5,
    "formationVoteDays": 360,
    "formationRetryDays": 18000,
    "inviteFirstDays": 20,
    "inviteRepeatDays": 90,
    "invitePendingDays": 1800,
    "inviteDecadeDays": 3600,
}
EMPEROR_CONSTANTS = {  # events/nemesis_emperor_events.txt, common/espionage_operation_types/operations.txt, events/nemesis_operations_events_2.txt
    "coronationInfluence": 250,  # emperor.2.a add_resource influence (nemesis_emperor_events.txt:313)
    "federationExitDays": 5,  # emperor.3 country_event emperor.5 days = 5 (:399)
    "sparkMaxAuthority": 50,  # operation_spark_rebellion allow imperial_authority <= 50 (operations.txt:1136)
    "sparkInvalidAuthority": 80,  # operation.6100-6120 immediate imperial_authority >= 80 (nemesis_operations_events_2.txt:541)
    "sparkNetworkLoss": 50,  # operation.6120 add_spy_network_level_on_success_effect VALUE = -50
    "sparkAbortDays": 10,  # emperor.101 abort_spark_rebellion days = 10 (:1171-1173)
    "rebelCohesion": 150,  # emperor.103 add_cohesion 150
    "rebelExperience": 4200,  # emperor.103 add_federation_experience 4200 (:1233-1234, :1614-1615)
    "loyalistCohesion": 200,  # emperor.106 add_cohesion 200 (:1503)
    "disruptionAuthority": 50,  # emperor.106 add_imperial_authority 50 (:1517)
    "victoryAuthority": 100,  # emperor.150 options add_imperial_authority 100 (:1672, :1686)
    "formerRebelDays": 2160,  # emperor.150 former_rebel days (:1679, :1693)
    "formerLoyalistDays": 2160,  # emperor.201 former_loyalist days (:1812)
    "formerEmperorDays": 2880,  # emperor.202 former_emperor days (:1834)
    "defendAuthority": 20,  # emperor.371 option a add_imperial_authority 20 (:2148)
    "abandonAuthority": -20,  # emperor.371 option b add_imperial_authority -20 (:2198)
    "defendDelayDays": 10,  # emperor.370 emperor.371 days = 10
    "borrowFavorCost": 10,  # M51e BORROW_DIPLO_WEIGHT_FAVOR_COST = { 10 } of BORROW_DIPLO_WEIGHT_FAVOR_RESOURCE = { "influence" } (defines/00_defines.txt:2213-2214)
    "weakenAuthority": -20,  # M51e operation.6015 immediate add_imperial_authority (nemesis_operations_events_2.txt:364)
    "weakenNetworkLoss": 15,  # operation.6015 option add_spy_network_level_on_success_effect VALUE = -15 (:387)
    "seditionAuthority": -10,  # operation.6320 immediate add_imperial_authority (:1603)
    "stalledDays": 1800,  # operation.6316 add_modifier undermining_efforts_stalled days (:1551)
    "stalledDelayDays": 5,  # operation.6315 country_event operation.6316 days = 5 (:1506)
    "randomEventNone": 39,  # standard_espionage_operation_on_roll_failed random_list 39 = {} against 1 (common/scripted_effects/espionage_event_effects.txt:2390-2392)
    "randomEventCooldownDays": 90,  # operation_random_event_fired timed flag (:2397-2400)
    "seditionCriticalWeight": 1,  # operation_random_events_target_seditionists random_list 1 (critical failure) against 20 (generic) (:2843-2848)
    "seditionGenericWeight": 20,
}
DOCUMENTED_CONSTANTS = {
    "formationMetEmpires": 3,
    "weightPopUnit": 100,
}
DIPLO_WEIGHT_KEYS = {
    "diplo_weight_economy_mult": ("diplomatic-weight:economy", 1),
    "diplo_weight_technology_mult": ("diplomatic-weight:technology", 1),
    "diplo_weight_naval_mult": ("diplomatic-weight:fleet", 1),
}
MARKET_FORM_POTENTIAL = {"op": "gestalt", "value": False}
UNMODELED_STATES = ("any_rival_country", "any_federation_ally")
DENOUNCED_MODIFIER = "resolution_denounced"
IDEOLOGY_DENOUNCED = "resolution_adopted_ideology_denounced"
IMMUNITY_FLAG = "constitutional_immunity"
CHARTER_MODIFIER = "imperial_charter"
CRUSADE_GOAL = "wg_imperial_crusade"
DAYS_PER_YEAR = 360
TARGET_RULES = {
    "constitutional-immunity": "immunity",
    "constitutional-immunity-repeal": "immunity-repeal",
    "council-denouncement": "denounce",
    "mutualdefense-castigation-denouncement": "castigate",
    "galacticreforms-permanent-seat": "seat",
    "galacticreforms-revoke-permanent-seat": "unseat",
    "galacticreforms-nominate-custodian": "nominate-custodian",
    "galacticreforms-unseat-custodian": "unseat-custodian",
    "declare-crisis": "declare-crisis",
    "declare-crisis-empire": "declare-crisis",
    "repeal-crisis": "repeal-crisis",
    "repeal-crisis-empire": "repeal-crisis",
    "emperor-permanent-seat": "seat",  # 01_resolutions_nemesis.txt:5418
    "emperor-revoke-permanent-seat": "unseat",
    "emperor-imperial-charter": "charter",  # :4421
    "emperor-revoke-imperial-charter": "revoke-charter",  # :4514
    "galactic-empire-imperial-crusade": "crusade",  # :3218
}
DECLARED_CRISIS_FLAG = "declared_crisis"
CUSTODIAN_MODIFIER = "gal_custodian"
ISD_MODIFIER = "imperial_security_directorate"  # M51d: 13_static_modifiers_nemesis.txt:371
CONCESSION_MODIFIER = "imp_concession_ports_{tier}"  # M51d: 13_static_modifiers_nemesis.txt:106-135
CONCESSION_TIERS = 10
EXTENDED_FLAG = "extended_custodianship"
PLAYER_CRISIS_PERKS = ("ap_become_the_crisis", "ap_cosmogenesis", "ap_behemoths", "ap_galactic_hyperthermia")
OFFICE_EVENTS = {"custodian.14": "end-custodian", "custodian.16": "end-custodian", "emperor.1": "form-empire"}
PEER_SCOPES = {"any_country": "any-country", "any_playable_country": "any-playable", "any_neighbor_country": "any-neighbor", "any_relation": "any-contact"}
EVENT_TARGETS = {"event_target:FirstSleeper": "first-sleeper", "event_target:SecondSleeper": "second-sleeper", "event_target:crusade_target": "crusade-target", "event_target:former_crisis": "former-crisis", "event_target:fallen_empire_hive_control": "hive-control"}
SPECIES_FIELDS = {"has_living_standard": "living", "has_citizenship_type": "citizenship", "has_slavery_type": "citizenship"}
SLAVE = "slave"
PEER_OPS = {"has-agreement", "and", "or", "not", "const", "country-type", "has-flag", "galaxy-percentage", "relation", "relative-power", "on-council", "is-emperor", "community-member", "is-custodian"}
CONTACT_OPS = PEER_OPS | {"has-technology", "machine-empire", "has-behaviour", "is-subject"}
MODELLED_COUNTRY_FLAGS = {"crisis_sphere_revealed", "cracked_first_star", "declared_crisis"}
UNHELD_RESOURCE = "menace"  # no empire holds menace (the Behemoths and Become the Crisis menace economy is not modelled), so every comparison is made against 0
COMPARE: dict[str, Callable[[float, float], bool]] = {"=": lambda a, b: a == b, "<": lambda a, b: a < b, ">": lambda a, b: a > b, "<=": lambda a, b: a <= b, ">=": lambda a, b: a >= b}
POWER_LEVELS = ("pathetic", "inferior", "equivalent", "superior", "overwhelming")
SCOPE = {"nested": False}


def scoped(block: Any) -> Any:
    saved = SCOPE["nested"]
    SCOPE["nested"] = True
    try:
        return triggers.compile_block(block)
    finally:
        SCOPE["nested"] = saved


def relation_who(raw: Any) -> str:
    who = str(raw)
    if (who == "from" and not SCOPE["nested"]) or (who in ("prev", "root") and SCOPE["nested"]):
        return "from" if who == "from" else "prev"
    raise triggers.UnknownTrigger(who)


def ops_of(predicate: Any) -> set[str]:
    found = {predicate["op"]}
    for key in ("args",):
        for arg in predicate.get(key, []):
            found |= ops_of(arg)
    if "arg" in predicate:
        found |= ops_of(predicate["arg"])
    return found


def same_value_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    if str(raw) in EVENT_TARGETS:
        leaf = {"op": "is-target", "value": EVENT_TARGETS[str(raw)]}
        return leaf if entry_op == "=" else triggers.negation(leaf)
    leaf = {"op": "relation", "who": relation_who(raw), "check": "same", "value": True}
    return leaf if entry_op == "=" else triggers.negation(leaf)


def rival_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "relation", "who": relation_who(raw), "check": "rival", "value": True}


def war_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "relation", "who": relation_who(raw), "check": "war", "value": True}


def country_flag_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    name = str(raw).strip(chr(34))
    return {"op": "has-flag", "value": name} if name in MODELLED_COUNTRY_FLAGS else triggers.FALSE


def relative_power_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    compared = next(item for item in block if item[0] == "value")
    if str(fields.get("who")) != "prev" or not SCOPE["nested"] or compared[1] not in POWER_LEVELS:
        raise triggers.UnknownTrigger("relative_power")
    return {"op": "relative-power", "category": str(fields["category"]), "level": POWER_LEVELS.index(compared[1]), "cmp": cw.op_of(compared)}


def contact_block(block: Any) -> Any:
    return [item for item in block if not (item[0] == "has_communications" and item[1] in ("prev", "root"))]


def peer_leaf(scope: str) -> Callable[[Any], dict[str, Any]]:
    def leaf(block: Any) -> dict[str, Any]:
        arg = scoped(contact_block(block) if scope == "any-contact" else block)
        if not ops_of(arg) <= (CONTACT_OPS if scope == "any-contact" else PEER_OPS):
            raise triggers.UnknownTrigger(f"{scope}:{sorted(ops_of(arg) - PEER_OPS)}")
        return {"op": "any-peer", "scope": scope, "arg": arg}

    return leaf


def overlord_scope_leaf(block: Any) -> dict[str, Any]:
    try:
        return triggers.overlord_leaf(block)
    except triggers.UnknownTrigger:
        return {"op": "overlord", "arg": scoped(block)}


def has_overlord_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    if str(raw) not in EVENT_TARGETS:
        raise triggers.UnknownTrigger("has_overlord")
    return {"op": "overlord", "arg": {"op": "is-target", "value": EVENT_TARGETS[str(raw)]}}


def agreement_leaf(block: Any) -> dict[str, Any]:
    preset = source.named(block).get("agreement_preset")
    if preset is None or len(block) != 1:
        raise triggers.UnknownTrigger("any_agreement")
    return {"op": "has-agreement", "value": renames.generic(str(preset))}


def owned_planet_leaf(block: Any) -> dict[str, Any]:
    entries = [item for item in block if isinstance(item, tuple)]
    if len(entries) == 1 and entries[0][0] == "planet_crime":
        return {"op": "max-crime", "cmp": cw.op_of(entries[0]), "value": source.scalar(entries[0][1])}
    names = [key for key, raw in entries]
    if names == ["has_branch_office", "branch_office_owner"] and source.named(entries[1][1]) == {"is_criminal_syndicate": "yes"}:
        return {"op": "syndicate-office", "value": True}
    raise triggers.UnknownTrigger("any_owned_planet")


def resource_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    compared = next(item for item in block if item[0] == "amount")
    if str(fields["type"]) == UNHELD_RESOURCE:
        return triggers.literal(COMPARE[cw.op_of(compared)](0, source.scalar(compared[1])))
    return {"op": "has-resource", "resource": str(fields["type"]), "cmp": cw.op_of(compared), "value": source.scalar(compared[1])}


def species_leaf(block: Any) -> dict[str, Any]:
    entries = [item for item in block if isinstance(item, tuple)]
    rest = [item for item in entries if item[0] != "is_sapient"]
    if ("is_sapient", "yes") not in entries or len(rest) != 1:
        raise triggers.UnknownTrigger("any_owned_species")
    key, raw = rest[0]
    parts = [item for item in raw if isinstance(item, tuple)] if key == "OR" else [rest[0]]
    fields = {SPECIES_FIELDS.get(name) for name, inner in parts}
    if len(fields) != 1 or None in fields:
        raise triggers.UnknownTrigger("any_owned_species")
    values = set()
    for name, inner in parts:
        kind = str(source.named(inner)["type"])
        values.add(SLAVE if name != "has_living_standard" else renames.generic(kind.removeprefix("living_standard_")))
    return {"op": "owned-species", "field": fields.pop(), "values": sorted(values)}


def exists_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    if str(raw) == "overlord":
        return {"op": "is-subject", "value": True}
    return triggers.TRUE


def intel_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    compared = next(item for item in block if item[0] == "level")
    if str(fields.get("who")) != "from" or SCOPE["nested"]:
        raise triggers.UnknownTrigger("has_intel_level")
    return {"op": "intel-level", "category": str(fields["category"]), "cmp": cw.op_of(compared), "value": source.scalar(compared[1])}


COMMUNITY_SCALARS: dict[str, Callable[[Any, str], dict[str, Any]]] = {
    "is_country_type": lambda raw, entry_op: {"op": "country-type", "value": str(raw)},
    "is_same_value": same_value_leaf,
    "is_rival": rival_leaf,
    "is_at_war_with": war_leaf,
    "has_country_flag": country_flag_leaf,
    "has_menace_perk": lambda raw, entry_op: triggers.FALSE,
    "has_trait": triggers.trait_leaf,
    "has_overlord": has_overlord_leaf,
    "has_deficit": lambda raw, entry_op: {"op": "has-deficit", "value": str(raw)},
    "used_naval_capacity_percent": lambda raw, entry_op: {"op": "naval-used", "cmp": entry_op, "value": source.scalar(raw)},
    "exists": exists_leaf,
    "imperial_authority": lambda raw, entry_op: {"op": "imperial-authority", "cmp": entry_op, "value": source.scalar(raw)},
    "crusade_war_running": lambda raw, entry_op: {"op": "crusade-running", "value": True},
    "has_syndicate_branch_office": lambda raw, entry_op: {"op": "syndicate-office", "value": True},
}
COMMUNITY_BLOCKS: dict[str, Callable[[Any], dict[str, Any]]] = {
    "from": lambda block: {"op": "from", "arg": scoped(block)},
    "relative_power": relative_power_leaf,
    "has_intel_level": intel_leaf,
    "overlord": overlord_scope_leaf,
    "any_agreement": agreement_leaf,
    "any_owned_planet": owned_planet_leaf,
    "has_resource": resource_leaf,
    "any_owned_species": species_leaf,
    "any_enslaved_species": species_leaf,
    **{key: peer_leaf(scope) for key, scope in PEER_SCOPES.items()},
}


@contextmanager
def community_mode() -> Iterator[None]:
    with triggers.leaf_mode(COMMUNITY_SCALARS, COMMUNITY_BLOCKS):
        yield


STAGE_FILES = ("events/crisis_events_1.txt", "events/crisis_events_2.txt", "events/crisis_events_3.txt")
STAGE_TYPES = {"swarm": "swarm", "ai_empire": "machine", "extradimensional": "dimensional", "extradimensional_2": "dimensional", "extradimensional_3": "dimensional"}
STAGE_STARTS = {"swarm": ("crisis.19", 2), "machine": ("crisis.2025", 1), "dimensional": ("crisis.1000", 1)}  # crisis.19 main invasion (the vanguard crisis.17 is not modelled: the crisis spawns as the main force); crisis.1000 and crisis.2025 open the crisis at stage 1
STAGE_EFFECT_PREFIX = "set_crisis_stage_"
STAGE_TRIGGER_PREFIX = "has_crisis_stage_"


def stage_compare(trigger: Any) -> tuple[str, float] | None:
    for item in trigger:
        if not isinstance(item, tuple):
            continue
        key, raw = item
        if key == "galaxy_percentage":
            return cw.op_of(item), source.scalar(raw)
        if key == "any_country" and isinstance(raw, list):
            inner = stage_compare(raw)
            if inner is not None:
                return inner
        if key == "NOT" and isinstance(raw, list):
            inner = stage_compare(raw)
            if inner is not None:
                return {">": "<=", ">=": "<", "<": ">=", "<=": ">"}[inner[0]], inner[1]
    return None


def stage_type(trigger: Any) -> str | None:
    for item in trigger:
        if isinstance(item, tuple) and item[0] == "is_country_type" and item[1] in STAGE_TYPES:
            return STAGE_TYPES[item[1]]
        if isinstance(item, tuple) and isinstance(item[1], list):
            inner = stage_type(item[1])
            if inner is not None:
                return inner
    return None


def crisis_stages() -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for path in STAGE_FILES:
        for key, block in source.parse(path):
            if key != "country_event" or not isinstance(block, list):
                continue
            fields = source.named(block)
            immediate = fields.get("immediate")
            trigger = fields.get("trigger")
            if not isinstance(immediate, list) or not isinstance(trigger, list):
                continue
            targets = [int(name.removeprefix(STAGE_EFFECT_PREFIX)) for name, raw in source.pairs(immediate) if name.startswith(STAGE_EFFECT_PREFIX)]
            held = [int(name.removeprefix(STAGE_TRIGGER_PREFIX)) for name, raw in source.pairs(trigger) if name.startswith(STAGE_TRIGGER_PREFIX) and name[-1].isdigit()]
            compared = stage_compare(trigger)
            kind = stage_type(trigger)
            if len(targets) != 1 or len(held) != 1 or compared is None or kind is None:
                continue
            rows.append({"type": kind, "from": held[0], "to": targets[0], "cmp": compared[0], "value": compared[1], "months": source.scalar(source.named(fields["mean_time_to_happen"])["months"]), "event": str(fields.get("id"))})
    rows += [{"type": kind, "from": 0, "to": stage, "cmp": ">=", "value": 0, "months": 0, "event": event} for kind, (event, stage) in STAGE_STARTS.items()]
    return sorted(rows, key=lambda row: (row["type"], row["from"], row["to"]))


@lru_cache(maxsize=1)
def categories() -> dict[str, str]:
    found: dict[str, str] = {}
    for path in CATEGORY_FILES:
        for key, block in source.parse(path):
            if not (isinstance(key, str) and key.startswith(CATEGORY_PREFIX) and isinstance(block, list)):
                continue
            for member in source.named(block).get("resolution_types", []):
                found[member] = key[len(CATEGORY_PREFIX):].replace("_", "-")
    return found


def walk(block: Any, name: str) -> list[Any]:
    found: list[Any] = []
    for key, raw in source.pairs(block):
        if key == name:
            found.append(raw)
        if isinstance(raw, list):
            found += walk(raw, name)
    return found


def cancels_of(block: Any) -> list[str]:
    return [renames.resolution_id(str(raw).strip(chr(34))) for raw in walk(block, "cancel_resolution")]


def modifier_names(block: Any) -> list[tuple[str, float]]:
    return [(key, source.scalar(raw)) for key, raw in source.pairs(block) if isinstance(raw, str)]


def mapped_modifiers(block: Any, row_id: str) -> list[dict[str, Any]]:
    static = tables_worlds.static_modifiers()
    total: dict[str, float] = {}
    for name, times in modifier_names(block):
        body = static.get(name)
        if body is None:
            continue
        for entry in modifiers.map_modifiers(body, "resolutions", row_id, DIPLO_WEIGHT_KEYS):
            total[entry["key"]] = round(total.get(entry["key"], 0) + entry["value"] * times, 6)
    return [{"key": key, "value": value} for key, value in total.items() if value != 0]


def tidy_is_immunity(raw: Any) -> bool:
    return isinstance(raw, list) and source.named(raw).get("has_country_flag") == IMMUNITY_FLAG


def is_syndicate_office(raw: Any) -> bool:
    entries = [item for item in raw if isinstance(item, tuple)] if isinstance(raw, list) else []
    return [key for key, _ in entries] == ["has_branch_office", "branch_office_owner"] and source.named(entries[1][1]) == {"is_criminal_syndicate": "yes"}


def tidy(block: Any) -> Any:
    if not isinstance(block, list) or not all(isinstance(item, tuple) for item in block):
        return block
    result: list[Any] = []
    for item in block:
        key, raw = item
        if key == "desc":
            continue
        if key in UNMODELED_STATES:
            result.append(cw.Entry("always", "no", "="))
        elif key == "has_modifier" and raw == DENOUNCED_MODIFIER:
            result.append(cw.Entry("is_denounced", "yes", "="))
        elif key == "galactic_custodian" and isinstance(raw, list) and source.named(raw).get("has_defender_of_the_galaxy_ap") == "no":
            result.append(cw.Entry("NOT", [cw.Entry("OR", [cw.Entry("has_ascension_perk", "ap_defender_of_the_galaxy", "="), cw.Entry("has_ascension_perk", "ap_defender_of_the_galaxy_nomads", "=")], "=")], "="))
        elif key == "any_country" and tidy_is_immunity(raw):
            result.append(cw.Entry("always", "no", "="))
        elif key == "is_player_crisis":
            present = cw.Entry("OR", [cw.Entry("has_ascension_perk", perk, "=") for perk in PLAYER_CRISIS_PERKS], "=")
            result.append(present if raw == "yes" else cw.Entry("NOT", [present], "="))
        elif key == "is_voidworms_crisis_active":
            active = cw.Entry("AND", [cw.Entry("has_global_flag", "voidworms_plague_crisis_started", "="), cw.Entry("NOT", [cw.Entry("has_global_flag", "voidworms_plague_crisis_ended", "=")], "=")], "=")
            result.append(active if raw == "yes" else cw.Entry("NOT", [active], "="))
        elif key == "has_country_flag" and raw == EXTENDED_FLAG:
            result.append(cw.Entry("is_custodianship_extended", "yes", "="))
        elif key == "has_country_flag" and raw not in MODELLED_COUNTRY_FLAGS:
            result.append(cw.Entry("always", "no", "="))
        elif key == "has_modifier" and raw == IDEOLOGY_DENOUNCED:
            result.append(cw.Entry("always", "no", "="))
        elif (key == "any_war" and CRUSADE_GOAL in str(raw)) or (key == "from" and source.named(raw) == {"is_at_war_with": "galactic_emperor"}):
            result.append(cw.Entry("crusade_war_running", "yes", "="))
        elif key == "any_owned_planet" and is_syndicate_office(raw):
            result.append(cw.Entry("has_syndicate_branch_office", "yes", "="))
        else:
            result.append(cw.Entry(key, tidy(raw), cw.op_of(item)))
    return result


def condition(block: Any, row_id: str, field: str) -> dict[str, Any] | None:
    with community_mode():
        return tables_factions.compile_part(tidy(tables_federations.unwrap(block)), "resolutions", row_id, field)


KHAN_SATRAPIES = "event_target:great_khan_empire.value:num_satrapies"  # common/resolutions/00_resolutions.txt:12331


def weight(block: Any, row_id: str) -> dict[str, Any]:
    scaled = [item for item in block if item[0] == "modifier" and isinstance(item[1], list) and source.named(item[1]).get("factor") == KHAN_SATRAPIES] if isinstance(block, list) else []
    kept = [item for item in block if item not in scaled] if scaled else block
    with community_mode():
        compiled = tables_traditions.weight_of(tables_factions.rewrite(tidy(tables_federations.unwrap(kept))), row_id, "resolutions")
    compiled["modifiers"] += [{"factorVar": "khan-satrapies", "when": {"op": "khan-relic-satrapy", "value": True}} for _ in scaled]
    return compiled


def flag_days(raw: Any) -> int:
    fields = source.named(raw)
    if "years" in fields:
        return int(source.scalar(fields["years"]) * DAYS_PER_YEAR)
    return int(source.scalar(fields.get("days", 0)))


def effects_of(block: Any) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    for raw in walk(block, "set_global_flag"):
        found.append({"kind": "set-flag", "flag": str(raw), "days": 0})
    for raw in walk(block, "set_timed_global_flag"):
        found.append({"kind": "set-flag", "flag": str(source.named(raw)["flag"]), "days": flag_days(raw)})
    for raw in walk(block, "remove_global_flag"):
        found.append({"kind": "clear-flag", "flag": str(raw), "days": 0})
    found += [{"kind": "council-size", "value": int(source.scalar(raw))} for raw in walk(block, "set_council_size")]
    found += [{"kind": "council-veto", "value": raw == "yes"} for raw in walk(block, "set_council_veto")]
    found += [{"kind": "focus-reset", "value": True} for _ in walk(block, "repeal_all_galactic_focus_resolutions")]
    found += [{"kind": "permanent-seat", "value": True} for _ in walk(block, "add_permanent_councillor")]
    found += [{"kind": "permanent-seat", "value": False} for _ in walk(block, "remove_permanent_councillor")]
    for raw in walk(block, "add_modifier"):
        fields = source.named(raw)
        if fields.get("modifier") == DENOUNCED_MODIFIER:
            found.append({"kind": "denounce", "days": flag_days(raw)})
        if fields.get("modifier") == CHARTER_MODIFIER:
            found.append({"kind": "charter", "value": True})
    found += [{"kind": "charter", "value": False} for raw in walk(block, "remove_modifier") if raw == CHARTER_MODIFIER]
    found += [{"kind": "pax", "value": True} for _ in walk(block, "remove_war_participant")]
    found += [{"kind": "isd", "value": True} for raw in walk(block, "add_modifier") if isinstance(raw, list) and str(source.named(raw).get("modifier")).strip('"') == ISD_MODIFIER]
    found += [{"kind": "crusade", "value": True} for raw in walk(block, "declare_war") if source.named(raw).get("attacker_war_goal") == CRUSADE_GOAL]
    found += [{"kind": "set-custodian", "value": True} for _ in walk(block, "set_galactic_custodian")]
    found += [{"kind": "extend-term", "value": int(source.scalar(raw))} for raw in walk(block, "add_custodian_term_days")]
    found += [{"kind": "perpetual-term", "value": True} for raw in walk(block, "set_custodian_term_days")]
    for raw in walk(block, "country_event"):
        event = str(source.named(raw).get("id"))
        if event in OFFICE_EVENTS:
            found.append({"kind": OFFICE_EVENTS[event], "value": True})
    found += [{"kind": "declare-crisis", "value": True} for _ in walk(block, "declare_crisis_war_effect")]
    found += [{"kind": "repeal-crisis", "value": True} for raw in walk(block, "remove_country_flag") if raw == DECLARED_CRISIS_FLAG]
    found += [{"kind": "immunity", "value": True} for raw in walk(block, "set_country_flag") if raw == IMMUNITY_FLAG]
    found += [{"kind": "immunity", "value": False} for raw in walk(block, "remove_country_flag") if raw == IMMUNITY_FLAG]
    return found


def triggered_of(block: Any, row_id: str) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    for key, raw in source.pairs(block):
        if key != "triggered_modifier" or not isinstance(raw, list):
            continue
        fields = source.named(raw)
        if "potential" not in fields or "modifier" not in fields:
            continue
        when = condition(fields["potential"], row_id, "triggered")
        mapped = mapped_modifiers(fields["modifier"], row_id)
        direct = [entry for entry in modifiers.map_modifiers(fields["modifier"], "resolutions", row_id, DIPLO_WEIGHT_KEYS) if entry["value"] != 0]
        if when is not None:
            found.append({"when": when, "modifiers": mapped + direct})
    return found


def resolution_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = renames.resolution_id(key)
    targeted = fields.get("target") == "yes"
    if targeted and row_id not in TARGET_RULES:
        report.exclude_row("resolutions", row_id, "needs a target empire")
        return None
    cancels = cancels_of(fields.get("effect", []))
    repeal = fields.get("fire_and_forget") == "yes"
    mapped = [] if repeal else mapped_modifiers(fields.get("modifier", []), row_id)
    effects = effects_of(fields.get("effect", []))
    triggered = triggered_of(block, row_id)
    potential = MARKET_FORM_POTENTIAL if row_id == MARKET_FORM else condition(fields.get("potential", []), row_id, "potential")
    allow = condition(fields.get("allow", []), row_id, "allow")
    active = condition(fields.get("active", []), row_id, "active")
    breach = condition(fields.get("breach", []), row_id, "breach") or triggers.FALSE
    if potential is None or allow is None or active is None:
        return None
    cost = source.named(source.named(fields["resources"])["cost"])
    return {
        "id": row_id,
        "category": categories()[key],
        "cost": source.scalar(cost["influence"]),
        "repeal": repeal,
        "harmful": fields.get("harmful") == "yes",
        "cancels": cancels,
        "modifiers": mapped,
        "effects": effects,
        "triggered": triggered,
        "sanction": int(source.scalar(fields.get("level", 1))) if fields.get("sanction") == "yes" else 0,
        "targetRule": TARGET_RULES.get(row_id, "none"),
        "hasBreach": "breach" in fields,
        "potential": potential,
        "allow": allow,
        "active": active,
        "breach": breach if "breach" in fields else triggers.FALSE,
        "weight": weight(fields.get("ai_weight", []), row_id),
    }


def weight_days(block: Any) -> int:
    for raw in walk(block, "add_modifier"):
        fields = source.named(raw)
        if fields.get("modifier") == PASSED_MODIFIER:
            return int(source.scalar(fields["days"]))
    raise ValueError("no resolution passes with the diplomatic weight modifier")


def weight_value(name: str) -> float:
    return source.scalar(source.named(tables_worlds.static_modifiers()[name])["diplo_weight_mult"])


def event_options(event_id: str) -> list[dict[str, Any]]:
    for key, block in source.parse(EVENT_FILE):
        if key in ("country_event", "event") and isinstance(block, list) and source.named(block).get("id") == event_id:
            return [source.named(raw) for name, raw in block if name == "option" and isinstance(raw, list)]
    raise ValueError(event_id)


def vote_weights(event_id: str, row_id: str) -> dict[str, Any]:
    aye, nay = event_options(event_id)[:2]
    return {"aye": tables_traditions.weight_of(aye["ai_chance"], row_id, "resolutions"), "nay": tables_traditions.weight_of(nay["ai_chance"], row_id, "resolutions")}


def homicidal_civics() -> list[str]:
    for key, block in source.parse(TRIGGER_FILE):
        if key == "is_homicidal":
            return sorted(renames.generic(str(raw)) for name, raw in source.pairs(source.named(block)["OR"]) if name == "has_valid_civic")
    raise ValueError("is_homicidal")


def focus_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = key.replace("galactic_focus_", "").replace("_", "-")
    potential = condition(fields.get("potential", []), row_id, "potential")
    trigger = condition(fields.get("trigger", []), row_id, "trigger")
    if potential is None or trigger is None:
        return None
    effect = fields.get("effect", [])
    rewards = [{"resource": name, "amount": source.scalar(value)} for raw in walk(effect, "add_resource") for name, value in source.pairs(raw)]
    return {"id": row_id, "potential": potential, "trigger": trigger, "rewards": rewards, "effects": effects_of(effect)}


def focus_rows() -> list[dict[str, Any]]:
    rows = [row for key, block in source.parse(FOCUS_FILE) if isinstance(key, str) and key.startswith("galactic_focus_") and isinstance(block, list) and (row := focus_row(key, block)) is not None]
    return output.sorted_rows(rows)


def extract_community() -> dict[str, Any]:
    rows = []
    days = 0
    for path in RESOLUTION_FILES:
        for key, block in source.parse(path):
            if not (isinstance(key, str) and key.startswith("resolution_") and isinstance(block, list)):
                continue
            days = days or weight_days(source.named(block).get("effect", []))
            row = resolution_row(key, block)
            if row is not None:
                rows.append(row)
    constants = {output.camel(name): source.define(name) for name in DEFINES}
    constants.update(DOCUMENTED_CONSTANTS)
    constants.update(FORMATION_CONSTANTS)
    constants.update(EMPEROR_CONSTANTS)
    constants["custodianTermDays"] = source.define("CUSTODIAN_TERM_LIMIT_DAYS")
    actions = source.named(source.parse(ACTIONS_FILE))
    for key, name in (("freeze_resolution", "freezeResolutionCost"), ("end_senate_session", "endSenateSessionCost")):
        constants[name] = source.number(source.named(source.named(source.named(actions[key])["resources"])["cost"])["influence"])
    constants.update(
        {
            "flagDays": source.variable("resolution_flag_timer"),
            "weightModifierDays": days,
            "passedWeight": weight_value(PASSED_MODIFIER),
            "failedWeight": weight_value(FAILED_MODIFIER),
            "formerRebelWeight": weight_value("former_rebel"),
            "formerLoyalistWeight": weight_value("former_loyalist"),
            "formerEmperorWeight": weight_value("former_emperor"),
        }
    )
    custodian = modifiers.map_modifiers(tables_worlds.static_modifiers()[CUSTODIAN_MODIFIER], "resolutions", CUSTODIAN_MODIFIER, DIPLO_WEIGHT_KEYS)
    statics = tables_worlds.static_modifiers()
    emperor_modifiers = {
        "charter": modifiers.map_modifiers(statics[CHARTER_MODIFIER], "resolutions", CHARTER_MODIFIER),
        "isd": modifiers.map_modifiers(statics[ISD_MODIFIER], "resolutions", ISD_MODIFIER),
        "concessions": [modifiers.map_modifiers(statics[CONCESSION_MODIFIER.format(tier=tier)], "resolutions", CONCESSION_MODIFIER.format(tier=tier)) for tier in range(1, CONCESSION_TIERS + 1)],
    }
    return {"resolutions": output.sorted_rows(rows), "constants": [constants], "custodian": custodian, "emperorModifiers": emperor_modifiers, "focuses": focus_rows(), "crisisStages": crisis_stages(), "formation": {"homicidalCivics": homicidal_civics(), "vote": vote_weights("galcom.2", "galcom-vote"), "invite": vote_weights("galcom.16", "galcom-invite")}}
