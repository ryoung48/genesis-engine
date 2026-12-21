from __future__ import annotations

import re
from contextlib import contextmanager
from functools import lru_cache
from typing import Any, Iterator

import report
import renames
import source
import story_effects
import tables_relics_events
import tables_technology
import tables_worlds
import triggers
import weights
from source import cw

TABLE = "shroud"
ON_ACTIONS = "common/on_actions/00_on_actions.txt"
ON_ACTION = "on_patron_delve_failed"
ON_DELVE = "on_shroud_delve"
ON_DELVE_BUILT = {"shroud.5115", "shroud.11250"}  # the on_shroud_delve random events whose chains are modelled; shroud.10, 20 and 8410 wait for the synth queen contact, advanced authorities and the End of the Cycle
FALLBACK_PREFIX = "utopia."
GREAT_EVENT = "shroud.4045"  # Whisperers first contact end: ai_chance 0 on both accept options, so the AI takes the refusal option
NON_COMPONENT_ROLL = 0.2  # script_values/07_script_values_shroud.txt:1163 non_component_delve_roll mult = 0.2 (base 0, add non_component_delve_count while above 0, min 0)
CREATION_MARK = "pre_creation_arkship"  # events/shroud_events.txt:12503-12562 flags the old arkships to find the new one; the model returns the new one
BROKEN_YEARS = 10  # events/shroud_events.txt:18064 shroud.11120 add_modifier covenant_broken_modifier years = 10
CYCLE_EVENT = "shroud.4135"  # End of the Cycle offer: the AI of the default type always accepts (ai_chance factor 0 on the refusal), events/shroud_events.txt:8924-8973
STOCK_FLAGS = {"energy": "energy", "sr_zro": "void-ore"}
PLANET_SCOPES = {"random_planet_within_border": "border", "random_owned_planet": "owned"}
CONTACT_STATES = {"none", "in_progress", "completed", "any"}
BOON_CHANCES = {"high": (70, 20, 10), "medium": (50, 30, 20), "low": (30, 40, 30)}
KEYS_IGNORED = {"set_patron_first_contact_state", "name", "custom_tooltip", "default_hide_option", "custom_bestowed_tooltip", "trigger", "allow", "ai_chance", "tooltip", "limit", "remove_bestowed_flags"}
BOON_FILE = "common/scripted_effects/shroud_shadows_scripted_effects.txt"


def flag_name(kind: str, patron: str, extra: str = "") -> str:
    return f"shroud:{kind}:{patron}" + (f":{extra}" if extra else "")


def patron_id(raw: Any) -> str:
    import tables_shroud

    return tables_shroud.PATRON_IDS[str(raw).strip('"')]


def domain_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "has-flag", "value": flag_name("domain", patron_id(raw))}


def covenant_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "has-flag", "value": flag_name("covenant", patron_id(raw))}


def covenant_with(patron: str) -> Any:
    return lambda raw, entry_op: triggers.boolean_leaf("has-flag", raw, {"value": flag_name("covenant", patron)})


def preferred_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "has-flag", "value": flag_name("preferred", patron_id(raw))}


def accords_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "has-flag", "value": flag_name("accords-full", patron_id(raw))}


def relation_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    state = str(fields.get("contact", "any"))
    if state not in CONTACT_STATES:
        raise triggers.UnknownTrigger(f"has_patron_relation:{state}")
    return {"op": "has-flag", "value": flag_name("contact", patron_id(fields["patron"]), state.replace("_", "-"))}


def resource_leaf(block: Any) -> dict[str, Any]:
    fields = source.named(block)
    resource = str(fields["type"])
    if resource not in STOCK_FLAGS:
        raise triggers.UnknownTrigger(f"has_resource:{resource}")
    compared = next(item for item in block if item[0] == "amount")
    return {"op": "flag-compare", "flag": f"shroud:stock:{STOCK_FLAGS[resource]}", "cmp": cw.op_of(compared), "value": source.scalar(compared[1])}


def claims_leaf(block: Any) -> dict[str, Any]:
    text = repr(block)
    if "has_claim" not in text or "relative_power" not in text or "fleet" not in text or "equivalent" not in text:
        raise triggers.UnknownTrigger("any_country")
    return {"op": "has-flag", "value": "shroud:claim-target"}


def terraforming_leaf(block: Any) -> dict[str, Any]:
    if source.named(block).get("is_terraforming") != "yes":
        raise triggers.UnknownTrigger("any_planet_within_border")
    return {"op": "has-flag", "value": "shroud:terraforming"}


def aura_war_leaf(block: Any) -> dict[str, Any]:
    if "is_at_war_with" not in repr(block):
        raise triggers.UnknownTrigger("count_system_with_aura")
    return {"op": "has-flag", "value": "shroud:aura-war"}


def aura_colony_leaf(block: Any) -> dict[str, Any]:
    if "is_owned_by" not in repr(block) or "any_system_planet_colony" not in repr(block):
        raise triggers.UnknownTrigger("any_system_with_aura")
    return {"op": "has-flag", "value": "shroud:aura-colony"}


def pops_leaf(raw: Any, entry_op: str) -> dict[str, Any]:
    return {"op": "flag-compare", "flag": "shroud:pops", "cmp": ">=" if entry_op == "=" else entry_op, "value": source.scalar(raw)}


SCALARS = {
    "is_in_domain": domain_leaf,
    "has_covenant": covenant_leaf,
    "is_preferred_patron": preferred_leaf,
    "patron_has_all_accords_unlocked": accords_leaf,
    "pop_amount": pops_leaf,
    "is_researching_any_technology": lambda raw, entry_op: triggers.boolean_leaf("has-flag", raw, {"value": "shroud:researching"}),
    "has_menace_perk": lambda raw, entry_op: triggers.FALSE,
    "has_tech_option": lambda raw, entry_op: {"op": "has-flag", "value": f"shroud:option:{tables_technology.tech_id(str(raw).strip(chr(34)))}"},  # M46g: the offered research options are written into the ledger before each delve
    "is_variable_set": lambda raw, entry_op: {"op": "has-flag", "value": story_effects.bare(raw)},  # M46g: country variables are counters in the flag ledger (events/shroud_events.txt:12424)
    "has_covenant_with_the_eater_of_worlds": covenant_with("eater"),
    "has_covenant_with_the_cradle_of_souls": covenant_with("cradle"),
    "has_covenant_with_the_instrument_of_desire": covenant_with("instrument"),
    "has_covenant_with_the_composer_of_strands": covenant_with("composer"),
    "has_covenant_with_whisperers_in_the_void": covenant_with("whisperers"),
    "has_covenant_with_end_of_the_cycle": covenant_with("end-of-the-cycle"),
}
BLOCKS = {
    "has_patron_relation": relation_leaf,
    "has_resource": resource_leaf,
    "any_country": claims_leaf,
    "any_planet_within_border": terraforming_leaf,
    "count_system_with_aura": aura_war_leaf,
    "any_system_with_aura": aura_colony_leaf,
}


@contextmanager
def leaves(flags: set[str]) -> Iterator[None]:
    saved = set(triggers.MODELLED_FLAGS)
    triggers.MODELLED_FLAGS |= flags
    try:
        with triggers.leaf_mode(SCALARS, BLOCKS):
            yield
    finally:
        triggers.MODELLED_FLAGS.clear()
        triggers.MODELLED_FLAGS.update(saved)


def predicate(block: Any, event: str, field: str) -> dict[str, Any]:
    result, unknown = triggers.compile_condition(triggers.without_absent_flags(block) if isinstance(block, list) else [])
    if result is None:
        report.drop_row(TABLE, event, field, unknown or "?")
        return triggers.FALSE
    return result


def weight_of(block: Any, event: str, base: float) -> dict[str, Any]:
    if not isinstance(block, list):
        return {"base": base, "modifiers": []}
    compiled = [item for item in block if item[0] not in ("factor", "base")]
    factor = next((source.scalar(item[1]) for item in block if item[0] in ("factor", "base") and isinstance(item[1], str)), base)
    mods = []
    for key, raw in source.pairs(compiled):
        if key != "modifier" or not isinstance(raw, list):
            continue
        fields: dict[str, Any] = {}
        conditions = []
        for item in raw:
            if item[0] in ("factor", "mult") and isinstance(item[1], str):
                fields["factor"] = source.scalar(item[1])
            elif item[0] == "add" and isinstance(item[1], str) and not item[1].startswith("value:"):
                fields["add"] = source.scalar(item[1])
            elif item[0] == "add" and item[1] == "value:non_component_delve_roll":
                fields["addFlag"] = {"flag": "non_component_delve_count", "per": NON_COMPONENT_ROLL}
            else:
                conditions.append(item)
        mods.append({**fields, "when": predicate(conditions, event, "weight")})
    return {"base": factor, "modifiers": mods}


def tech_success_modifiers() -> list[dict[str, Any]]:
    return [
        {"add": source.file_variable("common/scripted_variables/09_scripted_variables_shroud.txt", "delve_success_tier_1"), "when": {"op": "has-technology", "value": "psionic-aura"}},
        {"add": source.file_variable("common/scripted_variables/09_scripted_variables_shroud.txt", "delve_success_tier_2"), "when": {"op": "has-technology", "value": "aura-intensification"}},
    ]


def branch_weight(key: str, block: Any, event: str) -> dict[str, Any]:
    mods = []
    for item in block:
        if item[0] != "modifier" or not isinstance(item[1], list):
            continue
        inner = item[1]
        if any(entry[0] == "add" and str(entry[1]).startswith("value:delve_success_chance_from_techs") for entry in inner):
            mods += tech_success_modifiers()
            continue
        fields = {("factor" if entry[0] in ("factor", "mult") else "add"): source.scalar(entry[1]) for entry in inner if entry[0] in ("factor", "mult", "add")}
        conditions = [entry for entry in inner if entry[0] not in ("factor", "mult", "add")]
        mods.append({**fields, "when": predicate(conditions, event, "random_list")})
    return {"base": source.scalar(key), "modifiers": mods}


def story(op: dict[str, Any]) -> dict[str, Any]:
    return {"op": "story", "story": op}


def scoped_flags(event: str) -> set[str]:
    body = tables_relics_events.events().get(event, "")
    return set(re.findall(r"(?:set_country_flag|has_country_flag|remove_country_flag|flag)\s*=\s*([A-Za-z_0-9]+)", body))


def reply_ops(event: str, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    entries = story_effects.event_entries(event)
    if entries is None or event in ctx["seen"]:
        return []
    inner = {**ctx, "seen": ctx["seen"] | {event}}
    ops: list[dict[str, Any]] = []
    overridden = any(key == "immediate" for key, _ in source.pairs(entries))
    for key, raw in source.pairs(entries):
        if key == "inline_script" and isinstance(raw, list) and source.named(raw).get("script") == "shroud/roll_boon_event" and not overridden:
            ops.append(boon_op(str(source.named(raw)["CHANCE"])))
        elif key == "immediate" and isinstance(raw, list):
            ops += compile_ops(raw, inner)
    for key, raw in source.pairs(entries):
        if key == "option" and isinstance(raw, list):
            ops += compile_ops(raw, inner)
        elif key == "after" and isinstance(raw, list):
            ops += compile_ops(raw, inner)
    return ops


def boon_op(chance: str) -> dict[str, Any]:
    good, neutral, bad = BOON_CHANCES[chance]
    return {
        "op": "boon",
        "good": {"base": good, "modifiers": tech_success_modifiers()},
        "neutral": {"base": neutral, "modifiers": []},
        "bad": {"base": bad, "modifiers": [{"factor": 0.5, "when": triggers.relic_leaf("r_zro_crystal", "=")}]},
    }


def boon_lists() -> dict[str, list[list[dict[str, Any]]]]:
    text = tables_relics_events.strip_comments((source.INSTALL / BOON_FILE).read_text(encoding="utf-8-sig", errors="ignore"))
    body = dict(tables_relics_events.top_blocks(text))["roll_boon"]
    good = body.split("$NEUTRAL$")[0]
    bad = body.split("$BAD$")[1]
    lists = {}
    for name, part in (("good", good), ("bad", bad)):
        names = re.findall(r"MODIFIER\s*=\s*(\w+)", part)
        lists[name] = [[story(op) for op in story_effects.modifier_ops([("modifier", entry), ("days", "1800")], "country", {"table": TABLE, "row": "roll_boon"})] for entry in names]
    return lists


def modifier_value_ops(raw: Any, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    fields = source.named(raw)
    name = story_effects.bare(fields.get("modifier", ""))
    if name == "reduce_next_delve_cooldown":
        return [{"op": "cooldown-cut", "amount": -1 * source.scalar(fields.get("multiplier"), 1)}]
    return [story(op) for op in story_effects.modifier_ops(raw, "country", {"table": TABLE, "row": ctx["row"]})]


def if_ops(entries: list[Any], index: int, ctx: dict[str, Any]) -> tuple[list[dict[str, Any]], int]:
    key, raw = entries[index]
    block = raw if isinstance(raw, list) else []
    limit = next((item[1] for item in block if item[0] in ("limit", "LIMIT")), [])
    test = predicate(limit, ctx["row"], "if")
    then = compile_ops([item for item in block if item[0] not in ("limit", "LIMIT")], ctx)
    other: list[dict[str, Any]] = []
    cursor = index + 1
    if cursor < len(entries) and entries[cursor][0] == "else_if":
        other, cursor = if_ops(entries, cursor, ctx)
    elif cursor < len(entries) and entries[cursor][0] == "else" and isinstance(entries[cursor][1], list):
        other = compile_ops(entries[cursor][1], ctx)
        cursor += 1
    return [{"op": "if", "test": test, "then": then, "else": other}], cursor


def roll_ops(block: Any, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    branches = []
    for key, raw in source.pairs(block):
        if isinstance(raw, list) and str(key).isdigit() and int(key) > 0:
            branches.append({"weight": branch_weight(key, raw, ctx["row"]), "ops": compile_ops([item for item in raw if item[0] != "modifier"], ctx)})
    return [{"op": "roll", "branches": branches}] if branches else []


def planet_ops(scope: str, raw: Any, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    block = raw if isinstance(raw, list) else []
    limit = [item for item in next((item[1] for item in block if item[0] == "limit"), []) if item[0] != "is_terraforming"]
    test = predicate(limit, ctx["row"], "planet limit")
    inner = planet_inner(block, ctx)
    return [{"op": "planet", "scope": scope, "limit": test, "ops": inner}] if inner else []


@lru_cache(maxsize=1)
def static_features() -> dict[str, str]:
    found: dict[str, str] = {}
    for key, block in source.parse(tables_worlds.FEATURE_FILE):
        if key in renames.FEATURES and isinstance(block, list):
            static = source.named(block).get("modifier")
            if isinstance(static, str):
                found[story_effects.bare(static)] = renames.FEATURES[key]
    return found


def feature_ops(raw: Any, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    name = story_effects.bare(source.named(raw).get("modifier", ""))
    feature = static_features().get(name)
    if feature is None:
        report.unmapped_modifier(TABLE, ctx["row"], f"effect:add_modifier:planet:{name}")
        return []
    return [{"op": "feature", "feature": feature}]


def planet_inner(block: Any, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    inner: list[dict[str, Any]] = []
    here = {**ctx, "planet": True}
    for key, value in source.pairs([item for item in block if item[0] != "limit"]):
        if key == "finish_terraformation":
            inner.append({"op": "finish-terraform"})
        elif key == "hidden_effect":
            inner += planet_inner(value, ctx)
        elif key == "add_modifier" and isinstance(value, list):
            inner += feature_ops(value, ctx)
        elif key == "random_list" and isinstance(value, list):
            inner += roll_ops(value, here)
        else:
            found = story_effects.leaf_ops(key, value, "planet", {**ctx, "table": TABLE, "place": "here"})
            if found:
                inner += [story(op) for op in found]
            elif key not in story_effects.SILENT and key not in KEYS_IGNORED:
                report.unmapped_modifier(TABLE, ctx["row"], f"effect:planet:{key}")
    return inner


def trait_names(name: str) -> list[str]:
    return trait_names_in(triggers.scripted_triggers().get(name, []))


def trait_names_in(block: Any) -> list[str]:
    found: list[str] = []
    for key, raw in source.pairs(block):
        if key == "has_trait" and isinstance(raw, str):
            found.append(raw)
        elif isinstance(raw, list):
            found += trait_names_in(raw)
        elif raw == "yes" and key in triggers.scripted_triggers():
            found += trait_names(key)
    return found


def leader_ops(key: str, raw: Any, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    block = raw if isinstance(raw, list) else []
    fields = source.named(block)
    limit = source.named(fields.get("limit", []))
    if key == "random_owned_leader" and "exile_leader_as" in fields:
        if limit != {"is_ruler": "no", "is_gestalt_node": "no"}:
            raise triggers.UnknownTrigger("random_owned_leader:limit")
        return [{"op": "exile-leader", "name": story_effects.bare(fields["exile_leader_as"])}]
    if key == "every_owned_leader" and limit == {"has_psionic_leader_trait": "yes"}:
        added = [source.named(value)["trait"] for name, value in source.pairs(block) if name == "add_trait" and isinstance(value, list)]
        return [{"op": "leader-trait", "anyOf": sorted({renames.generic(trait) for trait in trait_names("has_psionic_leader_trait")}), "trait": renames.generic(trait)} for trait in added]
    if key == "return_leader_from_exile" and ctx.get("from"):
        return [{"op": "return-leader", "name": ctx["from"], "traits": []}]
    report.unmapped_modifier(TABLE, ctx["row"], f"effect:{key}")
    return []


def returned_traits(raw: Any, ops: list[dict[str, Any]], ctx: dict[str, Any]) -> None:
    last = ops[-1] if ops and ops[-1].get("op") == "return-leader" else None
    for key, value in source.pairs(raw):
        if key == "add_trait" and isinstance(value, list) and last is not None:
            last["traits"].append(renames.generic(source.named(value)["trait"]))
        elif key not in ("freeze_leader_age",):
            report.unmapped_modifier(TABLE, ctx["row"], f"effect:from:{key}")


def event_ops(raw: Any, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    fields = source.named(raw)
    event = story_effects.bare(fields.get("id", ""))
    scopes = source.named(fields.get("scopes", []))
    origin = story_effects.bare(scopes["from"]).removeprefix("event_target:") if "from" in scopes else None
    inner = {**ctx, "from": origin} if origin else ctx
    ops = reply_ops(event, inner)
    days = story_effects.delay_days(raw)
    if days <= 0:
        return ops
    return [{"op": "later", "days": days, "spread": source.scalar(fields.get("random"), 0), "ops": ops}] if ops else []


def world_ops(raw: Any) -> list[dict[str, Any]]:
    ops: list[dict[str, Any]] = []
    for key, value in source.pairs(raw):
        if key != "spawn_planet" or not isinstance(value, list):
            continue
        fields = source.named(value)
        orbit = source.named(fields["orbit_distance"])
        pops = source.scalar(source.named(source.named(fields["init_effect"])["create_pop_group"])["size"])
        ops.append({"op": "spawn-world", "class": renames.planet_class(str(fields["class"]).strip('"')), "size": int(source.scalar(fields["size"])), "orbitMin": source.scalar(orbit["min"]), "orbitMax": source.scalar(orbit["max"]), "pops": pops})
    return ops


def compile_ops(block: Any, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    entries = [(item[0].lower() if item[0] in story_effects.UPPER_KEYWORDS else item[0], item[1]) for item in block if isinstance(item, tuple)]
    ops: list[dict[str, Any]] = []
    index = 0
    while index < len(entries):
        key, raw = entries[index]
        index += 1
        if key == "if" and isinstance(raw, list):
            chain, index = if_ops(entries, index - 1, ctx)
            ops += chain
        elif key in ("else", "else_if") or key in KEYS_IGNORED:
            continue
        elif key in ("hidden_effect", "immediate") and isinstance(raw, list):
            ops += compile_ops(raw, ctx)
        elif key == "country_event" and isinstance(raw, list):
            ops += event_ops(raw, ctx)
        elif key == "capital_scope.solar_system" and isinstance(raw, list):
            ops += world_ops(raw)
        elif key in ("every_owned_planet", "random_owned_planet") and isinstance(raw, list) and CREATION_MARK in repr(raw):
            continue
        elif key == "create_arkship_effect" and isinstance(raw, list):
            ops.append({"op": "create-arkship", "kind": story_effects.bare(source.named(raw)["TYPE"]).removesuffix("_arkship")})
        elif key in ("random_owned_leader", "every_owned_leader", "return_leader_from_exile"):
            ops += leader_ops(key, raw, ctx)
        elif key == "from" and isinstance(raw, list):
            returned_traits(raw, ops, ctx)
        elif key == "add_attunement" and isinstance(raw, list):
            ops += [{"op": "attune", "patron": patron_id(patron), "amount": source.scalar(amount)} for patron, amount in source.pairs(raw)]
        elif key == "refuse_covenant" and isinstance(raw, list):
            ops.append({"op": "reset-attunement", "patron": patron_id(source.named(raw)["patron"])})
        elif key in ("roll_boon_high", "roll_boon_medium", "roll_boon_low"):
            ops.append(boon_op(key.removeprefix("roll_boon_")))
        elif key == "random_list" and isinstance(raw, list):
            ops += roll_ops(raw, ctx)
        elif key == "random_owned_pop_group" and isinstance(raw, list) and source.named(raw).get("sacrifice_single_pop") == "yes":
            ops.append({"op": "sacrifice-pop"})
        elif key in PLANET_SCOPES:
            ops += planet_ops(PLANET_SCOPES[key], raw, ctx)
        elif key == "random_country" and isinstance(raw, list) and "declare_war" in repr(raw):
            ops.append({"op": "declare-war", "goal": "conquest"})
        elif key == "add_modifier" and isinstance(raw, list):
            ops += feature_ops(raw, ctx) if ctx.get("planet") else modifier_value_ops(raw, ctx)
        elif key == "set_timed_country_flag" and isinstance(raw, list):
            fields = source.named(raw)
            days = source.scalar(fields["days"]) if "days" in fields else source.scalar(fields["years"]) * 360
            ops.append({"op": "timed-flag", "flag": story_effects.bare(fields["flag"]), "days": days})
        elif key == "set_timed_global_flag" and isinstance(raw, list):  # M46g: shroud.4945 shroud_seals_disabled
            fields = source.named(raw)
            days = source.scalar(fields["days"]) if "days" in fields else source.scalar(fields["years"]) * 360
            ops.append({"op": "global-flag", "flag": story_effects.bare(fields["flag"]), "days": days})
        elif key == "clear_variable" and isinstance(raw, str):
            ops.append({"op": "clear-flag", "flag": story_effects.bare(raw)})
        elif key == "set_country_flag" and isinstance(raw, str):
            ops.append(story({"op": "flag", "flag": story_effects.bare(raw)}))
        elif key == "remove_country_flag" and isinstance(raw, str):
            ops.append({"op": "clear-flag", "flag": story_effects.bare(raw)})
        else:
            found = story_effects.leaf_ops(key, raw, "country", {"table": TABLE, "row": ctx["row"], "depth": 0, "seen": frozenset()})
            if found:
                ops += [story(op) for op in found]
            elif key not in story_effects.SILENT and key not in ("inline_script", "exile_leader_as", "freeze_leader_age"):
                report.unmapped_modifier(TABLE, ctx["row"], f"effect:{key}")
    return ops


def option_rows(entries: Any, event: str, ctx: dict[str, Any]) -> list[dict[str, Any]]:
    rows = []
    for key, raw in source.pairs(entries):
        if key != "option" or not isinstance(raw, list):
            continue
        fields = source.named(raw)
        chance = fields.get("ai_chance")
        rows.append({
            "when": predicate(fields["trigger"], event, "option trigger") if isinstance(fields.get("trigger"), list) else triggers.TRUE,
            "allow": predicate(fields["allow"], event, "option allow") if isinstance(fields.get("allow"), list) else triggers.TRUE,
            "chance": weight_of(chance, event, 1) if isinstance(chance, list) else {"base": 1, "modifiers": []},
            "ops": compile_ops(raw, ctx),
        })
    return rows


def event_row(event: str) -> dict[str, Any]:
    entries = story_effects.event_entries(event)
    ctx = {"row": event, "seen": frozenset({event})}
    fields = source.named(entries)
    immediate = [item[1] for item in entries if item[0] == "immediate" and isinstance(item[1], list)]
    return {
        "id": event.removeprefix("shroud."),
        "trigger": predicate(fields["trigger"], event, "trigger") if isinstance(fields.get("trigger"), list) else triggers.TRUE,
        "weight": weight_of(fields.get("weight_multiplier"), event, 1),
        "immediate": [op for block in immediate for op in compile_ops(block, ctx)],
        "options": option_rows(entries, event, ctx),
    }


def refusal(event: str, index: int) -> list[dict[str, Any]]:
    entries = story_effects.event_entries(event)
    ctx = {"row": event, "seen": frozenset({event})}
    options = [raw for key, raw in source.pairs(entries) if key == "option" and isinstance(raw, list)]
    kept = list(options[index])
    cleaned = [(key, value) for key, value in kept if not (key == "hidden_effect" and isinstance(value, list))]
    inner = [item for key, value in kept if key == "hidden_effect" and isinstance(value, list) for item in value if item[0] not in ("every_owned_leader", "remove_global_flag")]
    return compile_ops(cleaned + inner, ctx)


def great_refusal() -> list[dict[str, Any]]:
    return refusal(GREAT_EVENT, 2)


def cycle_refusal() -> list[dict[str, Any]]:
    return refusal(CYCLE_EVENT, 1)


def broken_covenant() -> list[dict[str, Any]]:
    return [story(op) for op in story_effects.modifier_ops([("modifier", "covenant_broken_modifier"), ("days", str(BROKEN_YEARS * 360))], "country", {"table": TABLE, "row": "shroud.11120"})]


def minor_end() -> dict[str, list[dict[str, Any]]]:
    import tables_shroud

    found: dict[str, list[dict[str, Any]]] = {}
    for event, body in tables_relics_events.events().items():
        match = re.search(r"patron\s*=\s*(\w+)\s+state\s*=\s*completed", body)
        if not event.startswith("shroud.4") or match is None or match.group(1) not in tables_shroud.MINOR_KEYS:
            continue
        found[tables_shroud.PATRON_IDS[match.group(1)]] = reply_ops(event, {"row": event, "seen": frozenset()})
    return found


def pool(action: str = ON_ACTION) -> list[tuple[str, float]]:
    text = tables_relics_events.strip_comments((source.INSTALL / ON_ACTIONS).read_text(encoding="utf-8-sig", errors="ignore"))
    body = dict(tables_relics_events.top_blocks(text))[action]
    return [(match.group(2), float(match.group(1))) for match in re.finditer(r"(\d+)\s*=\s*([a-z_]+\.\d+)", body)]


def all_flags(events: list[str]) -> set[str]:
    found: set[str] = set()
    for event in events:
        found |= scoped_flags(event)
    return found


def extract_delve() -> dict[str, Any]:
    entries = [(event, weight) for event, weight in pool() if event.startswith(("shroud.", FALLBACK_PREFIX)) and weight > 0]
    entered = [(event, weight) for event, weight in pool(ON_DELVE) if event in ON_DELVE_BUILT and weight > 0]
    reachable = set()
    queue = [event for event, _ in entries + entered]
    while queue:
        event = queue.pop()
        if event in reachable:
            continue
        reachable.add(event)
        queue += re.findall(r"event\s*=\s*\{\s*id\s*=\s*([A-Za-z_0-9.]+)", tables_relics_events.events().get(event, ""))
    with leaves(all_flags(sorted(reachable)) | {"has_delved_in_shroud"}):
        rows = [event_row(event) for event, _ in entries + entered]
    stocks = sorted({flag["flag"] for row in rows for flag in walk_flags(row) if flag.get("op") == "flag-compare" and str(flag["flag"]).startswith("shroud:stock:")})
    return {"pool": [{"event": event.removeprefix("shroud."), "weight": weight} for event, weight in entries], "onDelve": [{"event": event.removeprefix("shroud."), "weight": weight} for event, weight in entered], "events": rows, "boons": boon_lists(), "greatRefusal": great_refusal(), "cycleRefusal": cycle_refusal(), "minorEnd": minor_end(), "brokenCovenant": broken_covenant(), "stocks": [name.removeprefix("shroud:stock:") for name in stocks]}


def walk_flags(value: Any) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    if isinstance(value, dict):
        if value.get("op") in ("flag-compare", "has-flag"):
            found.append(value)
        for child in value.values():
            found += walk_flags(child)
    elif isinstance(value, list):
        for child in value:
            found += walk_flags(child)
    return found
