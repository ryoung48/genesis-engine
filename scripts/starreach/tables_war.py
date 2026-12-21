from __future__ import annotations

from typing import Any

import modifiers
import output
import renames
import source
import tables_traditions
import triggers
import weights

CASUS_FILE = "common/casus_belli/00_casus_belli.txt"
EVENT_CASUS_FILE = "common/casus_belli/02_event_casus_belli.txt"
ACTOR_CASUS_FILE = "common/casus_belli/01_fallen_empire_casus_belli.txt"
GOAL_FILE = "common/war_goals/00_war_goals.txt"
EVENT_GOAL_FILE = "common/war_goals/02_event_war_goals.txt"
ACTOR_GOAL_FILE = "common/war_goals/01_fallen_empire_war_goals.txt"
NEMESIS_CASUS_FILE = "common/casus_belli/05_nemesis_casus_belli.txt"
IMPERIUM_GOAL_FILE = "common/war_goals/04_imperium_war_goals.txt"
NEMESIS_GOAL_FILE = "common/war_goals/03_nemesis_war_goals.txt"
NOMAD_CASUS_FILE = "common/casus_belli/07_nomads_casus_belli.txt"  # M38f
NOMAD_GOAL_FILE = "common/war_goals/07_nomad_war_goals.txt"  # M38f
CASUS_IDS = {
    "cb_claim": "claim",
    "cb_subjugation": "subjugation",
    "cb_humiliation": "humiliation",
    "cb_ideology": "ideology",
    "cb_subject": "independence",
    "cb_containment": "containment",
    "cb_event": "event",
    "cb_purification": "purification",
    "cb_hunger": "hunger",
    "cb_sublimation": "sublimation",
    "cb_fe_punishment": "fe-punishment",
    "cb_ae_total_war": "ae-total-war",
    "cb_pirate_raid": "pirate-raid",
    "cb_existential_expulsion": "existential-expulsion",
    "cb_colossus": "colossus",  # M32
    "cb_stop_colossus": "stop-colossus",  # M32
    "cb_galactic_empire": "galactic-empire",  # M51d: common/casus_belli/05_nemesis_casus_belli.txt:56
    "cb_trial_of_advancement": "trial-of-advancement",  # M51e: common/casus_belli/05_nemesis_casus_belli.txt:23
    "cb_imposed_inclusion": "imposed-inclusion",  # M51e: common/casus_belli/05_nemesis_casus_belli.txt:81
    "cb_nomad_raid": "nomad-raid",  # M38f: common/casus_belli/07_nomads_casus_belli.txt:1
    "cb_expel_nomads": "expel-nomads",  # M38f: 07_nomads_casus_belli.txt:71
    "cb_nomad_raid_contract": "nomad-raid-contract",  # M38f: 07_nomads_casus_belli.txt:124
}
POTENTIAL_CASUS = {"cb_existential_expulsion", "cb_trial_of_advancement"}
VALID_CASUS = {"cb_trial_of_advancement"}  # M51e: is_valid reads the target through from = { ... }
GOAL_TARGETS = {"wg_imperial_rebuke", "wg_humiliation_imperium", "wg_nomad_raid"}  # M51e: potential blocks that read from = { ... }
GOAL_POTENTIALS = {"wg_bring_into_the_fold", "wg_bring_into_the_fold_corporate", "wg_imperial_rebuke", "wg_seize_council_seat", "wg_nomad_raid"}  # M51e: attacker potential compiled into the row
TOTAL_WAR_LEAF = "has_total_war_cb"  # M51e: scripted trigger over has_menace_perk; the casus-belli module reads the attacker's total war goal
EMPEROR_TOOLTIP = "cannot_use_against_emperor"  # M51d: common/war_goals/00_war_goals.txt:14
CUSTODIAN_TOOLTIP = "cannot_use_against_custodian"  # M51e: common/war_goals/03_nemesis_war_goals.txt:36
DECLARED_TOOLTIP = "cannot_use_against_btc"  # M51e: common/war_goals/03_nemesis_war_goals.txt:41
SUBJUGATE_TOOLTIP = "cannot_subjugate_empire_member"  # M51e: common/war_goals/03_nemesis_war_goals.txt:25
CLAIMS_ENFORCED = {"wg_bring_into_the_fold", "wg_bring_into_the_fold_corporate"}  # M51e: the other goals with this tooltip run without the claim check today (the AI subjugates without claims)
CLAIMS_TOOLTIP = "has_claimed_all_systems"  # M51e: common/war_goals/03_nemesis_war_goals.txt:14
PAX_TOOLTIP = "pax_galactica_active"  # M51d: common/war_goals/00_war_goals.txt:20, 04_imperium_war_goals.txt:262
GOAL_KINDS = {
    "wg_conquest": "conquest",
    "wg_subjugation": "subjugation",
    "wg_humiliation": "humiliation",
    "wg_force_ideology": "ideology",
    "wg_independence": "independence",
    "wg_end_threat": "end-threat",
    "wg_assert_overlordship": "overlordship",
    "wg_cleansing": "cleansing",
    "wg_absorption": "absorption",
    "wg_assimilation": "assimilation",
    "wg_fe_humiliation": "fe-humiliation",
    "wg_fe_cleanse_border_worlds": "fe-cleanse-border-worlds",
    "wg_ae_domination": "ae-domination",
    "wg_ae_total_war": "ae-total-war",
    "wg_end_threat_ae": "end-threat-ae",
    "wg_end_threat_vs_ae_subjugation": "end-threat-vs-ae-subjugation",
    "wg_plunder_raid": "plunder-raid",
    "wg_end_threat_swarm": "end-threat-swarm",
    "wg_end_threat_assimilators": "end-threat-assimilators",
    "wg_wipe_them_out": "wipe-them-out",
    "wg_end_threat_crisis": "end-threat-crisis",
    "wg_imperial_crusade": "imperial-crusade",  # M51c: common/war_goals/04_imperium_war_goals.txt:1
    "wg_declared_crisis": "declared-crisis",  # M43c: common/war_goals/02_event_war_goals.txt:413
    "wg_galactic_civil_war_loyalists": "civil-war-loyalists",  # M51d: common/war_goals/02_event_war_goals.txt:285
    "wg_galactic_civil_war_rebels": "civil-war-rebels",  # M51d: common/war_goals/02_event_war_goals.txt:341
    "wg_restore_the_community": "restore-the-community",  # M51d: common/war_goals/04_imperium_war_goals.txt:91
    "wg_colossus": "colossus",  # M32
    "wg_end_threat_colossus": "end-threat-colossus",  # M32
    "wg_war_in_heaven": "war-in-heaven",  # M52
    "wg_seize_council_seat": "seize-council-seat",  # M51e: common/war_goals/04_imperium_war_goals.txt:63
    "wg_imperial_rebuke": "imperial-rebuke",  # M51e: 04_imperium_war_goals.txt:248
    "wg_humiliation_imperium": "humiliation-imperium",  # M51e: 04_imperium_war_goals.txt:296
    "wg_bring_into_the_fold": "bring-into-the-fold",  # M51e: common/war_goals/03_nemesis_war_goals.txt:2
    "wg_bring_into_the_fold_corporate": "bring-into-the-fold-corporate",  # M51e: 03_nemesis_war_goals.txt:221
    "wg_nomad_raid": "nomad-raid",  # M38f: common/war_goals/07_nomad_war_goals.txt:1
    "wg_expel_nomads": "expel-nomads",  # M38f: 07_nomad_war_goals.txt:224
    "wg_raid_contract": "raid-contract",  # M38f: 07_nomad_war_goals.txt:473
}
HUMILIATED_FILE = "common/static_modifiers/01_static_modifiers.txt"
HOPELESS_FILE = "common/static_modifiers/00_static_modifiers.txt"  # full_occupation_war_exhaustion :1501
DEFINES = (
    "WAR_EXHAUSTION_ARMY_KILLED_MULT",
    "TRUCE_YEARS",
    "SURRENDER_ACCEPTANCE_LOWEST",
    "WAR_EXHAUSTION_NAVAL_CAP_ADD",  # 00_defines.txt:881
    "WAR_EXHAUSTION_SHIP_KILLED_MULT",  # :882
    "WAR_EXHAUSTION_PASSIVE_WAR_SIZE_DIV",  # :886
    "WAR_EXHAUSTION_PASSIVE_GAIN_CUTOFF",  # :887
    "WAR_EXHAUSTION_FROM_UNITS_CUTOFF",  # :888
    "WAR_EXHAUSTION_HIGH_THRESHOLD",  # :889
    "WAR_EXHAUSTION_FULL_OCCUPATION_ATTRITION",  # :890
    "ENFORCE_STATUS_QUO_MONTHS",  # :894
    "OCCUPATION_BASE_VALUE",  # :1171
    "OCCUPATION_PLANET_VALUE",  # :1172
    "OCCUPATION_POP_VALUE",  # :1173
    "OCCUPATION_STARBASE_VALUE",  # :1174
    "PEACE_WAR_EXHAUSTION_FACTOR",  # :2654
    "PEACE_OCCUPATION_FACTOR",
    "PEACE_STATUS_QUO_FACTOR",
    "PEACE_HIGH_WE_STATUS_QUO_FACTOR",
    "PEACE_STALE_WAR_STATUS_QUO_FACTOR",
    "STALE_WAR_TIMER",
    "PEACE_DEMAND_SURRENDER_FACTOR",
    "PEACE_DEFENDING_CLAIM_SYSTEM_FACTOR",
    "PEACE_DEFENDING_CLAIM_STARBASE_FACTOR",
    "PEACE_DEFENDING_CLAIM_PLANET_FACTOR",
    "PEACE_RELATIVE_NAVY_STRENGTH_FACTOR",  # :2664
    "ENEMY_FLEET_POWER_MULT",  # :2668
    "ENEMY_ARMY_POWER_MULT",  # :2669
)
DOCUMENTED_CONSTANTS = {
    "passiveYearlyFit": 5.35,  # FITTED, not source: yearly passive exhaustion = fit / (NAVAL_CAP_ADD + SIZE_DIV x (own + opposing side naval use)); 4.6.2 observer saves, 278 quiet war-years, rms relative error 22.8%
    "humiliatedDays": 3600,
    "humiliationInfluence": 100,
    "declaredWarOpinionDays": 360,
}
TOTAL_WAR_CASUS = {"cb_purification", "cb_hunger", "cb_sublimation"}
KEPT_CIVICS = {"fanatic-purifiers", "machine-terminator", "hive-devouring-swarm", "machine-assimilator"}
DEFAULT_THREAT_MULTIPLIER = 1.0
DEFAULT_WAR_EXHAUSTION = 1.0
DEFAULT_SURRENDER_ACCEPTANCE = 0


def required_civics(block: Any) -> list[str]:
    found: list[str] = []
    for key, value in source.pairs(block):
        if key == "has_valid_civic" and isinstance(value, str):
            found.append(renames.generic(value))
        elif isinstance(value, list):
            found += required_civics(value)
    return sorted(set(found) & KEPT_CIVICS)


def casus_potential(key: str, fields: dict[str, Any]) -> dict[str, Any]:
    if key not in POTENTIAL_CASUS:
        return triggers.TRUE
    compiled = weights.compile_row_condition(fields.get("potential", []), "war", CASUS_IDS[key], "potential")
    return triggers.TRUE if compiled is None else compiled


def split_scopes(block: Any) -> tuple[list[Any], list[Any]]:
    own = [item for item in block if item[0] not in ("from", "FROM", TOTAL_WAR_LEAF)]
    target = [entry for item in block if item[0] in ("from", "FROM") for entry in item[1]]
    return own, target


def compiled_or_true(block: Any, row_id: str, field: str) -> dict[str, Any]:
    if not block:
        return triggers.TRUE
    compiled = weights.compile_row_condition(block, "war", row_id, field)
    if compiled is None:
        raise ValueError(f"{row_id} {field} does not compile")
    return compiled


def casus_valid(key: str, fields: dict[str, Any]) -> dict[str, Any]:
    if key not in VALID_CASUS:
        return triggers.TRUE
    return compiled_or_true(split_scopes(fields.get("is_valid", []))[1], CASUS_IDS[key], "is_valid")


def casus_row(key: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    proxy = source.named(fields.get("proxy_war_resources", []))
    cost = source.named(proxy.get("cost", []))
    return {
        "id": CASUS_IDS[key],
        "proxyCost": source.scalar(cost.get("influence"), 0),
        "civics": required_civics(fields.get("potential", [])) if key in TOTAL_WAR_CASUS else [],
        "potential": casus_potential(key, fields),
        "valid": casus_valid(key, fields),
    }


def forbidden_offers(block: Any) -> list[str]:
    return sorted(renames.generic(key) for key, _ in source.pairs(block))


def tooltip_gated(possible: Any, tooltip: str) -> bool:
    for key, value in source.pairs(possible):
        if key == "custom_tooltip" and isinstance(value, list) and source.named(value).get("fail_text") == tooltip:
            return True
    return False


def threat_added(block: Any) -> float:
    total = 0.0
    for key, value in source.pairs(block):
        if key == "add_threat" and isinstance(value, list):
            total += source.scalar(source.named(value).get("amount"), 0)
        elif isinstance(value, list):
            total += threat_added(value)
    return total


def goal_scopes(key: str, fields: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    own, target = split_scopes(fields.get("potential", []))
    row_id = GOAL_KINDS[key]
    attacker = compiled_or_true(own, row_id, "potential") if key in GOAL_POTENTIALS else triggers.TRUE
    return attacker, compiled_or_true(target, row_id, "target") if key in GOAL_TARGETS else triggers.TRUE


def goal_row(key: str, block: Any, casus_ids: dict[str, str]) -> dict[str, Any]:
    fields = source.named(block)
    row_id = GOAL_KINDS[key]
    attacker, target = goal_scopes(key, fields)
    defender = fields.get("set_defender_wargoal")
    return {
        "id": row_id,
        "casusBelli": casus_ids[fields["casus_belli"]],
        "defenderGoal": GOAL_KINDS.get(defender, "") if isinstance(defender, str) else "",
        "totalWar": fields.get("total_war") == "yes",
        "defenderDefault": fields.get("defender_default") == "yes",
        "releaseOccupiedOnStatusQuo": fields.get("release_occupied_systems_on_status_quo") == "yes",
        "surrenderAcceptance": source.scalar(fields.get("surrender_acceptance"), DEFAULT_SURRENDER_ACCEPTANCE),
        "warExhaustion": source.scalar(fields.get("war_exhaustion"), DEFAULT_WAR_EXHAUSTION),
        "threatMultiplier": source.scalar(fields.get("threat_multiplier"), DEFAULT_THREAT_MULTIPLIER),
        "threatOnAccept": threat_added(fields.get("on_accept", [])),
        "threatOnStatusQuo": threat_added(fields.get("on_status_quo", [])),
        "forbiddenPeaceOffers": forbidden_offers(fields.get("forbidden_peace_offers", [])),
        "paxGalactica": tooltip_gated(fields.get("possible", []), PAX_TOOLTIP),
        "againstEmperor": tooltip_gated(fields.get("possible", []), EMPEROR_TOOLTIP),
        "againstCustodian": tooltip_gated(fields.get("possible", []), CUSTODIAN_TOOLTIP),
        "againstDeclared": tooltip_gated(fields.get("possible", []), DECLARED_TOOLTIP),
        "protectsMembers": tooltip_gated(fields.get("possible", []), SUBJUGATE_TOOLTIP),
        "claimsAll": key in CLAIMS_ENFORCED and tooltip_gated(fields.get("possible", []), CLAIMS_TOOLTIP),
        "potential": attacker,
        "target": target,
        "totalWarBlocked": TOTAL_WAR_LEAF in dict(source.pairs(fields.get("potential", []))),
        "weight": tables_traditions.weight_of(fields.get("ai_weight"), row_id, "war-goals"),
    }


def blocks_of(relative: str) -> dict[str, Any]:
    return {key: block for key, block in source.parse(relative) if isinstance(key, str) and isinstance(block, list)}


def extract_war() -> dict[str, Any]:
    casus_blocks = {**blocks_of(CASUS_FILE), **blocks_of(EVENT_CASUS_FILE), **blocks_of(ACTOR_CASUS_FILE), **blocks_of(NEMESIS_CASUS_FILE), **blocks_of(NOMAD_CASUS_FILE)}
    goal_blocks = {**blocks_of(GOAL_FILE), **blocks_of(EVENT_GOAL_FILE), **blocks_of(ACTOR_GOAL_FILE), **blocks_of(NEMESIS_GOAL_FILE), **blocks_of(IMPERIUM_GOAL_FILE), **blocks_of(NOMAD_GOAL_FILE)}
    casus = [casus_row(key, casus_blocks[key]) for key in CASUS_IDS]
    casus_ids = {key: row["id"] for key, row in zip(CASUS_IDS, casus)}
    casus_ids["cb_event"] = "event"
    goals = [goal_row(key, goal_blocks[key], casus_ids) for key in GOAL_KINDS]
    constants = {output.camel(name): source.define(name) for name in DEFINES}
    constants["truceDays"] = constants.pop("truceYears") * 360
    constants.update(DOCUMENTED_CONSTANTS)
    humiliated = {key: block for key, block in source.parse(HUMILIATED_FILE) if isinstance(key, str) and isinstance(block, list)}["humiliated"]
    hopeless = {key: block for key, block in source.parse(HOPELESS_FILE) if isinstance(key, str) and isinstance(block, list)}["full_occupation_war_exhaustion"]
    return {
        "casusBelli": output.sorted_rows(casus),
        "warGoals": output.sorted_rows(goals),
        "constants": [constants],
        "humiliatedModifiers": modifiers.map_modifiers(humiliated, "war", "humiliated"),
        "hopelessModifiers": modifiers.map_modifiers(hopeless, "war", "full-occupation"),
    }
