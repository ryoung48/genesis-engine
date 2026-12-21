from __future__ import annotations

from typing import Any

import clausewitz as cw
import modifiers
import output
import renames
import source
import tables_factions
import tables_federation_laws
import triggers

TYPES_FILE = "common/federation_types/00_federation_types.txt"
SPECIAL_TYPES_FILE = "common/federation_types/01_special_federation_types.txt"  # M51d
PERKS_FILE = "common/federation_perks/00_perks.txt"
LAWS_DIR = "common/federation_laws"
TYPE_IDS = {
    "default_federation": "standard",
    "trade_federation": "trade",
    "research_federation": "research",
    "military_federation": "military",
    "hegemony_federation": "hegemony",
    "spiritualist_federation": "spiritualist",
    "imperial_loyalists_federation": "imperial-loyalists",  # M51d: 01_special_federation_types.txt:29 (potential always = no, set by emperor.106)
}
DEFINES = (
    "FEDERATION_PROPOSE_THRESHOLD",
    "FEDERATION_LAW_SUPPORT_THRESHOLD",
    "FEDERATION_VOTE_RESUBMIT_DELAY",
    "FEDERATION_ALL_AI_LEADER_WEIGHT_FACTOR",
    "FEDERATION_WEIGHT_COHESION_FACTOR",
    "FEDERATION_BASE_COHESION",
    "FEDERATION_COHESION_RANGE",
    "FEDERATION_COHESION_TO_XP",
    "FEDERATION_EXPERIENCE_BUFFER",
    "FEDERATION_MEMBERS_PENALTY",
    "FEDERATION_BASE_ETHICS",
    "FEDERATION_ETHICS_PENALTY",
    "FEDERATION_OPPOSING_ETHICS_PENALTY",
    "FEDERATION_ENVOY_BASE_EFFECT",
    "FEDERATION_JOIN_COHESION_PENALTY",
    "FEDERATION_LEAVE_COHESION_PENALTY",
    "FEDERATION_MIN_MEMBERS_TO_KICK",
    "FEDERATION_DISBAND_THRESHOLD",
    "FEDERATION_ACCEPTANCE_MEMBER_VOTE",
)
DOCUMENTED_CONSTANTS = {
    "inviteMinCohesion": -50,
    "minMembers": 2,
    "freeMembers": 2,
}
EXTRA_MODIFIERS = {
    "country_trade_produces_mult": ("trade-output", 1),
    "country_claim_influence_cost_mult": ("claim-cost", 1),  # M51f: claim_cost_1 (00_perks.txt:104)
    "federation_influence_produces_add": ("influence-income", 1),  # M51f: extra_influence_1 (00_perks.txt:335), mod_federation_influence_produces_add
    "planet_pop_assembly_reduction": ("assembly-speed", -1),  # M51f: make_spiritualist_1 "30% slower robotic pop assembly" (federations_l_english.yml:962)
}
FEDERATION_KEYS = {
    "cohesion_ethics_penalty_mult": "ethics-penalty",
    "federation_join_malus_mult": "join-malus",
    "federation_research_sharing_mult": "research-sharing",  # M51f
    "federation_leader_fleet_scale_mult": "leader-fleet-unity",
    "federation_leader_diplo_weight_from_members_mult": "weight-steal",
    "federation_naval_cap_contribution_mult": "fleet-contribution-mult",
    "country_federation_fleet_contribution_naval_cap_reduction_discount": "keeps-navy",
    "ship_federation_territory_speed_mult": "territory-speed",
}
SCOPES = {"members_modifier": "members", "leader_modifier": "leader", "federation_modifier": "federation"}


def perk_id(key: str) -> str:
    return key.replace("_", "-")


def unwrap(block: Any) -> Any:
    if not isinstance(block, list) or not all(isinstance(item, tuple) for item in block):
        return block
    result: list[Any] = []
    for item in block:
        key, raw = item
        if key == "federation_check_for_subject_trigger":
            continue
        if key == "custom_tooltip" and isinstance(raw, list):
            result.extend(unwrap([inner for inner in raw if inner[0] != "fail_text"]))
        elif key == "if" and isinstance(raw, list) and dict(raw).get("limit") == [("has_megacorp_dlc", "yes")]:
            result.extend(unwrap([inner for inner in raw if inner[0] != "limit"]))
        elif key == "else":
            continue
        else:
            result.append(cw.Entry(key, unwrap(raw), cw.op_of(item)))
    return result


def tradition_leaf(raw: str, entry_op: str) -> triggers.Predicate:
    return {"op": "has-tradition", "value": renames.generic(raw)}


def compile_allow(block: Any, row_id: str) -> dict[str, Any] | None:
    added = {"has_active_tradition": tradition_leaf}
    triggers.SCALAR_LEAVES.update(added)
    try:
        return tables_factions.compile_part(unwrap(block), "federation-types", row_id, "allow")
    finally:
        for key in added:
            del triggers.SCALAR_LEAVES[key]


def personality_weights(block: Any) -> list[dict[str, Any]]:
    found = []
    for key, raw in source.pairs(block):
        if key != "modifier" or not isinstance(raw, list):
            continue
        fields = source.named(raw)
        origin = source.named(fields["from"]) if isinstance(fields.get("from"), list) else {}
        if "has_ai_personality" in origin and "add" in fields:
            found.append({"personality": renames.generic(origin["has_ai_personality"]), "value": source.scalar(fields["add"])})
    return sorted(found, key=lambda row: row["personality"])


def type_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = TYPE_IDS[key]
    allow = compile_allow(fields.get("allow", []), row_id)
    if allow is None:
        return None
    levels = []
    for index, (_, level) in enumerate(source.pairs(fields["levels"]), start=1):
        details = source.named(level)
        levels.append(
            {
                "level": index,
                "experience": source.scalar(details.get("experience"), None),
                "perks": [perk_id(perk) for perk in details.get("perks", [])],
            }
        )
    return {"id": row_id, "potential": allow, "eventOnly": row_id == "imperial-loyalists", "levels": levels, "weights": personality_weights(fields.get("ai_weight", []))}


def perk_row(key: str, block: Any, used: set[str]) -> dict[str, Any] | None:
    row_id = perk_id(key)
    if row_id not in used:
        return None
    fields = source.named(block)
    row: dict[str, Any] = {"id": row_id, "members": [], "leader": [], "federation": [], "settings": perk_settings(fields.get("on_activate", []))}
    for field, scope in SCOPES.items():
        raw = fields.get(field)
        if raw is None:
            continue
        table = "federation-perks"
        row["federation"] += federation_modifiers(raw)
        if scope != "federation":
            rest = [item for item in source.pairs(raw) if item[0] not in FEDERATION_KEYS]
            row[scope] = modifiers.map_modifiers(rest, table, row_id, EXTRA_MODIFIERS)
    return row


def perk_settings(entries: Any) -> list[str]:
    found: list[str] = []
    for key, raw in source.pairs(entries):
        if key == "set_federation_settings":
            found += [tables_federation_laws.SETTING_BLOCK[name] for name, value in source.pairs(raw) if value == "yes"]
        elif isinstance(raw, list):
            found += perk_settings(raw)
    return found


def federation_modifiers(block: Any) -> list[dict[str, Any]]:
    found = []
    for key, raw in source.pairs(block):
        if key in FEDERATION_KEYS and isinstance(raw, str):
            found.append({"key": FEDERATION_KEYS[key], "value": source.scalar(raw)})
    return found


def leader_power_threshold() -> float:
    return source.define("FEDERATION_LEADER_POWER_THRESHOLD")


def failed_vote_cohesion() -> dict[str, float]:
    event = next(block for key, block in source.parse("events/federations_vote_events.txt") if key == "country_event" and source.named(block).get("id") == "fedvote.2")
    federation = source.named(source.named(source.named(event)["immediate"])["federation"])
    taken = [value for key, value in source.pairs(federation["if"]) if key == "add_cohesion"]
    other = [value for key, value in source.pairs(federation["else"]) if key == "add_cohesion"]
    return {"failedVoteHalfPrice": source.scalar(taken[0]), "failedVote": source.scalar(other[0])}


def type_creation(key: str, law_ids: set[str]) -> list[dict[str, Any]]:
    return [effect for effect in tables_federation_laws.create_effects(key) if effect["kind"] != "law" or effect["value"] in law_ids]


def extract_federations() -> dict[str, Any]:
    types = []
    for path in (TYPES_FILE, SPECIAL_TYPES_FILE):
        for key, block in source.parse(path):
            if key in TYPE_IDS and isinstance(block, list):
                row = type_row(key, block)
                if row is not None:
                    types.append(row)
    used = {perk for row in types for level in row["levels"] for perk in level["perks"]}
    perks = []
    for key, block in source.parse(PERKS_FILE):
        if isinstance(key, str) and isinstance(block, list):
            row = perk_row(key, block, used)
            if row is not None:
                perks.append(row)
    constants = {output.camel(name): source.define(name) for name in DEFINES}
    constants.update(DOCUMENTED_CONSTANTS)
    laws = tables_federation_laws.extract_laws()
    law_ids = {row["id"] for row in laws}
    reverse = {value: key for key, value in TYPE_IDS.items()}
    for row in types:
        row["create"] = type_creation(reverse[row["id"]], law_ids)
    constants.update(failed_vote_cohesion())
    constants["leaderPowerThreshold"] = leader_power_threshold()
    constants["loyalistLaws"] = tables_federation_laws.loyalist_laws()
    return {"types": types, "perks": output.sorted_rows(perks), "laws": laws, "constants": [constants]}
