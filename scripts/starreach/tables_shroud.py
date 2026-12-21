from __future__ import annotations

from typing import Any

import modifiers
import report
import source
import tables_policies
import triggers
import tables_shroud_events
import tables_technology

TABLE = "shroud"
PATRON_FILE = "common/patrons/patron_types.txt"
FIRST_CONTACT_SCRIPT = "common/inline_scripts/shroud/patron_first_contact_special_project.txt"
DEED_FILE = "common/patrons/deeds/00_deeds.txt"
CALLING_FILE = "common/patrons/callings/00_callings.txt"
VARIABLE_FILE = "common/scripted_variables/09_scripted_variables_shroud.txt"
SITUATION_FILE = "common/situations/13_shroud_situations.txt"
SOURCE = "common/patrons/patron_types.txt, deeds/00_deeds.txt, callings/00_callings.txt, common/scripted_variables/09_scripted_variables_shroud.txt, defines/00_defines.txt (NGameplay PATRON lines 1677-1720)"
CARDINAL = {
    "the_eater_of_worlds": ("eater", "tech_covenant_eater"),
    "the_cradle_of_souls": ("cradle", "tech_covenant_cradle"),
    "the_instrument_of_desire": ("instrument", "tech_covenant_instrument"),
    "the_composer_of_strands": ("composer", "tech_covenant_composer"),
}
PATRON_IDS = {
    **{key: value[0] for key, value in CARDINAL.items()},
    "whisperers_in_the_void": "whisperers",
    "end_of_the_cycle": "end-of-the-cycle",
    "the_animator_of_clay": "animator-of-clay",
    "the_outsider": "outsider",
    "the_endless_tide": "endless-tide",
    "the_pale_mountain": "pale-mountain",
    "the_golden_dream": "golden-dream",
    "the_hollow_point": "hollow-point",
    "the_vacant_throne": "vacant-throne",
    "the_black_river": "black-river",
}
MINOR_KEYS = {key for key in PATRON_IDS if key not in CARDINAL and key not in ("whisperers_in_the_void", "end_of_the_cycle")}
UNBUILT_ACCORDS = {  # accords whose whole effect is outside the model: left out rather than charging for nothing
    "eater:doom": "spawn_eater_fleet_effect creates a balanced fleet of the event designs NAME_Tooth_Eater, Fang and Tusk (global_ship_designs/event_ship_designs_shroud.txt), which the model has no ship classes for",
}
AURA_ACCORDS = {  # accords whose effect is native code in shroud/auras (events/shroud_events.txt 4810, 4830, 4870, 4880)
    "eater:digest": "digest",
    "cradle:favor": "favor",
    "composer:generation": "generation",
    "whisperers:foresight": "foresight",
    "whisperers:hindsight": "hindsight",  # M46g: events/shroud_events.txt 4890
    "composer:transformation": "transformation",  # M46g: events/shroud_events.txt 4860, 4862
}
NATIVE_POSSIBLE = {  # M46g: the `possible` blocks are planet searches (patron_types.txt:757-770, 970-990 can_be_chosen_for_hindsight_any); SHROUD_FLAGS.refresh raises the flag from SHROUD_ACCORDS
    "whisperers:hindsight": "shroud:hindsight-target",
    "composer:transformation": "shroud:transformation-target",
}
IGNORED_KEYS = {"potential", "custom_tooltip", "show_only_custom_tooltip", "modifier"}
CONSTANT_VARIABLES = {
    "breachCooldownDays": "breach_cooldown_days",
    "maxAttunement": "max_attunement",
    "confirmationDays": "covenant_confirmation_time_days",
    "callingTier1": "calling_attunement_tier1",
    "callingTier2": "calling_attunement_tier2",
    "callingTier3": "calling_attunement_tier3",
    "breachStage1End": "breach_shroud_stage_1_end",
    "breachStage2End": "breach_shroud_stage_2_end",
    "breachEnd": "breach_shroud_end_value",
    "aiBonusAttunement": "ai_bonus_attunement",
    "contactEmbrace": "delve_attunement_smallest",
    "contactRejectCap": "attunement_first_accord_anti",
    "sealAuraDecrease": "shroud_seal_decrease",
    "suppressorAuraDecrease": "building_psionic_suppressor_decrease",
    "replaceAttunement": "attunement_first_accord",
    "cycleStage1End": "end_of_the_cycle_stage_1_end",
    "cycleStage2End": "end_of_the_cycle_stage_2_end",
    "cycleStage3End": "end_of_the_cycle_stage_3_end",
}
COST_RESOURCES = {"sr_zro": "void-ore", "energy": "energy"}
ENVOY_LOCK_DAYS = 360  # localisation/english/shroud_l_english.yml:3151 "an envoy cannot be reassigned for 360 days"
GREAT_ROLL_PER_YEAR = 3  # common/script_values/07_script_values_shroud.txt:807-813 calc_greater_patron_roll_chance: mid_game_years_passed x 3 + 1, min 1, max 100 (percent, monthly via on_monthly_pulse_country shroud.11000)
GREAT_ROLL_BASE = 1
GREAT_ROLL_MAX = 100
GREAT_WHISPERERS_WEIGHT = 95  # events/shroud_events.txt:17883-17911 shroud.11001 random_list
GREAT_EOTC_WEIGHT = 5
BREACH_MONTHLY_BASE = 5
BREACH_APPROACH_NOTHING_FACTOR = 0.75
BREACH_TRADITION_MULT = 1.05
BREACH_TRADITIONS = ("psionics-shroud-telekinesis", "psionics-shroud-clairvoyance", "psionics-shroud-psychometry")
PSI_CORPS_STAGE = 2
GREAT_AWAKENING_STAGE = 3
COVENANT_DISTANCE_DEFINE = "PATRON_COVENANT_DISTANCE"
ACCORD_DISTANCES_DEFINE = "CARDINAL_PATRON_PASSIVE_ACCORD_DISTANCES"
DEEDS_PER_PATRON_DEFINE = "DEEDS_COUNT_PER_PATRON"
REFRESH_DEFINE = "CALLINGS_REFRESH_COOLDOWN_DAYS"


def mapped_block(raw: Any, row: str) -> list[dict[str, Any]]:
    inner = source.named(raw).get("modifier")
    pairs = source.pairs(inner) if inner is not None else [item for item in source.pairs(raw) if item[0] not in IGNORED_KEYS]
    return modifiers.map_modifiers(pairs, TABLE, row)


def triggered_rows(block: Any, row: str) -> list[dict[str, Any]]:
    rows = []
    for key, raw in source.pairs(block):
        if key != "triggered_modifier":
            continue
        entries = mapped_block(raw, row)
        if not entries:
            continue
        potential = source.named(raw).get("potential")
        when = tables_policies.compiled(potential, TABLE, row, "potential") if potential is not None else {"op": "const", "value": True}
        if when is None:
            continue
        rows.append({"when": when, "modifiers": entries})
    return rows


def unwrapped(block: Any) -> Any:
    if not isinstance(block, list):
        return block
    found: list[Any] = []
    for item in block:
        if isinstance(item, tuple) and item[0] == "custom_tooltip" and isinstance(item[1], list):
            found += [inner for inner in unwrapped(item[1]) if not (isinstance(inner, tuple) and inner[0] == "fail_text")]
        elif isinstance(item, tuple) and item[0] == "if" and isinstance(item[1], list) and not any(isinstance(other, tuple) and other[0] == "else" for other in block):  # M46g: patron_types.txt:1274-1292 if = { limit = { A } B } with no else is A implies B
            body = unwrapped(item[1])
            limit = next(inner[1] for inner in body if isinstance(inner, tuple) and inner[0] == "limit")
            rest = [inner for inner in body if not (isinstance(inner, tuple) and inner[0] == "limit")]
            found.append(("OR", [("NOT", [("AND", limit)]), ("AND", rest)]))
        elif isinstance(item, tuple):
            found.append((item[0], unwrapped(item[1])))
        else:
            found.append(item)
    return found


def accord_rows(block: Any, kind: str, row: str) -> list[dict[str, Any]]:
    rows = []
    for key, raw in source.pairs(block):
        if key != kind:
            continue
        fields = source.named(raw)
        accord = {"id": str(fields["name"]).lower().removeprefix("accord_").replace("_", "-"), "modifiers": triggered_rows(raw, f"{row}:{fields['name']}")}
        if kind == "active_accord":
            cost = source.named(source.named(fields.get("activation_cost", [])).get("cost", []))
            accord["cooldown"] = source.scalar(fields.get("cooldown", 0))
            accord["firstCooldown"] = source.scalar(fields.get("first_cooldown", 0))
            accord["costs"] = [{"resource": COST_RESOURCES[name], "amount": source.scalar(amount)} for name, amount in cost.items() if name in COST_RESOURCES]
            ctx = {"row": f"{row}:{fields['name']}", "seen": frozenset()}
            native = AURA_ACCORDS.get(f"{row}:{accord['id']}")
            with tables_shroud_events.leaves(set()):
                native_flag = NATIVE_POSSIBLE.get(f"{row}:{accord['id']}")
                accord["possible"] = {"op": "has-flag", "value": native_flag} if native_flag is not None else tables_shroud_events.predicate(unwrapped(fields.get("possible", [])), ctx["row"], "possible")
                accord["ai"] = tables_shroud_events.predicate(fields.get("ai_will_do", []), ctx["row"], "ai_will_do")
                accord["ops"] = [{"op": "aura", "effect": native}] if native is not None else tables_shroud_events.compile_ops(fields.get("effect", []), ctx)
            reason = UNBUILT_ACCORDS.get(f"{row}:{accord['id']}")
            if reason is not None:
                report.drop_row(TABLE, f"{row}:{fields['name']}", "effect", reason)
                accord["possible"] = triggers.FALSE
        rows.append(accord)
    return rows


def patron_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(PATRON_FILE):
        if key not in PATRON_IDS or not isinstance(block, list):
            continue
        fields = source.named(block)
        position = source.named(fields["position"])
        patron = PATRON_IDS[key]
        rows.append({
            "id": patron,
            "category": str(fields["category"]).removesuffix("_patron"),
            "x": source.scalar(position["x"]),
            "y": source.scalar(position["y"]),
            "confirmTech": tables_technology.tech_id(CARDINAL[key][1]) if key in CARDINAL else "",
            "deeds": deed_ids(fields.get("deeds", [])),
            "callings": [name.removeprefix("calling_").replace("_", "-") for name in bare(fields.get("callings", []))],
            "covenant": triggered_rows(fields["covenant"], f"{patron}:covenant") if "covenant" in fields else [],
            "passive": accord_rows(block, "passive_accord", patron),
            "active": accord_rows(block, "active_accord", patron),
        })
    return rows


def bare(block: Any) -> list[str]:
    return [item for item in block if isinstance(item, str)] if isinstance(block, list) else []


def deed_ids(block: Any) -> list[str]:
    return [name.removeprefix("deed_").replace("_", "-") for name in bare(block)]


def deed_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(DEED_FILE):
        if not isinstance(block, list) or not key.startswith("deed_"):
            continue
        fields = source.named(block)
        counter = source.pairs(fields["counter"])[0]
        potential = tables_policies.compiled(fields["potential"], TABLE, key, "potential") if "potential" in fields else {"op": "const", "value": True}
        if potential is None:
            continue
        rows.append({
            "id": key.removeprefix("deed_").replace("_", "-"),
            "attunement": source.scalar(fields["attunement"]),
            "objective": counter[0].removeprefix("po_").replace("_", "-"),
            "max": source.scalar(source.named(counter[1])["max"]),
            "potential": potential,
        })
    return rows


def calling_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(CALLING_FILE):
        if not isinstance(block, list) or not key.startswith("calling_"):
            continue
        fields = source.named(block)
        potential = tables_policies.compiled(fields["potential"], TABLE, key, "potential") if "potential" in fields else {"op": "const", "value": True}
        if potential is None:
            continue
        tiers = []
        for tier_key, raw in source.pairs(block):
            if tier_key != "tier":
                continue
            tier = source.named(raw)
            counter = source.pairs(tier["counter"])[0] if "counter" in tier else None
            war = "trigger" in tier and source.named(tier["trigger"]).get("has_country_flag") == "entered_war_as_attacker"
            tiers.append({
                "attunement": source.scalar(tier["attunement"]),
                "objective": counter[0].removeprefix("po_").replace("_", "-") if counter else ("declare-war" if war else ""),
                "max": source.scalar(source.named(counter[1])["max"]) if counter else (1 if war else 0),
            })
        rows.append({
            "id": key.removeprefix("calling_").replace("_", "-"),
            "firstTier": source.scalar(fields.get("first_tier", 1)),
            "potential": potential,
            "tiers": tiers,
        })
    return rows


def constants() -> dict[str, Any]:
    result: dict[str, Any] = {name: source.file_variable(VARIABLE_FILE, variable) for name, variable in CONSTANT_VARIABLES.items()}
    result["delveCooldownDays"] = result.pop("breachCooldownDays")
    distances = source.define(ACCORD_DISTANCES_DEFINE)
    result["accordDistances"] = [float(item) for item in distances] if isinstance(distances, list) else distances
    result["covenantDistance"] = source.define(COVENANT_DISTANCE_DEFINE)
    result["deedsPerPatron"] = source.define(DEEDS_PER_PATRON_DEFINE)
    result["callingRefreshDays"] = source.define(REFRESH_DEFINE)
    result["greatPatronRadius"] = source.define("GREAT_PATRON_RADIUS")
    result["minorEncounterDistance"] = source.define("MINOR_PATRON_ENCOUNTER_DISTANCE")
    result["minorDelveChance"] = source.define("MINOR_PATRON_DELVE_ENCOUNTER_CHANCE")
    result["firstContactCost"] = first_contact_cost()
    result["envoyAttunement"] = source.define("MONTHLY_PATRON_ATTUNEMENT_VALUE_PER_ENVOY")
    result["envoyLockDays"] = ENVOY_LOCK_DAYS
    result["greatRollPerYear"] = GREAT_ROLL_PER_YEAR
    result["greatRollBase"] = GREAT_ROLL_BASE
    result["greatRollMax"] = GREAT_ROLL_MAX
    result["greatWhisperersWeight"] = GREAT_WHISPERERS_WEIGHT
    result["greatEndOfCycleWeight"] = GREAT_EOTC_WEIGHT
    result["breachMonthlyBase"] = BREACH_MONTHLY_BASE
    result["breachNothingFactor"] = BREACH_APPROACH_NOTHING_FACTOR
    result["breachTraditionMult"] = BREACH_TRADITION_MULT
    result["breachTraditions"] = list(BREACH_TRADITIONS)
    result["breachPsiCorpsStage"] = PSI_CORPS_STAGE
    result["breachAwakeningStage"] = GREAT_AWAKENING_STAGE
    return result


def first_contact_cost() -> float:
    for key, value in source.parse_raw(FIRST_CONTACT_SCRIPT):
        if key == "cost":
            return float(value)
    raise SystemExit("first contact project script has no cost")


def extract_shroud() -> dict[str, Any]:
    return {"patrons": patron_rows(), "deeds": deed_rows(), "callings": calling_rows(), "delve": tables_shroud_events.extract_delve(), "constants": [constants()]}
