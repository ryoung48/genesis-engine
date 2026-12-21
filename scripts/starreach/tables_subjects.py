from __future__ import annotations

from typing import Any

import modifiers
import output
import renames
import report
import source

PRESET_FILES = (  # M34: every preset file except 07_agreement_presets_astral_planes.txt (Astral Planes is out of scope)
    "common/agreement_presets/00_agreement_presets.txt",
    "common/agreement_presets/01_agreement_presets_ai_subsidiary.txt",
    "common/agreement_presets/01_agreement_presets_ai_vassal.txt",
    "common/agreement_presets/02_agreement_presets_ai_bulwark.txt",
    "common/agreement_presets/03_agreement_presets_ai_scholarium.txt",
    "common/agreement_presets/04_agreement_presets_ai_prospectorium.txt",
    "common/agreement_presets/05_agreement_presets_subjugation_wars.txt",
    "common/agreement_presets/06_agreement_presets_MSI.txt",
)
TERM_FILE = "common/agreement_term_values/00_agreement_term_values.txt"
SPECIALIST_FILE = "common/specialist_subject_types/00_specialist_subject_types.txt"
PERK_FILE = "common/specialist_subject_perks/00_specialist_subject_perks.txt"
RESOURCE_FILE = "common/agreement_resources/00_agreement_resources.txt"
INTEGRATION_VALUE = "subject_can_be_integrated"
EXCLUDED_PRESETS = {
    "preset_release_sector": "an empty preset applied by the sector-release effect (defines AGREEMENT_PRESET_RELEASE_AS_SECTOR, line 1484), which the model does not have",
    "preset_doctrinal_proxy": "Force of Will content (potential unlock_doctrinal_proxy, ap_force_of_will), which is out of scope",
}
ROOT_GATES = {  # overlord scope (`from`) of each root preset's `potential` in 00_agreement_presets.txt
    "preset_vassal": "regular",  # 88-107: from is not a megacorp or awakened empire
    "preset_tributary": "regular",  # 237-250
    "preset_bulwark": "regular",  # 335-357
    "preset_scholarium": "regular",  # 431-453
    "preset_prospectorium": "regular",  # 533-555
    "preset_protectorate": "regular",  # 605-624: from is_country_type = default
    "preset_subsidiary": "corporate",  # 168-179: from is_megacorp
    "preset_dominion": "awakened",  # 746-752; war_goals/01_fallen_empire_war_goals.txt 207-216 gives it to a spiritualist awakened empire
    "preset_satellite": "awakened",  # 798-804; war goal 223-232, materialist
    "preset_signatory": "awakened",  # 844-850; war goal 187-196, xenophile
    "preset_thrall": "awakened",  # 896-902; war goal 198-207, xenophobe
    "preset_political_client": "awakened",  # 948-954; war goal 234-243, fallen_empire_hive_control flag
    "preset_scion": "scripted",  # 686-700: created by start scripts and the federation casus belli only
    "preset_herald": "scripted",  # 994-1000: fallen_empire_hive_war is excluded from wg_ae_domination (war goal line 164)
    "preset_satrapy": "scripted",  # 1054-1059: M52 awakened marauders
    "preset_relic_satrapy": "scripted",  # 1113-1124: M52 Great Khan
    "preset_nomad_tributary": "scripted",  # 1174-1176: potential = { always = no }
    "preset_nomadic_purger": "scripted",  # 1247-1249: origin_nomadic_purger
}
AWAKENED_ETHICS = {"preset_signatory": "open", "preset_thrall": "insular", "preset_dominion": "devout", "preset_satellite": "rational"}
WEIGHT_ETHICS = {"is_militarist": "martial", "is_pacifist": "peaceful", "is_materialist": "rational", "is_spiritualist": "devout"}
NAVAL_CAPACITY = {"naval_cap_unmodified": "unmodified", "naval_cap_satrapy": "satrapy", "naval_cap_relic_satrapy": "relic-satrapy"}
CEILING_PRESETS = {"preset_protectorate"}
UNBOUNDED_RATIO = 1000000
SUBSIDY_RESOURCES = {name: renames.RESOURCES[name] for name in ("energy", "minerals", "food", "alloys", "consumer_goods", "physics_research", "society_research", "engineering_research", "unity", "exotic_gases", "rare_crystals", "volatile_motes")}  # agreement_term_values 201-480: basic, advanced, research, strategic and unity groups
RULE_KEYS = {
    "set_rule_join_overlord_wars": "joinsOverlordWars",
    "set_rule_join_subject_wars": "joinsSubjectWars",
    "set_rule_can_subject_expand": "expand",
}
DEFINES = (
    "INTEGRATE_SUBJECT_MIN_DAYS",
    "SUBJECTS_INTEGRATION_CAP",
    "SUBJECT_INTEGRATION_BASE_PROGRESS",
    "SUBJECT_INTEGRATION_COST_BASE",
    "SUBJECT_INTEGRATION_COST_PER_POP",
    "SUBJECT_INTEGRATION_COST_PER_PLANET",
    "SUBJECT_LOYALTY_RELATION_FACTOR",
    "SUBJECT_LOYALTY_RELATION_SUBTRACT",
    "SUBJECT_LOYALTY_RELATIVE_POWER_FACTOR",
    "SUBJECT_LOYALTY_RELATIVE_POWER_SUBTRACT",
    "SUBJECT_MONTHLY_LOYALTY_INTEGRATION",
    "SUBJECT_MONTHLY_LOYALTY_OPINION_MULTIPLIER",
    "SUBJECT_LOYALTY_MAX",
    "SUBJECT_LOYALTY_MIN",
    "SUBJECT_XP_LOYALTY_MULTIPLIER",
    "SUBJECT_TYPE_CONVERSION_MATCHES_PREFERRED_ETHIC_SPEED_FACTOR",
    "SUBJECT_TYPE_CONVERSION_MATCHES_FANATIC_PREFERRED_ETHIC_SPEED_FACTOR",
    "SUBJECT_TYPE_CONVERSION_NO_PREFERRED_ETHIC_SPEED_FACTOR",
    "SUBJECT_TYPE_CONVERSION_OPPOSITE_ETHIC_SPEED_FACTOR",
    "SUBJECT_TYPE_CONVERSION_FANATIC_OPPOSITE_ETHIC_SPEED_FACTOR",
    "NEGOTIATE_AGREEMENT_ACCEPTANCE_OPINION_FACTOR",
    "VASSALIZATION_ACCEPTANCE_OVERLORD",
    "VASSALIZATION_ACCEPTANCE_PROTECTORATE_MULT",
    "VASSALIZATION_ACCEPTANCE_PROTECTORATE_MAX",
    "VASSALIZATION_ACCEPTANCE_NUM_POPS",
    "VASSALIZATION_ACCEPTANCE_POWER_DIFFERENCE_MIN",
    "VASSALIZATION_ACCEPTANCE_POWER_DIFFERENCE_MULT",
    "VASSALIZATION_ACCEPTANCE_POWER_DIFFERENCE_MAX",
    "VASSALIZATION_ACCEPTANCE_ATTITUDE_ALLIANCE",
    "VASSALIZATION_ACCEPTANCE_ATTITUDE_COEXIST",
    "VASSALIZATION_ACCEPTANCE_ATTITUDE_ATTACK",
    "VASSALIZATION_ACCEPTANCE_OTHER_ATTITUDE",
    "VASSALIZATION_ACCEPTANCE_DISTANCE_MULT",
    "AGREEMENT_CHANGE_COOLDOWN_MONTHS",  # M34: defines 1477-1481
    "AGREEMENT_LOYALTY_DELTA_MULT",
    "AGREEMENT_PROPOSE_INFLUENCE_COST",
    "AGREEMENT_DENY_AS_SUBJECT_INFLUENCE_COST",
    "AGREEMENT_DENY_AS_OVERLORD_INFLUENCE_COST",
    "BASE_PLANET_SUBJECT_HOLDING_BUILDING_SLOTS",  # defines 662-663
    "MAX_PLANET_SUBJECT_HOLDING_BUILDING_SLOTS",
    "AI_MIN_HOLDING_WORTH_TO_BUILD",  # defines 2772
)
DOCUMENTED_CONSTANTS = {
    "independencePowerRatio": 1.5,
    "powerBandEdges": [0.5, 1, 2, 4],
    "newlySubjugatedYears": 5,  # war_goals/00_war_goals.txt, wg_subjugation on_accept: add_modifier newly_subjugated_loyalty years = 5
}
STATIC_MODIFIER_FILE = "common/static_modifiers/16_static_modifiers_overlord.txt"
OPPOSED_ETHICS = {"martial": "peaceful", "peaceful": "martial", "rational": "devout", "devout": "rational"}
EXTRA_MODIFIERS = {
    **{f"country_{key}_produces_mult": (value, 1) for key, value in modifiers.RESOURCE_JOBS.items()},
    "subject_tech_cost_mult": ("tech-cost", 1),
    "ship_military_cost_mult": ("ship-cost", 1),
}


def blocks_of(file: str) -> dict[str, Any]:
    return {key: value for key, value in source.parse(file) if isinstance(key, str) and isinstance(value, list)}


def excluded_presets(term_value: Any) -> set[str]:
    excluded: set[str] = set()
    for key, tip in source.pairs(source.named(term_value).get("possible", [])):
        negated = source.named(tip).get("NOT") if key == "custom_tooltip" else None
        if isinstance(negated, list) and "agreement_preset" in source.named(negated):
            excluded.add(source.named(negated)["agreement_preset"])
    return excluded


def ethic_of(trigger: Any) -> str | None:
    for key, raw in source.pairs(source.named(trigger).get("target", [])):
        if key.startswith("is_") and raw == "yes":
            return renames.ethic_id("ethic_" + key[3:])
    return None


def blank_effects() -> dict[str, Any]:
    return {
        "monthlyLoyalty": 0,
        "termAcceptance": 0,
        "ethicAcceptance": [],
        "joinsOverlordWars": "none",
        "joinsSubjectWars": "none",
        "expand": "cannot_expand",
        "diplomacy": "none",
        "protectorate": False,
        "subjectModifiers": [],
        "overlordInfluence": 0,
    }


def diplomacy_rule(activation: dict[str, Any]) -> str:
    if activation["set_rule_can_subject_do_diplomacy"] != "yes":
        return "none"
    return "full" if activation.get("set_rule_can_subject_vote") == "yes" else "no-vote"


def add_term(effects: dict[str, Any], fields: dict[str, Any], preset: str) -> None:
    effects["monthlyLoyalty"] = round(effects["monthlyLoyalty"] + source.scalar(source.named(fields.get("target_modifier", [])).get("monthly_loyalty"), 0), 6)
    effects["termAcceptance"] += source.scalar(source.named(fields.get("ai_acceptance", [])).get("subject"), 0)
    activation = source.named(fields.get("activate_effect", []))
    for key, name in RULE_KEYS.items():
        if key in activation:
            effects[name] = activation[key]
    if "set_rule_can_subject_do_diplomacy" in activation:
        effects["diplomacy"] = diplomacy_rule(activation)
    if fields.get("term") == "protectorate":
        produces = source.named(source.named(fields.get("overlord_resources", [])).get("produces", []))
        effects["overlordInfluence"] = source.scalar(produces.get("influence"), 0)
        effects["protectorate"] = preset == "preset_protectorate"
    targets = [item for item in source.pairs(fields.get("target_modifier", [])) if item[0] != "monthly_loyalty"]
    effects["subjectModifiers"] += modifiers.map_modifiers(targets, "subjects", preset, EXTRA_MODIFIERS)


def add_triggered(effects: dict[str, Any], block: Any) -> None:
    for key, raw in source.pairs(block):
        if key != "triggered_loyalty_change":
            continue
        ethic = ethic_of(source.named(raw).get("trigger", []))
        gain = source.scalar(source.named(source.named(raw).get("ai_acceptance", [])).get("subject"), 0)
        if ethic is not None and gain != 0:
            effects["ethicAcceptance"].append({"ethic": ethic, "value": gain})


def tech_ratio(potential: Any) -> float:
    found: list[float] = []

    def walk(entries: Any) -> None:
        for key, raw in source.pairs(entries):
            if key == "tech_unlocked_ratio":
                found.append(source.scalar(source.named(raw)["ratio"]))
            elif isinstance(raw, list):
                walk(raw)

    walk(potential)
    return found[0] if found else 0


def term_values(data: dict[str, Any]) -> dict[str, str]:
    return {source.named(item)["key"]: source.named(item)["value"] for _, item in source.pairs(data.get("discrete_terms", []))}


def loyalty_change(value: Any) -> float:
    return source.scalar(source.named(value).get("loyalty_change"), 0)


def holdings_limit(value: Any) -> float:
    return source.scalar(source.named(source.named(value).get("target_modifier", [])).get("subject_holding_target_max_buildings_add"), 0)


def weight_modifier(block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row: dict[str, Any] = {"add": source.scalar(fields.get("add"), 0), "factor": source.scalar(fields.get("factor"), 1)}
    for key in WEIGHT_ETHICS:
        if key in fields:
            return {**row, "kind": "ethic", "value": WEIGHT_ETHICS[key]}
    if "num_rivals" in fields:
        return {**row, "kind": "has-rivals", "value": ""}
    owned = source.named(fields.get("has_specialist_subject_type", []))
    candidate = source.named(source.named(fields.get("FROM", [])).get("is_specialist_subject_type", []))
    excluded = source.named(source.named(source.named(fields.get("NOT", [])).get("FROM", [])).get("is_specialist_subject_type", []))
    if owned and excluded:
        return {**row, "kind": "holds-not-candidate", "value": owned["TYPE"]}
    if candidate:
        return {**row, "kind": "candidate-specialist", "value": candidate["TYPE"]}
    report.drop_weight_modifier("subjects", ",".join(key for key in fields if key not in ("add", "factor")))
    return None


def weight_row(block: Any) -> dict[str, Any]:
    fields = source.pairs(block)
    base = next((source.scalar(raw) for key, raw in fields if key == "base"), 0)
    rows = [weight_modifier(raw) for key, raw in fields if key == "modifier"]
    return {"base": base, "modifiers": [row for row in rows if row is not None]}


def root_of(key: str, parents: dict[str, str]) -> str:
    return root_of(parents[key], parents) if key in parents else key


def gate_of(key: str, parents: dict[str, str]) -> str:
    return ROOT_GATES[root_of(key, parents)]


def preset_row(key: str, block: Any, terms: dict[str, Any], parents: dict[str, str]) -> dict[str, Any]:
    fields = source.named(block)
    data = source.named(fields["term_data"])
    discrete = term_values(data)
    subsidies = [(source.named(item)["key"], source.scalar(source.named(item)["value"])) for _, item in source.pairs(data.get("resource_terms", []))]
    effects = blank_effects()
    for value in discrete.values():
        if value in terms:
            add_term(effects, source.named(terms[value]), key)
            add_triggered(effects, terms[value])
    ratio = tech_ratio(fields.get("potential", []))
    forced = source.scalar(data.get("forced_initial_loyalty"))
    return {
        "id": key.removeprefix("preset_").replace("_", "-"),
        "parent": parents[key].removeprefix("preset_").replace("_", "-") if key in parents else "",
        "hidden": source.scalar(fields.get("hidden"), False) is True,
        "specialist": discrete.get("specialist_type", "specialist_none").removeprefix("specialist_").replace("none", ""),
        "overlord": gate_of(key, parents),
        "awakenedEthic": AWAKENED_ETHICS.get(key, ""),
        "subsidies": [{"share": share, "resources": [SUBSIDY_RESOURCES[name] for name in source.named(terms[term])["resources"]]} for term, share in subsidies],
        "integrable": root_of(key, parents) not in excluded_presets(terms[INTEGRATION_VALUE]),
        "techRatioMin": 0 if key in CEILING_PRESETS else ratio,
        "techRatioMax": ratio if key in CEILING_PRESETS else UNBOUNDED_RATIO,
        "holdingsLimit": holdings_limit(terms[discrete["subject_holdings_limit"]]) if "subject_holdings_limit" in discrete else 0,
        "terms": [{"term": term, "value": value, "loyalty": loyalty_change(terms[value])} for term, value in discrete.items() if value in terms],
        "initialLoyaltyShift": round(sum(loyalty_change(terms[value]) for value in discrete.values() if value in terms), 6),
        "firstCooldown": data.get("has_cooldown_on_first_renegotiation") != "no",
        "forcedLoyalty": forced if forced is not None else 0,
        "hasForcedLoyalty": forced is not None,
        "access": discrete.get("has_access", "yes_access") == "yes_access",
        "sensors": discrete.get("subject_sensors", "subject_gets_sensors") == "subject_gets_sensors",
        "navalCapacity": NAVAL_CAPACITY.get(discrete.get("naval_capacity", "naval_cap_unmodified"), "unmodified"),
        "overlordWeight": weight_row(fields.get("overlord_weight", [])),
        "subjectWeight": weight_row(fields.get("subject_weight", [])),
        **effects,
    }


def perk_modifiers(perk: Any, field: str, table: str, row: str) -> list[dict[str, Any]]:
    return modifiers.map_modifiers(source.named(perk).get(field, []), table, row, EXTRA_MODIFIERS)


def level_row(level: Any, perks: dict[str, Any], specialist: str) -> dict[str, Any]:
    fields = source.named(level)
    subject_main: list[dict[str, Any]] = []
    subject_extra: list[dict[str, Any]] = []
    overlord: list[dict[str, Any]] = []
    for name in fields["perks"]:
        perk = perks[name]
        subject = perk_modifiers(perk, "subject_modifier", "subjects", name)
        (subject_main if source.named(perk).get("main_perk") == "yes" else subject_extra).extend(subject)
        overlord.extend(perk_modifiers(perk, "overlord_modifier", "subjects", name))
    return {
        "experienceNeeded": source.scalar(fields.get("experience_needed_for_next_level"), 0),
        "mainModifiers": subject_main,
        "extraModifiers": subject_extra,
        "overlordModifiers": overlord,
    }


def specialist_rows() -> list[dict[str, Any]]:
    perks = blocks_of(PERK_FILE)
    rows = []
    for key, block in blocks_of(SPECIALIST_FILE).items():
        if key == "any":
            continue
        fields = source.named(block)
        specialist = key.removeprefix("specialist_")
        preferred = renames.ethic_id(fields["preferred_ethic"])
        rows.append(
            {
                "id": specialist,
                "preferredEthic": preferred,
                "opposedEthic": OPPOSED_ETHICS[preferred],
                "conversionMonths": source.scalar(fields["base_conversion_time"]),
                "levels": [level_row(level, perks, specialist) for _, level in source.pairs(fields["levels"])],
            }
        )
    return rows


def conversion_upkeep() -> dict[str, Any]:
    entry = source.named(source.named(blocks_of(RESOURCE_FILE)["specialist_subject_conversion"])["resources"])
    return {"conversionUpkeepInfluence": source.scalar(source.named(entry["upkeep"])["influence"])}


def preset_blocks() -> dict[str, Any]:
    found: dict[str, Any] = {}
    for file in PRESET_FILES:
        found.update(blocks_of(file))
    return found


def extract_subjects() -> dict[str, Any]:
    terms = blocks_of(TERM_FILE)
    blocks = preset_blocks()
    parents = {key: source.named(block)["parent"] for key, block in blocks.items() if "parent" in source.named(block)}
    rows = []
    for key, block in blocks.items():
        if key in EXCLUDED_PRESETS:
            report.exclude_row("subjects", key, EXCLUDED_PRESETS[key])
        elif key.startswith("preset_"):
            rows.append(preset_row(key, block, terms, parents))
    constants = {output.camel(name): source.define(name) for name in DEFINES}
    constants.update(conversion_upkeep())
    constants["protectorateTechThreshold"] = source.file_variable(PRESET_FILES[0], "protectorate_tech_threshold")  # M34 agreement_presets line 25
    constants["newlySubjugatedMonthlyLoyalty"] = source.scalar(source.named(dict(source.parse(STATIC_MODIFIER_FILE))["newly_subjugated_loyalty"])["monthly_loyalty"])  # M34 static modifier line 701
    constants.update(DOCUMENTED_CONSTANTS)
    return {"presets": output.sorted_rows(rows), "specialists": output.sorted_rows(specialist_rows()), "constants": [constants]}
