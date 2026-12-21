from __future__ import annotations

from typing import Any

import output
import source

RULES_FILE = "common/game_rules/00_rules.txt"
SITUATION_FILE = "common/situations/02_strategic_situations.txt"
SCRIPT_VALUES_FILE = "common/script_values/00_script_values.txt"
INTEGRATION_FILE = "common/species_rights/subspecies_integration_types/00_subspecies_integration_types.txt"
CITIZENSHIP_FILE = "common/species_rights/citizenship_types/00_citizenship_types.txt"
SYNTHETIC_TECH_FILE = "common/technology/00_synthetic_dawn_tech.txt"
GUARDS = {
    RULES_FILE: ("can_modify_species = {", "has_technology = tech_gene_tailoring", "has_technology = tech_robomodding"),
    SITUATION_FILE: (
        "initial_progress = 20", "base = -2", "add = 5", "add = -5", "add = -20", "num_owned_planets < 3",
        "value < 7.2", "value > 0.5", "value <= 0.5", "end = 33", "end = 67", "end = 100",
        "pop_bonus_workforce_mult = -0.2", "pop_bonus_workforce_mult = -0.5",
    ),
    SCRIPT_VALUES_FILE: ("multiply = 2", "multiply = 0.25", "multiplier = 0.5", "divide = 100", "max = 5", "multiply = 10"),
    CITIZENSHIP_FILE: ("citizenship_robot_servitude = {", "ROBOTS_NO_RIGHTS"),
    SYNTHETIC_TECH_FILE: ("ROBOT_species_trait_points_add = 3", "modify_robots"),
}
MODDING_RULES = [
    {"id": "gene", "archetypes": ["biological", "lithoid"], "prerequisites": ["gene-tailoring"]},
    {"id": "robot", "archetypes": ["robot", "machine"], "prerequisites": ["robomodding"]},
]
ROBOT_STAGES = [
    {"id": "workers", "prerequisites": ["robotic-workers"], "stratum": "servitude-worker", "jobCategories": ["worker"]},
    {"id": "droids", "prerequisites": ["droid-workers"], "stratum": "servitude-specialist", "jobCategories": ["specialist", "worker"]},
    {"id": "synthetics", "prerequisites": ["synthetic-workers"], "stratum": "servitude-any", "jobCategories": ["ruler", "specialist", "worker"]},
    {"id": "leaders", "prerequisites": ["synthetic-leaders"], "stratum": "servitude-any", "jobCategories": ["ruler", "specialist", "worker"]},
]
MODIFICATION_COSTS = {
    "modifySpeciesCost": {"base": "TRAIT_MODIFICATION_BASE_COST", "perPoint": "TRAIT_MODIFICATION_COST_MULT", "perPop": "MODIFICATION_COST_MULT"},
    "modifyRobotCost": {"base": "ROBO_TRAIT_MODIFICATION_BASE_COST", "perPoint": "ROBO_TRAIT_MODIFICATION_COST_MULT", "perPop": "ROBO_MODIFICATION_COST_MULT"},
}
DOCUMENTED_CONSTANTS = {
    "modifySpeciesShare": 1,
    "aiModifyYears": 20,
    "aiModifyMaxMonths": 24,
    "crossbreedMinPops": 500,
    "crossbreedRate": 0.1,
    "refugeeRange": 15,
    "refugeeLogCap": 100,
    "cyborgTraitPoints": 1,
    "crueltyPerPurge": 1,
    "crueltyOutlaw": 10,
    "integrationDivisor": 1000,
}
SITUATION_CONSTANTS = {
    # events/synthetic_dawn_events.txt:319-353 (syndaw.400), common/on_actions/00_on_actions.txt:301 (on_decade_pulse)
    "uprisingPulseYears": 10,
    "uprisingGateYearsBeforeMid": 10,
    "uprisingDecadeChance": 0.3,
    # syndaw.401 (355-410)
    "uprisingGroupsMin": 75,
    "uprisingShareMin": 0.25,
    "uprisingWarnWeight": 2,
    "uprisingNowWeight": 1,
    # syndaw.500 option a (433-438): 1 false alarm : 2 start in 180 + random 180 days
    "uprisingFalseAlarmWeight": 1,
    "uprisingConfirmWeight": 2,
    "uprisingWarningDelayDays": 180,
    "uprisingMinValue": 0.5,
    "uprisingCrueltyThreshold": 20,
    "uprisingCrueltyAdd": 5,
    "uprisingFullRightsAdd": -5,
    "uprisingEvadedAdd": -20,
    "uprisingMinPlanets": 3,
    "uprisingFullRightsMinValue": 7.2,
    "strengthSpecialist": 2,
    "strengthOther": 0.5,
    "strengthOutlawedMult": 0.25,
    "headcountDivide": 100,
    "headcountMax": 5,
    "proportionMultiply": 10,
    "proportionMax": 5,
}
DEFAULT_CITIZENSHIP = {"citizenship_full": "full", "citizenship_limited": "residence"}
DEFAULT_LIVING = {"living_standard_normal": "normal", "living_standard_stratified": "stratified"}


def default_rights() -> dict[str, str]:
    tokens = source.define("SPECIES_RIGHTS_INITIAL_CONFIG_DEFAULT")
    return {
        "citizenship": next(DEFAULT_CITIZENSHIP[token] for token in tokens if token in DEFAULT_CITIZENSHIP),
        "livingStandard": next(DEFAULT_LIVING[token] for token in tokens if token in DEFAULT_LIVING),
    }


def check_sources() -> None:
    for relative, snippets in GUARDS.items():
        text = (source.INSTALL / relative).read_text(encoding="utf-8-sig")
        missing = [snippet for snippet in snippets if snippet not in text]
        if missing:
            raise SystemExit(f"{relative} no longer contains {missing}")


def integration_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(INTEGRATION_FILE):
        fields = source.named(block)
        weight = source.named(fields.get("ai_will_do", []))
        rows.append({"id": key.replace("_", "-"), "integration": source.scalar(fields["integration"]), "aiWeight": source.scalar(weight["factor"])})
    return rows


def extract_species_ext() -> dict[str, Any]:
    check_sources()
    costs = {name: {part: source.define(define) for part, define in row.items()} for name, row in MODIFICATION_COSTS.items()}
    constants = {**DOCUMENTED_CONSTANTS, **costs, **SITUATION_CONSTANTS, "subspeciesIntegrationBase": source.define("SUBSPECIES_INTEGRATION_BASE")}
    return {
        "moddingRules": MODDING_RULES,
        "robotStages": ROBOT_STAGES,
        "integration": output.sorted_rows(integration_rows()),
        "defaultRights": default_rights(),
        "constants": [constants],
    }
