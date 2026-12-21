from __future__ import annotations

import re
from typing import Any

import modifiers
import output
import renames
import report
import source
import triggers
import weights

ETHIC_FILE = "common/ethics/00_ethics.txt"
AUTHORITY_FILE = "common/governments/authorities/00_authorities.txt"
CIVIC_FILES = (
    "common/governments/civics/00_civics.txt",
    "common/governments/civics/02_gestalt_civics.txt",
    "common/governments/civics/03_corporate_civics.txt",
)
ORIGIN_FILE = "common/governments/civics/00_origins.txt"
SOVEREIGN_FILE = "common/governments/civics/01_special_civics.txt"
SOVEREIGN_CIVICS = ("civic_galactic_sovereign", "civic_galactic_sovereign_megacorp", "civic_psionic_sovereign")
GOVERNMENT_DEFINES = ("MIN_ETHIC_POINTS", "GOVERNMENT_CIVIC_POINTS_BASE")
ETHIC_AXES = {"col": "power", "xen": "outlook", "mil": "force", "spi": "belief", "hive": "gestalt"}
EMPIRE_KINDS = {"auth_hive_mind": "hive", "auth_machine_intelligence": "machine", "auth_corporate": "megacorp"}
SCRIPTED_CIVICS = (
    "civic_empire_in_decline",
    "civic_lethargic_leadership",
    "civic_custodian_directives",
    "civic_machine_remnants",
    "civic_revanchist_fervor",
    "civic_ancient_caches_of_technology",
    "civic_anarcho_tribalism",
    "civic_great_khans_vision",
)  # only create_country and change_government give these; their country types are never player empires
KEPT_WITHOUT_MODIFIER = {"civic_machine_assimilator"}
WEIGHT_VARIABLES = ("civic_default_random_weight", "civic_uncommon_random_weight", "civic_rare_random_weight")


def ethic_row(key: str, block: Any) -> dict[str, Any] | None:
    row_id = renames.ethic_id(key)
    if row_id is None:
        report.exclude_row("ethics", key, "absolute tier")
        return None
    fields = source.named(block)
    return {
        "id": row_id,
        "cost": source.scalar(fields["cost"]),
        "axis": ETHIC_AXES[fields["category"]],
        "fanatic": key.startswith("ethic_fanatic_"),
        "weight": weights.compile_weight(fields.get("random_weight", "0"), "ethics"),
        "modifiers": modifiers.map_modifiers(fields.get("country_modifier", []), "ethics", row_id),
    }


def extract_ethics() -> dict[str, Any]:
    rows = [row for key, block in source.parse(ETHIC_FILE) if key.startswith("ethic_") and (row := ethic_row(key, block))]
    constants = {output.camel("MIN_ETHIC_POINTS"): source.define("MIN_ETHIC_POINTS")}
    return {"ethics": output.sorted_rows(rows), "constants": [constants]}


def authority_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = renames.AUTHORITIES.get(key)
    if row_id is None:
        report.exclude_row("authorities", key, "potential is false (not a regular country type)")
        return None
    possible = weights.compile_row_condition(fields.get("possible", []), "authorities", row_id, "possible")
    potential = weights.compile_row_condition(fields.get("potential", []), "authorities", row_id, "potential")
    if possible is None or potential is None:
        return None
    row: dict[str, Any] = {
        "id": row_id,
        "kind": EMPIRE_KINDS.get(key, "regular"),
        "hasHeir": fields.get("has_heir") == "yes",
        "reElectionAllowed": fields.get("re_election_allowed") == "yes",
        "electionType": fields.get("election_type", "none"),
        "maxElectionCandidates": source.scalar(fields.get("max_election_candidates", -1)),  # M51f 00_authorities.txt:318,1743
        "possible": triggers.conjunction([potential, possible]),
        "weight": weights.compile_weight(fields.get("random_weight", "0"), "authorities"),
        "modifiers": modifiers.map_modifiers(fields.get("country_modifier", []), "authorities", row_id),
    }
    if "election_term_years" in fields:
        row["electionTermYears"] = source.scalar(fields["election_term_years"])
    return row


def extract_authorities() -> dict[str, Any]:
    rows = [row for key, block in source.parse(AUTHORITY_FILE) if key.startswith("auth_") and (row := authority_row(key, block))]
    return {"authorities": output.sorted_rows(rows)}


STATIC_OPS = {
    "const", "and", "or", "not", "has-ethic", "has-authority", "has-civic", "has-origin", "species-archetype", "species-class", "gestalt",
    "machine-empire", "hive-empire", "megacorp", "regular-empire", "nomadic",  # M37
}
TRIGGERED_NOISE = {
    "potential", "mult", "fix_key", "should_mult_desc", "show_if_trigger_false", "show_trigger_if_false",
    "trigger_false_key_override", "trigger_true_key_override", "custom_tooltip", "description",
}
GATE_CANDIDATES: list[tuple[str, dict[str, Any], str]] = []
CIVIC_KEYS: dict[str, str] = {}
LATER_TARGETS = {
    "war_goals": "M51", "casus_belli": "M51", "diplomatic_actions": "M51", "agreement_term_values": "M51", "resolutions": "M51",
    "federation_types": "M51", "federation_laws": "M51", "bombardment_stances": "M51", "ai_espionage": "M51",
    "espionage_operation_types": "M51", "pop_faction_types": "M51", "council_agendas": "M51", "patrons": "M46", "patrons/deeds": "M46",
    "situations": "M22", "first_contact": "M23", "solar_system_initializers": "M24", "megastructures": "M47", "starbase_modules": "M21",
    "starbase_buildings": "M21", "ship_sizes": "M53", "component_templates": "M53", "ascension_perks": "M53", "missions/missions": "M53",
    "country_focus/focus_cards": "M28", "country_focus/card_categories": "M28", "deposits": "M50", "terraform": "M50", "special_projects": "M29",
    "relics": "M29", "archaeological_site_types": "M29", "edicts": "M50", "decisions": "M50", "game_rules": "M20c", "start_screen_messages": "M20c",
}
ALTERNATES: dict[str, set[str]] = {}
NOISE_DIRECTORIES = {"scripted_triggers", "scripted_loc", "scripted_modifiers", "game_concepts", "graphical_culture", "diplo_phrases", "opinion_modifiers", "on_actions"}
GATE_OPS = ("has-civic", "has-valid-civic")
WEIGHT_FIELDS = {"weight", "aiWeight", "chance"}


CAUSE_PHRASES = {
    "has_force_of_will_dlc": "needs the Willpower DLC (out of scope)",
    "has_astral_planes_dlc": "needs the Astral Planes DLC (out of scope)",
    "has_cosmic_storms_dlc": "needs the Cosmic Storms DLC (out of scope)",
    "is_nomadic": "needs a nomadic empire (not built)",
    "species_class": "needs a species class no random empire has (non-randomized or out-of-scope DLC class)",
    "graphical_culture": "needs a ship graphical culture (not modelled)",
}
LEGACY_PHRASE = "is the legacy variant that exists only without the Megacorp DLC"


def never_true(block: Any) -> list[str]:
    causes = []
    with triggers.government_dlcs():
        for item in source.pairs(block):
            predicate, _ = triggers.compile_condition([item])
            if predicate is not None and triggers.is_const(predicate, False):
                causes.append(CAUSE_PHRASES.get(item[0], LEGACY_PHRASE if item[0] == "NOT" else f"`{item[0]}` is never true"))
    return causes


def excluded_reason(fields: dict[str, Any]) -> str:
    for field in ("playable", "potential", "possible"):
        causes = never_true(fields.get(field, []))
        if causes:
            return f"{field} {'; '.join(causes)}"
    return "playable, potential and possible are jointly never true here"


def gate(fields: dict[str, Any], table: str, row_id: str) -> dict[str, Any] | None:
    parts = []
    with triggers.government_dlcs():
        for field in ("playable", "potential", "possible"):
            predicate = weights.compile_row_condition(fields.get(field, []), table, row_id, field)
            if predicate is None:
                return None
            parts.append(predicate)
    condition = triggers.conjunction(parts)
    if triggers.is_const(condition, False):
        report.exclude_row(table, row_id, excluded_reason(fields))
        return None
    return condition


def top_level_blocks(text: str) -> list[tuple[str, str]]:
    text = re.sub(r"#[^\n]*", "", text)
    blocks = []
    for match in re.finditer(r"^([A-Za-z_][\w.]*)\s*=\s*\{", text, flags=re.M):
        depth = 1
        index = match.end()
        while depth and index < len(text):
            depth += (text[index] == "{") - (text[index] == "}")
            index += 1
        blocks.append((match.group(1), text[match.end():index]))
    return blocks


def trigger_civics() -> dict[str, set[str]]:
    bodies = {}
    for path in sorted((source.COMMON / "scripted_triggers").glob("*.txt")):
        bodies.update(top_level_blocks(path.read_text(encoding="utf-8-sig", errors="ignore")))
    naming = {name: set(re.findall(r"civic_\w+", body)) for name, body in bodies.items()}
    pattern = re.compile(r"\b(" + "|".join(sorted(map(re.escape, bodies), key=len, reverse=True)) + r")\b")
    uses = {name: {other for other in pattern.findall(body) if other != name} for name, body in bodies.items()}
    changed = True
    while changed:
        changed = False
        for name in bodies:
            gathered = set().union(*(naming[other] for other in uses[name])) if uses[name] else set()
            if not gathered <= naming[name]:
                naming[name] |= gathered
                changed = True
    return {name: civics for name, civics in naming.items() if civics}


def effect_directories() -> dict[str, set[str]]:
    named_by = trigger_civics()
    pattern = re.compile(r"\b(" + "|".join(sorted(map(re.escape, named_by), key=len, reverse=True)) + r")\b")
    index: dict[str, set[str]] = {}
    for path in sorted(source.COMMON.rglob("*.txt")):
        parts = path.relative_to(source.COMMON).parts
        if parts[:2] == ("governments", "civics") or parts[0] in NOISE_DIRECTORIES:
            continue
        text = path.read_text(encoding="utf-8-sig", errors="ignore")
        found = set(re.findall(r"civic_\w+", text))
        for name in set(pattern.findall(text)):
            found |= named_by[name]
        for token in found:
            index.setdefault(token, set()).add("/".join(parts[:-1]) or parts[-1])
    return index


def merge_modifiers(*lists: list[dict[str, Any]]) -> list[dict[str, Any]]:
    total: dict[str, float] = {}
    for entries in lists:
        for entry in entries:
            total[entry["key"]] = round(total.get(entry["key"], 0) + entry["value"], 6)
    return [{"key": key, "value": value} for key, value in total.items()]


def modifier_entries(block: Any) -> Any:
    return [item for item in source.pairs(block) if item[0] not in TRIGGERED_NOISE]


def conditional_block(when: Any, entries: list[dict[str, Any]], table: str, row_id: str, field: str) -> tuple[dict[str, Any] | None, list[dict[str, Any]]]:
    if not entries:
        return None, []
    with triggers.government_dlcs():
        predicate, unknown = triggers.compile_condition(when)
    if predicate is None:
        report.drop_row(table, row_id, field, unknown or "?")
        return None, []
    if triggers.is_const(predicate, False):
        return None, []
    if triggers.is_const(predicate, True):
        return None, entries
    if not static_predicate(predicate):
        report.drop_row(table, row_id, field, "non-static condition")
        return None, []
    return {"when": predicate, "modifiers": entries}, []


def static_predicate(predicate: dict[str, Any]) -> bool:
    if predicate["op"] in ("and", "or"):
        return all(static_predicate(arg) for arg in predicate["args"])
    if predicate["op"] == "not":
        return static_predicate(predicate["arg"])
    return predicate["op"] in STATIC_OPS


def swapped_modifiers(block: Any, table: str, row_id: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    folded: list[dict[str, Any]] = []
    conditional: list[dict[str, Any]] = []
    for key, value in source.pairs(block):
        if key == "swap_type":
            swap = source.named(value)
            entries = modifiers.map_modifiers(swap.get("modifier", []), table, row_id)
            when = swap.get("trigger", [])
            field = "swap_type"
        elif key == "triggered_country_modifier":
            entries = modifiers.map_modifiers(modifier_entries(value), table, row_id)
            when = source.named(value).get("potential", [])
            field = "triggered_country_modifier"
        elif key == "triggered_planet_modifier":
            report.drop_row(table, row_id, key, "planet scope")
            continue
        else:
            continue
        row, always = conditional_block(when, entries, table, row_id, field)
        if row is not None:
            conditional.append(row)
        folded = merge_modifiers(folded, always)
    return folded, conditional


def civic_row(key: str, block: Any, table: str) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = renames.generic(key)
    condition = gate(fields, table, row_id)
    if condition is None:
        return None
    CIVIC_KEYS[row_id] = key
    alternate = fields.get("alternate_civic_version")
    if isinstance(alternate, str):
        ALTERNATES.setdefault(row_id, set()).add(renames.generic(alternate))
        ALTERNATES.setdefault(renames.generic(alternate), set()).add(row_id)
    folded, conditional = swapped_modifiers(block, table, row_id)
    mapped = merge_modifiers(modifiers.map_modifiers(fields.get("modifier", []), table, row_id), folded)
    row = {
        "id": row_id,
        "cost": source.scalar(fields.get("cost", "1")),
        "possible": condition,
        "weight": weights.compile_weight(fields.get("random_weight", "0"), table),
        "modifiers": mapped,
        "conditional": conditional,
    }
    if not mapped and not conditional and key not in KEPT_WITHOUT_MODIFIER:
        GATE_CANDIDATES.append((table, row, key))
        return None
    return row


def scripted_civic_row(key: str, block: Any) -> dict[str, Any]:
    row_id = renames.generic(key)
    return {
        "id": row_id,
        "cost": source.scalar(source.named(block).get("cost", "1")),
        "possible": {"op": "has-civic", "value": row_id},
        "weight": {"base": 0, "modifiers": []},
        "modifiers": modifiers.map_modifiers(source.named(block).get("modifier", []), "civics", row_id),
        "conditional": [],
    }


def extract_civics() -> dict[str, Any]:
    GATE_CANDIDATES.clear()
    ALTERNATES.clear()
    rows = []
    for path in CIVIC_FILES:
        for key, block in source.parse(path):
            if key.startswith("civic_") and isinstance(block, list):
                row = civic_row(key, block, "civics")
                if row:
                    rows.append(row)
    for key, block in source.parse(SOVEREIGN_FILE):
        if key in SOVEREIGN_CIVICS and isinstance(block, list):
            row = civic_row(key, block, "civics")
            if row:
                rows.append(row)
        if key in SCRIPTED_CIVICS and isinstance(block, list):
            rows.append(scripted_civic_row(key, block))
    constants = {output.camel(name): source.define(name) for name in ("GOVERNMENT_CIVIC_POINTS_BASE",)}
    for name in WEIGHT_VARIABLES:
        constants[output.camel(name)] = source.variable(name)
    return {"civics": output.sorted_rows(rows), "constants": [constants]}


def gating_references(tables: dict[str, dict[str, Any]]) -> dict[str, set[str]]:
    found: dict[str, set[str]] = {}

    def walk(data: Any, table: str, negated: bool) -> None:
        if isinstance(data, list):
            for item in data:
                walk(item, table, negated)
        elif isinstance(data, dict):
            if data.get("op") in GATE_OPS and isinstance(data.get("value"), str):
                if not negated:
                    found.setdefault(data["value"], set()).add(table)
                return
            if data.get("op") == "not":
                walk(data["arg"], table, not negated)
                return
            for key, value in data.items():
                if key not in WEIGHT_FIELDS:
                    walk(value, table, negated)

    for name, data in tables.items():
        if name not in ("civics.json", "origins.json"):
            walk(data, name, False)
    return found


def admit_gate_only(tables: dict[str, dict[str, Any]]) -> None:
    references = gating_references(tables)
    directories = effect_directories()
    rows = tables["civics.json"]["civics"]
    kept = {row["id"] for row in rows}
    pending = list(GATE_CANDIDATES)
    admitted = True
    while admitted:
        admitted = False
        for candidate in list(pending):
            table, row, key = candidate
            if row["id"] in references or ALTERNATES.get(row["id"], set()) & kept:
                rows.append(row)
                kept.add(row["id"])
                pending.remove(candidate)
                admitted = True
    for table, row, key in pending:
        elsewhere = sorted(directories.get(key, set()))
        where = f"; its game content in {', '.join(elsewhere)} is not built" if elsewhere else f"; no other game file names {key}"
        report.exclude_row(table, row["id"], f"no mapped modifier and no built row is gated on it{where}")
    tables["civics.json"]["civics"] = output.sorted_rows(rows)
    for row in rows:
        later = {name: LATER_TARGETS[name] for name in directories.get(CIVIC_KEYS.get(row["id"], ""), set()) if name in LATER_TARGETS}
        if later:
            report.partial_civic(row["id"], "; ".join(f"{name} ({target})" for name, target in sorted(later.items())))
