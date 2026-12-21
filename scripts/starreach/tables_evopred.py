from __future__ import annotations

import re
from typing import Any

import clausewitz as cw
import modifiers
import renames
import source
import tables_situations_m26 as m26
import triggers

SITUATION_FILE = "common/situations/12_biogenesis_situations.txt"
TRIGGER_FILE = "common/scripted_triggers/00_scripted_triggers.txt"
VARIABLE_FILE = "common/scripted_variables/00_scripted_variables.txt"
TERM_FILE = "common/agreement_term_values/00_agreement_term_values.txt"
TRAIT_TRIGGER_FILE = "common/scripted_triggers/05_scripted_triggers_traits.txt"
VALUES_FILE = "common/script_values/06_script_values_biogenesis.txt"
EFFECTS_FILE = "common/scripted_effects/biogenesis_effects.txt"
TERRAFORM_FILE = "common/terraform/02_special_terraform_links.txt"
ORIGIN_EVENT_FILE = "events/biogenesis_origin_events.txt"
APEX_TRAIT_FILE = "common/traits/15_biogenesis_leader_traits.txt"
APEX_FLAG = re.compile(r"defeated_([a-z]+)_evopred")
APEX_RESOURCE_JOBS = {"country_food_produces_mult": ("job-output:farmer", 1), "country_trade_produces_mult": ("trade-output", 1)}  # the convention of modifiers.py:278-279, 374: a country resource multiplier rides the matching job
BLOCKER_FILE = "common/deposits/01_blocker_deposits.txt"
SPECIES_TYPES = ("humanoid", "mammalian", "reptilian", "avian", "arthropoid", "molluscoid", "fungoid", "plantoid", "lithoid", "necroid", "aquatic", "toxoid", "psionic", "infernal")
APPROACHES = ("consume", "incorporate", "synthesize")
AMOUNTS = ("small", "medium", "large")
YEAR_DAYS = 360  # years = N in event scripts counts 360-day years (the model's PROGRESSION.DAYS_PER_YEAR)
PROGRESS = re.compile(r"give_evolutionary_predator_situation_progress', \[\('PROGRESS', '([0-9.]+)'")


def entries(block: Any, key: str) -> list[Any]:
    return [value for name, value in block if name == key]


def flag_multiplier(block: Any, flag: str) -> float:
    for body in entries(block, "modifier"):
        if ("has_country_flag", flag) in body:
            return float(source.named(body)["mult"])
    raise SystemExit(f"multiplier for {flag} missing in {VALUES_FILE}")


def authority_multiplier(block: Any, *needed: str) -> float:
    for body in entries(block, "modifier"):
        names = {name for name, _ in body}
        if all(key in names for key in needed) and "mult" in names:
            return float(source.named(body)["mult"])
    raise SystemExit(f"multiplier for {needed} missing in {VALUES_FILE}")


def trigger_mult(block: Any, trigger: str, contains: str = "") -> float:
    for body in entries(block, "complex_trigger_modifier"):
        pairs = source.named(body)
        if pairs.get("trigger") == trigger and contains in str(pairs.get("parameters")):
            return float(pairs.get("mult", 1))
    raise SystemExit(f"{trigger} {contains} missing in {VALUES_FILE}")


def last_number(block: Any, key: str) -> float:
    return float([value for name, value in block if name == key and not any(char.isalpha() for char in str(value))][-1])


def blockers() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(BLOCKER_FILE):
        if not isinstance(key, str) or not key.startswith("d_") or not isinstance(block, list):
            continue
        found = PROGRESS.findall(str(block))
        if found:
            rows.append({"id": renames.generic(key), "progress": float(found[0])})
    return rows


def choices() -> list[dict[str, Any]]:
    effect = source.named(source.parse(EFFECTS_FILE))["generate_evolutionary_predator_choices"]
    rows = []
    for name, body in source.named(effect)["random_list"]:
        flag = str(source.named(body)["set_country_flag"])
        bonus = 0.0
        for item in entries(body, "modifier"):
            if "add" in dict(item) and ("consumed_" in str(item) or flag == "leviathan_evo_pred"):
                bonus = float(dict(item)["add"])
        rows.append({"id": flag, "weight": float(name), "dnaBonus": bonus, "dna": next((kind for kind in (*SPECIES_TYPES, "plasmic") if flag == f"{kind}_evopred"), "")})
    return rows


def natural_classes() -> list[str]:
    trigger = source.named(source.parse(TRIGGER_FILE))["habitable_planet_not_urban"]
    names = [value for name, body in trigger if name == "OR" for key, value in body if key == "is_planet_class"]
    return sorted({renames.planet_class(name) for name in names if renames.planet_class(name)})


def advanced_traditions() -> list[str]:
    trigger = source.named(source.parse(TRAIT_TRIGGER_FILE))["owner_can_do_advanced_gene_modding"]
    return sorted(renames.generic(value) for name, body in trigger if name == "owner" for kind, items in body if kind == "OR" for key, value in items if key == "has_tradition")


def consume_allowed() -> dict[str, Any]:
    predicate, unknown = triggers.compile_condition(source.named(source.parse(TRIGGER_FILE))["can_have_slaves"])
    if predicate is None:
        raise SystemExit(f"can_have_slaves needs {unknown}")
    return predicate


def without_fallen_flags(entries: Any) -> Any:
    kept = []
    for item in entries:
        name, value = item
        if name == "has_country_flag" and str(value).startswith("genetic_ascension_stage_3_"):  # raised only on fallen empires (fallen_empire_scripted_effects.txt:1827, 1861)
            continue
        kept.append(cw.Entry(name, without_fallen_flags(value) if isinstance(value, list) else value, getattr(item, "op", "=")))
    return kept


def can_harvest() -> dict[str, Any]:
    with m26.leaves():
        predicate, unknown = triggers.compile_condition(without_fallen_flags(source.named(source.parse(TRAIT_TRIGGER_FILE))["can_harvest_dna"]))
    if predicate is None:
        raise SystemExit(f"can_harvest_dna needs {unknown}")
    return predicate


def apex() -> list[dict[str, Any]]:
    trait = source.named(source.parse(APEX_TRAIT_FILE))["trait_ruler_apex_predator"]
    rows = []
    for name, body in trait:
        flag = APEX_FLAG.search(str(body))
        if name == "triggered_councilor_modifier" and flag is not None:
            kind = flag.group(1)
            rows.append({"id": kind, "modifiers": modifiers.map_modifiers([item for item in body if item[0] != "potential"], "evopred", f"apex-{kind}", APEX_RESOURCE_JOBS)})
    return rows


def hive_links() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(TERRAFORM_FILE):
        fields = source.named(block) if key == "terraform_link" and isinstance(block, list) else {}
        if fields.get("to") == "pc_hive" and "origin_evolutionary_predators" in str(fields.get("potential", [])):
            rows.append({"from": renames.planet_class(str(fields["from"])), "days": source.scalar(fields["duration"])})
    return sorted(rows, key=lambda row: row["from"])


def hive_period() -> float:
    for key, block in source.parse(ORIGIN_EVENT_FILE):
        if key == "country_event" and source.named(block).get("id") == "bio.1105":
            repeat = [value for name, value in source.named(source.named(block)["immediate"]).items() if name == "country_event"][0]
            return source.scalar(source.named(repeat)["years"]) * YEAR_DAYS
    raise SystemExit("bio.1105 repeat missing")


def research_reward(tier: int) -> dict[str, float]:
    text = (source.INSTALL / VARIABLE_FILE).read_text(encoding="utf-8-sig")
    return {part: float(re.search(rf"@tier{tier}research{name}\s*=\s*([0-9.]+)", text).group(1)) for part, name in (("mult", "reward"), ("min", "min"), ("max", "max"))}


def tithe() -> Any:
    return source.named(source.named(source.parse(TERM_FILE))["subject_gives_evopred_dna"])


def extract_evopred() -> dict[str, Any]:
    situation = source.named(source.named(source.parse(SITUATION_FILE))["evolutionary_predators_situation"])
    end = source.named(source.named(source.named(situation["stages"])["stage_1"])["end"])
    values = source.named(source.parse(VALUES_FILE))
    planets, purge, species, council = (values[f"num_evolutionary_predators_{name}"] for name in ("planets", "purge", "species", "council"))
    subjects, megacorp = values["num_evolutionary_predators_subjects"], values["num_evolutionary_predators_megacorp"]
    tail = [source.named(body) for name, body in situation["monthly_progress"] if name == "modifier"][-2:]
    amounts = {name: last_number(values[f"evopred_{name}_progress"], "mult") for name in AMOUNTS}
    return {
        "constants": [
            {
                "stageBase": float(end["base"]),
                "choiceCount": 3,
                "freshWeight": trigger_mult(planets, "count_owned_planet", "fresh_biosphere"),
                "exhaustedWeight": 1,
                "incorporateMult": flag_multiplier(planets, "evolutionary_predators_incorporate"),
                "purgePerJob": last_number(purge, "mult"),
                "purgePerPop": trigger_mult(purge, "count_owned_pop_amount"),
                "consumeMult": flag_multiplier(purge, "evolutionary_predators_consume"),
                "hiveMutationMult": authority_multiplier(purge, "is_mutation_authority", "is_hive_empire"),
                "speciesWeight": trigger_mult(species, "count_owned_species"),
                "synthesizeMult": flag_multiplier(species, "evolutionary_predators_synthesize"),
                "democraticMutationMult": authority_multiplier(species, "is_democratic_authority", "is_mutation_authority"),
                "councilWeight": trigger_mult(council, "count_owned_leader"),
                "subjectWeight": trigger_mult(subjects, "count_subject"),
                "megacorpWeight": trigger_mult(megacorp, "count_relation"),
                "megacorpMutationMult": authority_multiplier(megacorp, "is_mutation_authority"),
                "titheLoyalty": source.scalar(tithe()["loyalty_change"]),
                "titheMonthlyLoyalty": source.scalar(source.named(tithe()["target_modifier"])["monthly_loyalty"]),
                "agendaMult": float(tail[0]["mult"]),
                "traditionMult": float(tail[1]["mult"]),
                "fruitDaysPerSize": 360,
                "smallShare": amounts["small"],
                "mediumShare": amounts["medium"],
                "largeShare": amounts["large"],
            }
        ],
        "blockers": sorted(blockers(), key=lambda row: row["id"]),
        "choices": choices(),
        "tier3Research": research_reward(3),
        "tier4Research": research_reward(4),
        "consumeAllowed": consume_allowed(),
        "canHarvest": can_harvest(),
        "apex": apex(),
        "hiveLinks": hive_links(),
        "hivePeriod": hive_period(),
        "naturalClasses": natural_classes(),
        "advancedTraditions": advanced_traditions(),
        "speciesTypes": list(SPECIES_TYPES),
        "approaches": list(APPROACHES),
    }
