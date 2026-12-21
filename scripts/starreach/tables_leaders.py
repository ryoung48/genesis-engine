from __future__ import annotations

import re
from typing import Any

import output
import renames
import source
import tables_leader_traits

CLASS_FILE = "common/leader_classes/00_base_classes.txt"
SCRIPT_VALUES_FILE = "common/script_values/00_script_values.txt"
UPKEEP_FILE = "common/inline_scripts/paragon/leader_base_upkeep.txt"
CLASS_IDS = ("commander", "official", "scientist")
ASSIGNMENT_FLAGS = {"can_lead_navy": "fleet", "can_crew_science_ship": "fleet", "can_govern_planet": "sector"}
CONSTANT_DEFINES = (
    "LEADER_POOL_SIZE", "LEADER_POOL_REFRESH_TIME", "LEADER_AGE_MIN", "LEADER_AGE_MAX", "LEADER_AGE_HEIR_MIN",
    "LEADER_AGE_HEIR_MAX", "LEADER_BASE_SKILL_CAP", "LEADER_EXPERIENCE_REQUIREMENT_BASE_VALUE", "LEADER_EXPERIENCE_REQUIREMENT_SCALE_VALUE", "LEADER_ASSIGNED_MONTHLY_EXPERIENCE",
    "LEADER_COUNCILOR_MONTHLY_EXPERIENCE", "LEADER_ADMIRAL_FLEET_COMBAT_BASE_EXPERIENCE",
    "LEADER_ADMIRAL_FLEET_COMBAT_EXPERIENCE_SCALE", "LEADER_RULER_EXPERIENCE", "LEADER_HEIR_EXPERIENCE",
    "LEADER_LIFESPAN_DEATH_CHANCE_AGE", "LEADER_LIFESPAN_DEATH_CHANCE_INC", "LEADER_LIFESPAN_HIGH_DEATH_CHANCE_AGE",
    "LEADER_LIFESPAN_HIGH_DEATH_CHANCE_INC", "LEADER_SUBCLASS_CHOICE_LEVEL", "LEADER_DESTINY_CHOICE_LEVEL", "NUM_DESTINY_TRAIT_OPTIONS", "MAX_BASIC_TRAITS",
    "MAX_VETERAN_TRAITS", "ELECTION_SKILL_EFFECT", "MIN_ELECTION_CANDIDATES", "LEADER_CAPACITY_XP_SCALE",
    "ELECTION_BASE_SUPPORT", "ELECTION_INDEPENDENT_SUPPORT", "NEXT_ELECTION_MESSAGE_DAYS",  # M51f
)


def class_row(key: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    return {
        "id": key,
        "maxTraitPoints": source.scalar(fields["max_trait_points"]),
        "capacity": source.scalar(fields["leader_capacity"]),
        "assignments": [kind for flag, kind in ASSIGNMENT_FLAGS.items() if fields.get(flag) == "yes"],
    }


def cost_terms() -> dict[str, Any]:
    entries = source.named(source.parse(SCRIPT_VALUES_FILE))
    squared = source.named(entries["leader_cost_x_squared_term"])
    linear = source.named(entries["leader_cost_x_term"])
    return {
        "leaderCostBase": source.scalar(source.named(entries["leader_cost"])["base"]),
        "leaderCostSquared": source.scalar(squared["mult"]),
        "leaderCostLinear": source.scalar(linear["mult"]),
    }


def unity_upkeep() -> Any:
    for key, block in source.parse(UPKEEP_FILE):
        fields = source.named(block) if key == "upkeep" else {}
        if "unity" in fields and "owner?" in str(fields.get("trigger")):
            return source.scalar(fields["unity"])
    raise KeyError("default leader unity upkeep")


PENDING_EVENT_FILE = "events/paragon_events_2.txt"
PENDING_EVENT_ID = "paragon_2.2200"
ELIGIBILITY_FILE = "common/script_values/01_script_values_paragon.txt"


def pending_weights() -> list[float]:
    for key, block in source.parse(PENDING_EVENT_FILE):
        fields = source.named(block) if key == "country_event" else {}
        if fields.get("id") != PENDING_EVENT_ID:
            continue
        origin = source.named(fields["immediate"])["FROM"]
        branch = next(value for item, value in origin if item == "if")
        draw = next(value for item, value in branch if item == "random_list")
        return [source.scalar(weight) for weight, _ in draw]
    raise KeyError(PENDING_EVENT_ID)


def eligibility_terms() -> dict[str, Any]:
    pairs = source.named(source.parse(ELIGIBILITY_FILE))["leader_eligible_for_negative_trait"]
    multipliers = [source.scalar(value) for key, value in pairs if key == "mult"]
    return {
        "negativeAgeScale": multipliers[0],
        "negativeEligibilityOffset": source.scalar(next(value for key, value in pairs if key == "subtract")),
        "negativeTierScale": multipliers[1],
    }


def extract_classes() -> dict[str, Any]:
    blocks = source.named(source.parse(CLASS_FILE))
    rows = [class_row(key, blocks[key]) for key in CLASS_IDS]
    constants = {output.camel(name): source.define(name) for name in CONSTANT_DEFINES}
    constants.update(cost_terms())
    constants.update(eligibility_terms())
    constants["negativeChanceBase"] = source.variable("negative_trait_yearly_chance_when_eligible")
    constants["negativeChanceMax"] = source.variable("negative_trait_yearly_chance_when_eligible_max")
    constants["negativePendingWeights"] = pending_weights()
    constants["researchPositions"] = [renames.generic(seat.removeprefix("councilor_")) for seat in source.define("COUNCIL_RESEARCH_POSITIONS")]
    constants["leaderUpkeepPerLevel"] = unity_upkeep()
    return {"classes": output.sorted_rows(rows), "constants": [constants]}


extract_traits = tables_leader_traits.extract
