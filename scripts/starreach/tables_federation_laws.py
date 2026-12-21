from __future__ import annotations

from typing import Any

import report
import source
import triggers

LAWS_DIR = "common/federation_laws"
SKIPPED_FILES = {"16_ideology_laws.txt"}
EXCLUDED_LAWS = {
    "succession_type_challenge",
    "succession_type_ideology",
    "challenge_type_arena_combat",
    "challenge_type_psionic_battle",
    "challenge_type_bidding_war",
    "challenge_type_thesis",
    "challenge_type_conclave",
}
TYPE_IDS = {
    "default_federation": "standard",
    "trade_federation": "trade",
    "research_federation": "research",
    "military_federation": "military",
    "hegemony_federation": "hegemony",
    "spiritualist_federation": "spiritualist",
    "imperial_loyalists_federation": "imperial-loyalists",
}
FLAGS = {"special_federation", "enable_federation_cooldowns", "no_federation_fleet", "no_federation_fleet_build_right_cooldown"}
COMPARES = {"federation_cohesion": "cohesion", "federation_cohesion_growth": "cohesion-growth", "federation_level": "level"}
SETTINGS = {
    "set_only_leader_builds_fleets": "only-leader-builds-fleets",
    "set_equal_voting_power": "equal-voting-power",
    "set_allow_subjects_to_join": "allow-subjects-to-join",
    "set_free_migration": "free-migration",
}
SETTING_BLOCK = {"commercial_pact": "commercial-pact", "research_agreement": "research-agreement", "waystation_pact": "waystation-pact", "research_sharing": "research-sharing", "failed_vote_half_price": "failed-vote-half-price"}
VOTE_ACTIONS = {"action_declare_war": "declare-war", "action_offer_peace": "offer-peace", "action_invite_to_federation": "invite", "action_kick_from_federation": "kick"}
EVENT_EFFECTS = {"fire_random_centralisation_flavour_event_effect"}
IGNORED_FIELDS = {"desc", "base", "add", "fail_text", "description", "custom_tooltip"}
POWER_LEVELS = ("pathetic", "inferior", "equivalent", "superior", "overwhelming")
FALLBACK_CATEGORIES = {
    "succession_type_none": "succession_type",
    "succession_term_perpetual": "succession_term",
    "treaties_separate_no_imperial_loyalists": "separate_treaties",
    "centralization_imperial_loyalists": "centralization",
    "kick_members_president_vote_imperial_loyalists": "kick_members_vote",
    "declare_war_president_vote_imperial_loyalists": "war_declaration_vote",
    "invite_members_president_vote_imperial_loyalists": "invite_members_vote",
    "allow_subjects_to_join_yes_imperial_loyalists": "allow_subjects_to_join",
    "vote_weight_diplomatic_imperial_loyalists": "voting_weight",
}
TRUE: dict[str, Any] = {"op": "const", "value": True}
FALSE: dict[str, Any] = {"op": "const", "value": False}
UNBUILT: dict[str, set[str]] = {}


class UnknownCondition(Exception):
    pass


def law_id(key: str) -> str:
    return key.replace("_", "-")


def category_id(key: str) -> str:
    return key.removeprefix("law_category_").replace("_", "-")


def conjunction(parts: list[dict[str, Any]]) -> dict[str, Any]:
    kept = [part for part in parts if part != TRUE]
    if any(part == FALSE for part in kept):
        return FALSE
    if not kept:
        return TRUE
    return kept[0] if len(kept) == 1 else {"op": "and", "args": kept}


def disjunction(parts: list[dict[str, Any]]) -> dict[str, Any]:
    kept = [part for part in parts if part != FALSE]
    if any(part == TRUE for part in kept):
        return TRUE
    if not kept:
        return FALSE
    return kept[0] if len(kept) == 1 else {"op": "or", "args": kept}


def negation(part: dict[str, Any]) -> dict[str, Any]:
    if part == TRUE:
        return FALSE
    if part == FALSE:
        return TRUE
    return {"op": "not", "arg": part}


def is_boilerplate(raw: Any) -> bool:
    text = repr(raw)
    return "has_any_federation_law_in_category" in text and "has_modifier" in text


def compare_leaf(op: str, raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": op, "cmp": entry_op, "value": source.scalar(raw)}


def power_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    compared = next(item for item in block if item[0] == "value")
    if str(fields.get("who")) != "from" or compared[1] not in POWER_LEVELS or str(fields.get("category", "all")) not in ("all", "fleet"):
        raise UnknownCondition("relative_power")
    from clausewitz import op_of

    return {"op": "power-vs-proposer", "category": str(fields.get("category", "all")), "level": POWER_LEVELS.index(compared[1]), "cmp": op_of(compared)}


def empire_leaf(item: Any) -> dict[str, Any]:
    predicate, unknown = triggers.compile_condition([item])
    if predicate is None:
        raise UnknownCondition(unknown or str(item[0]))
    if predicate.get("op") == "const":
        return predicate
    return {"op": "empire", "arg": predicate}


def entry(item: Any) -> dict[str, Any]:
    from clausewitz import op_of

    key, raw = item
    entry_op = op_of(item)
    if key is None or key in IGNORED_FIELDS and key != "custom_tooltip":
        return TRUE
    if key == "custom_tooltip":
        if isinstance(raw, list):
            if is_boilerplate(raw):
                return TRUE
            return block([inner for inner in raw if inner[0] != "fail_text"])
        return TRUE
    if key in ("AND", "federation", "hidden_trigger"):
        return block(raw)
    if key in ("OR", "or"):
        return disjunction([entry(inner) for inner in raw])
    if key == "NOT" or key == "NOR":
        return negation(disjunction([entry(inner) for inner in raw]))
    if key == "NAND":
        return negation(block(raw))
    if key == "has_federation_law":
        return {"op": "law", "value": law_id(str(raw))}
    if key == "has_federation_type":
        return {"op": "type", "value": TYPE_IDS[str(raw)]}
    if key == "has_federation_flag":
        if raw not in FLAGS:
            raise UnknownCondition(f"flag:{raw}")
        return {"op": "flag", "value": str(raw)}
    if key in COMPARES:
        return compare_leaf(COMPARES[key], raw, entry_op)
    if key == "is_federation_leader":
        return {"op": "leader", "value": raw == "yes"}
    if key == "has_any_federation_law_in_category":
        return TRUE
    if key == "any_member" and isinstance(raw, list) and [inner[0] for inner in raw] == ["is_at_war"]:
        return {"op": "member-at-war", "value": raw[0][1] == "yes"}
    if key == "any_member" and isinstance(raw, list) and [inner[0] for inner in raw] == ["relative_power"]:
        return {**power_leaf(raw[0][1]), "op": "any-member-power-vs-proposer"}
    if key == "relative_power" and isinstance(raw, list):
        return power_leaf(raw)
    if key == "subjects":
        return compare_leaf("subjects", raw, entry_op)
    return empire_leaf(item)


def block(entries: Any) -> dict[str, Any]:
    if not isinstance(entries, list):
        return TRUE
    return conjunction([entry(inner) for inner in entries if isinstance(inner, tuple)])


def condition(entries: Any, row: str, field: str) -> dict[str, Any]:
    try:
        return block(entries)
    except UnknownCondition as unknown:
        UNBUILT.setdefault(row, set()).add(f"{field}:{unknown}")
        return FALSE if field in ("potential", "allow") else TRUE


def ai_weight(raw: Any, row: str) -> dict[str, Any]:
    fields = source.named(raw)
    base = source.scalar(fields.get("base"), 0)
    modifiers = []
    for key, value in source.pairs(raw):
        if key != "modifier" or not isinstance(value, list):
            continue
        add = None
        parts = []
        for inner in value:
            if inner[0] == "add":
                add = source.scalar(inner[1])
            elif inner[0] not in ("desc", "mode", "parameters"):
                parts.append(inner)
        if add is None:
            UNBUILT.setdefault(row, set()).add("ai_weight:non-additive")
            continue
        try:
            when = block(parts)
        except UnknownCondition as unknown:
            UNBUILT.setdefault(row, set()).add(f"ai_weight:{unknown}")
            continue
        if when != FALSE:
            modifiers.append({"add": add, "when": when})
    return {"base": base, "modifiers": modifiers}


def requires(raw: Any, row: str) -> dict[str, Any]:
    if raw is None:
        return {"base": 0, "modifiers": []}
    return ai_weight(raw, row)


def category_of(key: str, fields: dict[str, Any]) -> str:
    text = repr(fields.get("allow"))
    marker = "has_any_federation_law_in_category'"
    index = text.find(marker)
    if index >= 0:
        tail = text[index + len(marker) :]
        start = tail.find("law_category_")
        end = tail.find("'", start)
        return category_id(tail[start:end])
    return category_id(f"law_category_{FALLBACK_CATEGORIES[key]}")


def cooldown_effects(entries: Any, when: dict[str, Any], out: list[dict[str, Any]]) -> None:
    for key, raw in source.pairs(entries):
        if key == "add_modifier" and isinstance(raw, list):
            fields = source.named(raw)
            name = str(fields["modifier"])
            if name.startswith("federation_law_category_") and name.endswith("_cooldown"):
                out.append({"kind": "cooldown", "category": category_id(name.removeprefix("federation_law_category_").removesuffix("_cooldown")), "days": source.scalar(fields["days"]), "when": when})
                continue
        raise UnknownCondition(f"modifier:{key}")


def effects(entries: Any, when: dict[str, Any], out: list[dict[str, Any]], row: str) -> None:
    previous: list[dict[str, Any]] = []
    for key, raw in source.pairs(entries):
        if key in ("if", "else_if") and isinstance(raw, list):
            limit = block(source.named(raw).get("limit", []))
            branch = conjunction([when, limit, *[negation(part) for part in previous]])
            effects([inner for inner in raw if inner[0] != "limit"], branch, out, row)
            previous.append(limit)
            continue
        if key == "else" and isinstance(raw, list):
            effects(raw, conjunction([when, *[negation(part) for part in previous]]), out, row)
            continue
        previous = []
        if key == "hidden_effect":
            effects(raw, when, out, row)
        elif key == "add_cohesion":
            out.append({"kind": "cohesion", "value": source.scalar(raw), "when": when})
        elif key == "set_federation_law":
            out.append({"kind": "law", "value": law_id(str(raw)), "when": when})
        elif key == "set_federation_succession_type":
            out.append({"kind": "succession-type", "value": str(raw).replace("_", "-"), "when": when})
        elif key == "set_federation_succession_term":
            out.append({"kind": "succession-term", "value": str(raw).replace("_", "-"), "when": when})
        elif key in SETTINGS:
            out.append({"kind": "setting", "name": SETTINGS[key], "value": raw == "yes", "when": when})
        elif key == "set_federation_settings":
            for name, value in source.pairs(raw):
                out.append({"kind": "setting", "name": SETTING_BLOCK[name], "value": value == "yes", "when": when})
        elif key == "set_diplomacy_action_setting":
            fields = source.named(raw)
            settings = source.named(fields["settings"])
            if "vote_type" in settings:
                out.append({"kind": "vote", "action": VOTE_ACTIONS[str(fields["action"])], "value": str(settings["vote_type"]).replace("_", "-"), "when": when})
        elif key == "add_modifier":
            cooldown_effects([(key, raw)], when, out)
        elif key == "remove_modifier":
            out.append({"kind": "clear-cooldown", "category": category_id(str(raw).removeprefix("federation_law_category_").removesuffix("_cooldown")), "when": when})
        elif key in ("set_federation_flag", "remove_federation_flag"):
            out.append({"kind": "flag", "name": str(raw), "on": key == "set_federation_flag", "days": None, "when": when})
        elif key == "set_timed_federation_flag":
            fields = source.named(raw)
            out.append({"kind": "flag", "name": str(fields["flag"]), "on": True, "days": source.scalar(fields["days"]), "when": when})
        elif key in EVENT_EFFECTS:
            out.append({"kind": "event", "name": key, "when": when})
        elif key in ("random_member", "every_member"):
            for inner_key, inner in source.pairs(raw):
                if inner_key == "limit":
                    continue
                if inner_key == "set_policy":
                    out.append({"kind": "event", "name": f"set_policy:{source.named(inner)['option']}", "when": when})
                elif inner_key == "country_event":
                    out.append({"kind": "event", "name": str(source.named(inner)["id"]), "when": when})
                else:
                    raise UnknownCondition(f"effect:{key}:{inner_key}")
        else:
            raise UnknownCondition(f"effect:{key}")


def enact_effects(entries: Any, row: str) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    try:
        effects(entries, TRUE, found, row)
    except UnknownCondition as unknown:
        UNBUILT.setdefault(row, set()).add(f"on_enact:{unknown}")
    return found


def law_row(key: str, raw: Any) -> dict[str, Any] | None:
    fields = source.named(raw)
    row_id = law_id(key)
    category = category_of(key, fields)
    potential = condition(fields.get("potential", []), row_id, "potential")
    if potential == FALSE:
        return None
    modifier = source.named(fields.get("modifier", []))
    return {
        "id": row_id,
        "category": category,
        "display": source.scalar(fields.get("display_level"), None),
        "unlocks": source.scalar(fields.get("unlocks_centralization"), None),
        "requires": requires(fields.get("required_centralization"), row_id),
        "potential": potential,
        "allow": condition(fields.get("allow", []), row_id, "allow"),
        "cohesionGrowth": source.scalar(fields.get("cohesion_growth"), 0),
        "fleetFactor": source.scalar(modifier.get("federation_fleet_contribution_factor"), None),
        "fleetCap": source.scalar(modifier.get("federation_fleet_cap_add"), None),
        "enact": enact_effects(fields.get("on_enact", []), row_id),
        "weight": ai_weight(fields.get("ai_weight", []), row_id),
    }


def extract_laws() -> list[dict[str, Any]]:
    rows = []
    for path in sorted((source.INSTALL / LAWS_DIR).glob("[0-9][0-9]_*.txt")):
        if path.name in SKIPPED_FILES:
            continue
        for key, raw in source.parse(str(path.relative_to(source.INSTALL))):
            if not isinstance(key, str) or not isinstance(raw, list) or key in EXCLUDED_LAWS:
                continue
            row = law_row(key, raw)
            if row is not None:
                rows.append(row)
    return sorted(rows, key=lambda row: row["id"])


def create_effects(type_key: str) -> list[dict[str, Any]]:
    for key, raw in source.parse("common/federation_types/00_federation_types.txt") + source.parse("common/federation_types/01_special_federation_types.txt"):
        if key == type_key:
            found: list[dict[str, Any]] = []
            effects(source.named(raw).get("on_create", []), TRUE, found, type_key)
            return found
    raise KeyError(type_key)


def report_unbuilt() -> dict[str, list[str]]:
    return {row: sorted(items) for row, items in sorted(UNBUILT.items())}


def loyalist_laws() -> list[str]:
    event = next(block for key, block in source.parse("events/nemesis_emperor_events.txt") if key == "country_event" and source.named(block).get("id") == "emperor.106")
    found: list[str] = []

    def walk(entries: Any) -> None:
        for key, raw in source.pairs(entries):
            if key == "set_federation_law":
                found.append(law_id(str(raw)))
            elif isinstance(raw, list):
                walk(raw)

    walk(event)
    return found
