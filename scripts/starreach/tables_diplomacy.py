from __future__ import annotations

from typing import Any

import output
import renames
import report
import source
import tables_factions
import tables_ship_preferences
import tables_traditions
import triggers

STATIC_MODIFIER_FILE = "common/static_modifiers/00_static_modifiers.txt"
OPINION_FILE = "common/opinion_modifiers/00_opinion_modifiers.txt"
FEDERATION_OPINION_FILE = "common/opinion_modifiers/00_opinion_modifiers_federation.txt"
NEMESIS_OPINION_FILE = "common/opinion_modifiers/00_opinion_modifiers_nemesis.txt"
NOMADS_OPINION_FILE = "common/opinion_modifiers/00_opinion_modifiers_nomads_dlc.txt"  # M38
PERSONALITY_FILE = "common/personalities/00_personalities.txt"
DESTRUCTION_EVENTS_FILE = "events/planet_destruction_events.txt"
FALLEN_PERSONALITY_FILE = "common/personalities/01_fallen_empire_personalities.txt"
ATTITUDE_FILE = "common/attitudes/attitudes.txt"
FALLEN_PERSONALITY_ETHICS = {"materialist": "rational", "spiritualist": "devout", "xenophile": "open", "xenophobe": "insular", "machine": "machine"}
OPINION_ROWS = {
    "war": "opinion_in_war",
    "defensive-pact": "opinion_defensive_pact",
    "federation": "opinion_federation",
    "guarantee": "opinion_guarantees_independence",
    "closed-borders": "opinion_closed_borders",
    "overlord": "opinion_is_subject",
    "fellow-subject": "opinion_subject",
    "rivalry": "opinion_rivalry",
    "declared-rival": "opinion_declared_rival",
    "mutual-rival": "opinion_mutual_rival",
    "claims-on-us": "opinion_claims_on_us",
    "their-claims": "opinion_their_claims",
    "friction": "opinion_friction",
    "trust": "opinion_trust",
    "threat": "opinion_threat",
    "mutual-threat": "opinion_mutual_threat",
    "new-contact": "opinion_new_contact",
    "first-contact-warm": "opinion_first_contact_delightful_aliens",
    "first-contact-hostile": "opinion_hostile_first_contact",
    "insult": "opinion_insult",
    "completed-contract-small": "opinion_completed_contract_small",  # M38
    "failed-contract-small": "opinion_failed_contract_small",  # M38
    "completed-contract-regular": "opinion_completed_contract_regular",  # M38c
    "completed-contract-large": "opinion_completed_contract_large",
    "failed-contract-regular": "opinion_failed_contract_regular",
    "failed-contract-large": "opinion_failed_contract_large",
    "arkship-exodus-jump": "opinion_arkship_exodus_jump",  # M38f
    "unexpected-cargo-positive": "opinion_unexpected_cargo_positive",  # M38d nomads.6000 pool
    "unexpected-cargo-negative": "opinion_unexpected_cargo_negative",
    "returned-contract-find": "opinion_returned_contract_chance_find",
    "abused-contract": "opinion_abused_contract",
    "abused-contract-2": "opinion_abused_contract_2",  # M38e nomads.6015
    "diplomacy-contract-small": "opinion_diplomacy_contract_small",
    "diplomacy-contract": "opinion_diplomacy_contract",
    "diplomacy-contract-large": "opinion_diplomacy_contract_large",
    "declared-war": "opinion_declared_war",
    "genocidal-threat": "triggered_negative_opinion_of_exterminators",
    "broke-nap": "opinion_broke_non_aggression_pact",
    "broke-defensive-pact": "opinion_broke_defensive_pact",
    "broke-research": "opinion_broke_research_agreement",
    "broke-commercial": "opinion_broke_commercial_pact",
    "broke-migration": "opinion_broke_migration_pact",
    "broke-guarantee": "opinion_broke_guarantee",
    "broke-federation": "opinion_broke_federation",
    "fellow-galcom-member": "opinion_fellow_galcom_member",
    "supported-resolution": "opinion_galactic_community_supported_resolution",
    "opposed-resolution": "opinion_galactic_community_opposed_resolution",
    "vetoed-resolution": "opinion_galactic_community_veto_resolution",
    "emergency-measure": "opinion_galactic_community_emergency_measure_resolution",
    "left-community": "triggered_opinion_galactic_community_left",
    "emperor-support-us": "opinion_emperor_support_us",  # M51d emperor.371
    "emperor-abandoned-us": "opinion_emperor_abandoned_us",
    "emperor-supported-member": "opinion_emperor_supported_member",
    "emperor-abandoned-member": "opinion_emperor_abandoned_member",
    "caught-spying": "opinion_caught_spying",
    "smear-campaign": "opinion_smear_campaign_espionage",
    "diplomatic-incident": "opinion_exposed_espionage",
    "primitive-violation": "opinion_primitive_violation",  # M23
    "cracked-a-world": "opinion_cracked_a_world",  # M32 planet killer opinions
    "cracked-an-uninhabited-world": "opinion_cracked_an_uninhabited_world",
    "cracked-my-world": "opinion_cracked_my_world",
    "cracked-my-uninhabited-world": "opinion_cracked_my_uninhabited_world",
    "toxified-a-world": "opinion_toxified_a_world",
    "toxified-an-uninhabited-world": "opinion_toxified_an_uninhabited_world",
    "toxified-my-world": "opinion_toxified_my_world",
    "toxified-my-uninhabited-world": "opinion_toxified_my_uninhabited_world",
    "swept-a-world": "opinion_swept_a_world",
    "swept-my-world": "opinion_swept_my_world",
    "devolved-a-world": "opinion_devolved_a_world",
    "devolved-my-world": "opinion_devolved_my_world",
    "assimilated-a-world": "opinion_assimilated_a_world",
    "assimilated-my-world": "opinion_assimilated_my_world",
    "drenched-a-world": "opinion_drenched_a_world",
    "drenched-my-world": "opinion_drenched_my_world",
    "shielded-a-world": "opinion_shielded_a_world",
    "shielded-my-world": "opinion_shielded_my_world",
    "burned-a-world": "opinion_burned_a_world",
    "burned-my-world": "opinion_burned_my_world",
}
ETHIC_ROWS = (
    "triggered_opinion_of_materialist",
    "triggered_opinion_of_materialist_pos",
    "triggered_opinion_of_spiritualist",
    "triggered_opinion_of_spiritualist_pos",
    "triggered_opinion_of_egalitarian",
    "triggered_opinion_of_egalitarian_pos",
    "triggered_opinion_of_pacifist_pos",
    "triggered_opinion_of_authoritarian",
    "triggered_opinion_of_militarist",
    "triggered_opinion_of_militarist_pos",
    "triggered_opinion_xenophobes",
    "triggered_opinion_xenophiles",
    "triggered_opinion_xenophobia",
    "triggered_opinion_xenophilia",
)
IGNORED_CONDITIONS = {"exists", "can_apply_absolute_ethic_opinion"}
XENO_FAMILIES = {
    "is_xenophobe": ["insular", "fanatic-insular"],
    "is_xenophile": ["open", "fanatic-open"],
    "is_fanatic_xenophile": ["fanatic-open"],
}
ACTION_PREFIXES = {
    "federation": "FEDERATION_ACCEPTANCE_",
    "defensive-pact": "DEFENSIVE_PACT_ACCEPTANCE_",
    "embassy": "EMBASSY_ACCEPTANCE_",
    "nap": "NON_AGGRESSION_PACT_ACCEPTANCE_",
    "research": "RESEARCH_AGREEMENT_ACCEPTANCE_",
    "commercial": "COMMERCIAL_PACT_ACCEPTANCE_",
    "migration": "MIGRATION_PACT_ACCEPTANCE_",
}
ACTION_FIELDS = {
    "OPINION_FACTOR": "opinionFactor",
    "ATTITUDE_ALLIANCE": "attitudeAlliance",
    "ATTITUDE_COEXIST": "attitudeCoexist",
    "OTHER_ATTITUDE": "attitudeOther",
    "NUM_PACTS": "perPact",
    "SHARED_RIVAL": "perSharedRival",
    "SHARED_ALLY": "perSharedAlly",
    "SHARED_THREAT": "perSharedThreat",
    "THREAT_MULT": "threatMult",
    "RELATIVE_STRENGTH_FACTOR": "strengthFactor",
    "RELATIVE_STRENGTH_MAX": "strengthMax",
    "DISTANCE_MULT": "distanceMult",
}
DEFINES = (
    "RESEARCH_AGREEMENT_SPEED_MULT",
    "BASE_TRUST_CHANGE",
    "MAX_TRUST",
    "MAX_TRUST_DEFENSIVE_PACT",
    "MAX_TRUST_NAP",
    "MAX_TRUST_MIN",
    "MONTHLY_TRUST_GUARANTEE",
    "MONTHLY_TRUST_RESEARCH_TREATY",
    "MONTHLY_TRUST_MIGRATION_TREATY",
    "MONTHLY_TRUST_NON_AGGRESSION_PACT",
    "MONTHLY_TRUST_COMMERCIAL_PACT",
    "MONTHLY_TRUST_DEFENSIVE_PACT",
    "MONTHLY_TRUST_SUBJECT",
    "MONTHLY_TRUST_FEDERATION",
    "MONTHLY_TRUST_AT_WAR",
    "MONTHLY_TRUST_RIVAL",
    "MONTHLY_TRUST_EMBASSY",
    "COMMERCIAL_PACTS_INCOME_PERCENTAGE",
    "ENVOY_IMPROVE_RELATION_BASE",
    "ENVOY_IMPROVE_RELATION_MAX",
    "ENVOY_HARM_RELATION_BASE",
    "ENVOY_HARM_RELATION_MIN",
    "ENVOY_RELATION_EFFECT_DECAY",
    "EMBASSY_IMPROVE_RELATION_MULTIPLIER",
    "BASE_ENVOYS_REGULAR_EMPIRE",
    "MIN_RIVAL_YEARS",
    "MAX_FRICTION",
    "FRICTION_FROM_BORDERING_SYSTEM",
    "AI_PRIORITY_MAX_CHANCE",
    "AI_PRIORITY_CHANGE_COOLDOWN",
    "AI_PRIORITY_BASE_RIVAL_CHANCE",
    "AI_PRIORITY_BASE_FRIEND_CHANCE",
    "AI_PRIORITY_BASE_OPINION_MULT",
    "AI_PRIORITY_BASE_POLITICAL_FACTORS_MULT",
    "AI_PRIORITY_POLITICAL_FACTORS_MULT",
    "AI_PRIORITY_CRISIS_POLITICAL_FACTORS",
    "AI_PRIORITY_KEEP_RIVAL_CHANCE",
    "AI_PRIORITY_KEEP_RIVAL_MAX_OPINION",
    "AI_PRIORITY_RECONCILE_RIVAL_MALUS",
    "AI_PRIORITY_KEEP_FRIEND_CHANCE",
    "AI_PRIORITY_KEEP_FRIEND_MIN_OPINION",
    "AI_PRIORITY_HOSTILITY_FRIEND_MALUS",
    "AI_PRIORITY_FRIEND_TO_RIVAL_CHANCE",
    "AI_PRIORITY_NEUTRAL_BASE_CHANCE_MULT",
    "AI_PRIORITY_NEUTRAL_OPINION_MULT",
    "AI_PRIORITY_NEUTRAL_RIVALED_BONUS",
    "AI_PRIORITY_NEUTRAL_MIN_POWER",
    "AI_PRIORITY_NEUTRAL_MIN_OTHER_POWER",
    "AI_PRIORITY_BRAVERY_MULT_MIN",
    "AI_PRIORITY_BRAVERY_MULT_MAX",
    "AI_PRIORITY_BLOCKED_EXPANSION_RIVAL_MULT",
    "AI_PRIORITY_PEACEFUL_MIN_OPINION",
    "AI_PRIORITY_COEXIST_RIVAL_MULT",
    "AI_PRIORITY_POSITIVE_OPINION_MIN",
    "AI_PRIORITY_POSITIVE_OPINION_RIVAL_MULT",
    "MAX_GUARANTEES",
    "OPINION_MAX",
    "OPINION_MIN",
    "OPINION_POOR",
    "OPINION_TERRIBLE",
    "OPINION_GOOD",
    "OPINION_EXCELLENT",
    "CLAIM_COST_RIVAL_DISCOUNT",
    "MIN_WILLINGNESS_TO_OFFER_TRADE",
    "ACCEPTANCE_DEAL_BREAKER",
    "DIPLO_BREAK_THRESHOLD",
    "THREAT_PLANET_MULT",
    "THREAT_STARBASE_MULT",
    "THREAT_SYSTEM_MULT",
    "SHARED_THREAT_MULT",
    "THREAT_SHARED_THREAT_REDUCTION",
    "SHARED_THREAT_MAX",
    "THREAT_DECAY",
    "THREAT_DISTANCE_FACTOR",
    "THREAT_NAP_FACTOR",
    "THREAT_POSITIVE_OPINION_FACTOR",
    "THREAT_NEGATIVE_OPINION_FACTOR",
    "THREAT_OPINION_MAX",
    "THREAT_OPINION_MIN",
)
DOCUMENTED_CONSTANTS = {
    "attitudeHostileOpinion": -150,
    "attitudeUnfriendlyOpinion": -80,
    "attitudeCordialOpinion": 80,
    "attitudeFriendlyOpinion": 288,
    "attitudeFriendlyNeighborOpinion": 126,
    "attitudeReceptiveOpinion": 5,
    "attitudeProtectiveEconomyRatio": 3.6,
    "attitudeWaryRange": 410,
    "insultTrustLoss": 5,
}
FALLEN_ATTITUDES = (
    {"personality": "dormant-machine", "open": "enigmatic", "closed": "enigmatic", "minOpinion": -1000},
    {"personality": "dormant-xenophile", "open": "patronizing", "closed": "dismissive", "minOpinion": 50},
)
FALLBACK_PERSONALITY = {
    "id": "balanced",
    "aggressiveness": 1.0,
    "tradeWillingness": 1.0,
    "bravery": 1.0,
    "combatBravery": 1.0,
    "militarySpending": 1.0,
    "colonySpending": 1.0,
    "federationAcceptance": 0,
    "napAcceptance": 0,
    "commercialPactAcceptance": 0,
    "researchAgreementAcceptance": 0,
    "defensivePactAcceptance": 0,
    "migrationPactAcceptance": 0,
    "loyaltyAcceptance": 1.0,
    "threatModifier": 1.0,
    "frictionModifier": 1.0,
    "threatOthersModifier": 1.0,
    "weaponPreference": "",
    "armorRatio": 0,
    "shieldsRatio": 0,
    "behaviours": [],
}
PERSONALITY_FIELDS = (
    "aggressiveness",
    "trade_willingness",
    "bravery",
    "combat_bravery",
    "military_spending",
    "colony_spending",
    "federation_acceptance",
    "nap_acceptance",
    "commercial_pact_acceptance",
    "research_agreement_acceptance",
    "defensive_pact_acceptance",
    "migration_pact_acceptance",
    "loyalty_acceptance",
    "threat_modifier",
    "threat_others_modifier",
    "friction_modifier",
)


def base_of(block: Any) -> float:
    if isinstance(block, str):
        return source.scalar(block)
    return source.scalar(source.named(block).get("base"), 0)


def opinion_row(row_id: str, key: str, blocks: dict[str, Any]) -> dict[str, Any]:
    fields = source.named(blocks[key])
    return {
        "id": row_id,
        "opinion": base_of(source.named(fields["opinion"])["base"]) if isinstance(fields.get("opinion"), list) else 0,
        "decay": base_of(fields["decay"]) if "decay" in fields else 0,
        "accumulative": fields.get("accumulative") == "yes",
        "min": source.scalar(fields.get("min"), -1000000),
        "max": source.scalar(fields.get("max"), 1000000),
    }


def holder_conditions(block: Any) -> dict[str, Any] | None:
    holder: list[str] = []
    holder_not: list[str] = []
    target: list[str] = []
    relation = "any"
    for key, raw in block:
        if key == "add" or key in IGNORED_CONDITIONS:
            continue
        if key == "has_ethic":
            mapped = renames.ethic_id(raw)
            if mapped is None:
                return None
            holder.append(mapped)
        elif key in XENO_FAMILIES and isinstance(raw, str):
            (holder if raw == "yes" else holder_not).extend(XENO_FAMILIES[key])
        elif key == "FROM" and isinstance(raw, list):
            for inner_key, inner_raw in raw:
                if inner_key == "has_ethic":
                    mapped = renames.ethic_id(inner_raw)
                    if mapped is None:
                        return None
                    target.append(mapped)
                elif inner_key in XENO_FAMILIES and inner_raw == "yes":
                    target.extend(XENO_FAMILIES[inner_key])
        elif key == "is_same_species_class":
            relation = "same-class"
        elif key == "NOT" and isinstance(raw, list):
            inner = dict(raw)
            if "is_same_species_class" in inner:
                relation = "different-class"
        elif key == "is_subspecies":
            return None
    return {"holder": holder, "holderNot": holder_not, "target": target, "relation": relation}


def ethic_rows(blocks: dict[str, Any]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for key in ETHIC_ROWS:
        fields = source.named(blocks[key])
        for item in fields["opinion"]:
            if item[0] != "modifier":
                continue
            conditions = holder_conditions(item[1])
            value = source.scalar(source.named(item[1]).get("add"))
            if conditions is None or value is None or not (conditions["holder"] or conditions["target"]):
                continue
            rows.append({"id": f"{renames.generic(key)}:{len(rows)}", "value": value, **conditions})
    return rows


def authority_leaf(authority: str) -> triggers.Predicate:
    return {"op": "has-authority", "value": authority}


def election_leaf(raw: str, entry_op: str) -> triggers.Predicate:
    democratic = authority_leaf("elected")
    oligarchic = triggers.disjunction([authority_leaf("council"), authority_leaf("corporate")])
    if raw == "democratic":
        return democratic
    if raw == "oligarchic":
        return oligarchic
    return triggers.negation(triggers.disjunction([democratic, oligarchic]))


PERSONALITY_LEAVES = {
    "has_trait": lambda raw, entry_op: {"op": "has-trait", "value": renames.generic(raw)},
    "has_election_type": election_leaf,
}


def with_personality_leaves(build: Any) -> Any:
    added = {key: leaf for key, leaf in PERSONALITY_LEAVES.items() if key not in triggers.SCALAR_LEAVES}
    triggers.SCALAR_LEAVES.update(added)
    try:
        return build()
    finally:
        for key in added:
            del triggers.SCALAR_LEAVES[key]


def personality_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = renames.generic(key)
    potential = tables_factions.compile_part(fields.get("allow", []), "personalities", row_id, "allow")
    if potential is None:
        return None
    behaviours = [name for name, value in source.pairs(fields.get("behaviour", [])) if value == "yes"]
    numbers = {output.camel(name): source.scalar(fields.get(name), FALLBACK_PERSONALITY[output.camel(name)]) for name in PERSONALITY_FIELDS}
    return {
        "id": row_id,
        **numbers,
        **tables_ship_preferences.personality_fields(fields),
        "behaviours": sorted(behaviours),
        "potential": potential,
        "weight": tables_traditions.weight_of(fields.get("weight_modifier"), row_id, "personalities"),
    }


def fallen_personality_row(key: str, block: Any) -> dict[str, Any] | None:
    awakened = key.startswith("awakened_fallen_empire_")
    ethic = FALLEN_PERSONALITY_ETHICS.get(key.removeprefix("awakened_").removeprefix("fallen_empire_"))
    if ethic is None or not (awakened or key.startswith("fallen_empire_")):
        return None
    fields = source.named(block)
    behaviours = [name for name, value in source.pairs(fields.get("behaviour", [])) if value == "yes"]
    numbers = {output.camel(name): source.scalar(fields.get(name), FALLBACK_PERSONALITY[output.camel(name)]) for name in PERSONALITY_FIELDS}
    return {
        "id": f"{'awakened' if awakened else 'dormant'}-{ethic}",
        **numbers,
        **tables_ship_preferences.personality_fields(fields),
        "behaviours": sorted(behaviours),
    }


def threat_amounts(block: Any) -> list[float]:
    found: list[float] = []
    for key, value in source.pairs(block):
        if key == "add_threat" and isinstance(value, list):
            found.append(source.scalar(source.named(value).get("amount"), 0))
        elif isinstance(value, list):
            found += threat_amounts(value)
    return found


def destruction_threat() -> dict[str, float]:
    amounts = threat_amounts(source.parse(DESTRUCTION_EVENTS_FILE))
    return {"destructionThreatColony": max(amounts), "destructionThreatBarren": min(amounts)}


def attitude_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(ATTITUDE_FILE):
        if isinstance(key, str) and isinstance(block, list):
            behaviours = [name for name, value in source.pairs(source.named(block).get("behaviour", [])) if value == "yes"]
            rows.append({"id": key, "behaviours": sorted(behaviours)})
    return rows


def action_rows() -> list[dict[str, Any]]:
    rows = []
    for action, prefix in ACTION_PREFIXES.items():
        defined = source.define_matching((prefix,))
        row: dict[str, Any] = {"id": action}
        for suffix, name in ACTION_FIELDS.items():
            row[name] = defined.get(prefix + suffix, 0)
        rows.append(row)
    guarantee = next(row for row in rows if row["id"] == "embassy")
    rows.append({**guarantee, "id": "guarantee", "perSharedThreat": 0})
    return rows


def extract_diplomacy() -> dict[str, Any]:
    blocks = {
        key: block
        for path in (OPINION_FILE, FEDERATION_OPINION_FILE, NEMESIS_OPINION_FILE, NOMADS_OPINION_FILE)
        for key, block in source.parse(path)
        if isinstance(key, str) and isinstance(block, list)
    }
    personalities = []
    for key, block in source.parse(PERSONALITY_FILE):
        if isinstance(key, str) and isinstance(block, list) and "allow" in source.named(block):
            row = with_personality_leaves(lambda key=key, block=block: personality_row(key, block))
            if row is not None:
                personalities.append(row)
    fallen = [row for key, block in source.parse(FALLEN_PERSONALITY_FILE) if isinstance(key, str) and isinstance(block, list) for row in [fallen_personality_row(key, block)] if row is not None]
    constants = {output.camel(name): source.define(name) for name in DEFINES}
    constants.update(DOCUMENTED_CONSTANTS)
    constants["maxRivalriesBase"] = source.scalar(source.named(source.named(source.parse(STATIC_MODIFIER_FILE))["empire_base"])["max_rivalries"])  # empire_base :11
    constants.update(destruction_threat())
    for row_id, key in OPINION_ROWS.items():
        if key not in blocks:
            report.exclude_row("diplomacy", row_id, "opinion modifier missing from the install")
    return {
        "opinionModifiers": output.sorted_rows([opinion_row(row_id, key, blocks) for row_id, key in OPINION_ROWS.items() if key in blocks]),
        "ethicOpinions": output.sorted_rows(ethic_rows(blocks)),
        "personalities": output.sorted_rows(personalities),
        "fallenPersonalities": output.sorted_rows(fallen),
        "fallbackPersonality": [FALLBACK_PERSONALITY],
        "actions": output.sorted_rows(action_rows()),
        "attitudes": output.sorted_rows(attitude_rows()),
        "fallenAttitudes": list(FALLEN_ATTITUDES),
        "constants": [constants],
    }
