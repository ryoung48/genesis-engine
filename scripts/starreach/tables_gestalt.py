from __future__ import annotations

from typing import Any

import inline
import renames
import report
import source
import tables_economy
import tables_rights

GESTALT_JOB_FILE = "common/pop_jobs/04_gestalt_jobs.txt"
MACHINE_AGE_JOB_FILE = "common/pop_jobs/13_machine_age_jobs.txt"  # M40
OTHER_JOB_FILE = "common/pop_jobs/00_other_jobs.txt"
STATIC_MODIFIER_FILE = "common/static_modifiers/00_static_modifiers.txt"
TRAIT_FILE = "common/traits/02_species_traits_basic_characteristics.txt"
AUTHORITY_FILE = "common/governments/authorities/00_authorities.txt"
SPECIALIST_FILE = "common/pop_jobs/02_specialist_jobs.txt"
CIVIC_FILE = "common/governments/civics/02_gestalt_civics.txt"
KINDS = ("hive", "machine")
DRONES = {
    "agri-drone": ("agri_drone", ["farmer"]),
    "mining-drone": ("mining_drone", ["miner"]),
    "technician-drone": ("technician_drone", ["technician"]),
    "logistics-drone": ("logistics_drone", ["clerk", "trader"]),
    "artisan-drone": ("artisan_drone", ["artisan"]),
    "fabricator": ("fabricator", ["metallurgist"]),
    "calculator-physicist": ("calculator_physicist", ["researcher:physics"]),
    "calculator-biologist": ("calculator_biologist", ["researcher:society"]),
    "calculator-engineer": ("calculator_engineer", ["researcher:engineering"]),
    "coordinator": ("coordinator", ["bureaucrat", "politician"]),
    "maintenance-drone": ("maintenance_drone", ["entertainer"]),
    "warrior-drone": ("warrior_drone", ["soldier"]),
    "replicator": ("replicator", ["roboticist"]),
    "culture-worker-gestalt": ("culture_worker_gestalt", ["culture-worker"]),
    "patrol-drone": ("patrol_drone", ["enforcer"]),
    "augmentor-drone": ("augmentor_drone", ["augmentor"]),  # M40
}
EMPIRE_FLAGS = {"is_hive_empire": "hive", "is_machine_empire": "machine"}
ABSENT_FLAGS = {"is_cyborg_empire", "is_robot_empire", "is_catalytic_empire", "is_nomadic", "is_wilderness_empire", "has_carrier_flag", "trader_is_subterranean"}
ABSENT_FACTS = {"has_deposit", "is_planet_class"}
SCOPES = ("owner?", "colony?", "owner")  # M40: owner
CIVIC_CITIZENSHIP = {
    "machine-servitor": ("citizenship_organic_trophy", "trophy"),
    "machine-assimilator": ("citizenship_assimilation", "assimilation"),
    "machine-terminator": ("citizenship_purge_machine", "undesirable"),
    "hive-devouring-swarm": ("purge_processing", "undesirable"),
}
STATIC_NO_HAPPINESS = {
    "amenitiesLow": ("planet_amenities_no_happiness_low", "planet_stability_add"),
    "amenitiesHigh": ("planet_amenities_no_happiness_high", "planet_stability_add"),
    "housingLow": ("planet_housing_no_happiness_low", "planet_stability_add"),
    "outputLow": ("planet_stability_no_happiness_low", "planet_jobs_produces_mult"),
    "outputHigh": ("planet_stability_no_happiness_high", "planet_jobs_produces_mult"),
}


def term_holds(name: str, value: Any, kind: str, job: str) -> bool | None:
    if name in SCOPES and isinstance(value, list):
        results = [term_holds(inner, inner_value, kind, job) for inner, inner_value in value]
        return None if None in results else all(results)
    if name == "NOT" and isinstance(value, list):  # M40: the base case has no assimilator civic (augmentor-drone, 13_machine_age_jobs.txt:343)
        facts = [term_holds(inner, inner_value, kind, job) for inner, inner_value in value]
        return None if None in facts else not all(facts)
    if name == "has_valid_civic" and value == "civic_machine_assimilator":
        return False
    if name in ("NOR", "OR") and isinstance(value, list):
        facts = [term_holds(inner, inner_value, kind, job) for inner, inner_value in value]
        if None in facts:
            return None
        return not any(facts) if name == "NOR" else any(facts)
    if not isinstance(value, str):
        return None
    if name in ABSENT_FACTS:
        return False
    if name in EMPIRE_FLAGS:
        return (EMPIRE_FLAGS[name] == kind) == (value == "yes")
    if name in ABSENT_FLAGS or name.endswith("_trigger"):
        return value == "no"
    return None


def block_holds(block: list[Any], kind: str, job: str) -> bool | None:
    trigger = source.named(block).get("trigger")
    if trigger is None:
        return True
    results = [term_holds(name, value, kind, job) for name, value in source.pairs(trigger)]
    return None if None in results else all(results)


def expanded(resources: Any) -> list[Any]:
    items: list[Any] = []
    for key, value in resources:
        call = inline.inline_call(value) if key == "inline_script" else None
        if call and call[0].startswith("output/"):
            items += list(inline.expand(call[0], call[1]))
        else:
            items.append((key, value))
    return items


def amounts_of(resources: Any, name: str, kind: str, job: str) -> dict[str, float]:
    total: dict[str, float] = {}
    for key, block in expanded(resources):
        if key != name or not isinstance(block, list):
            continue
        holds = block_holds(block, kind, job)
        if holds is None:
            report.exclude_row("gestalt-jobs", f"{job}:{name}", "block trigger outside the base case")
            continue
        if not holds:
            continue
        for resource, amount in source.pairs(block):
            if resource in ("trigger", "multiplier") or not isinstance(amount, str):
                continue
            ours = renames.resource(resource)
            if ours:
                total[ours] = total.get(ours, 0) + source.scalar(amount)
            else:
                report.exclude_row("gestalt-jobs", f"{job}:{resource}", "resource outside the kept set")
    return {resource: amount for resource, amount in total.items() if amount != 0}


def no_happiness_amenities(block: Any) -> float:
    total = 0.0
    for key, value in block:
        if key != "triggered_planet_modifier" or not isinstance(value, list):
            continue
        if source.named(value).get("potential") != [("always", "yes")]:
            continue
        amount = source.named(value).get("planet_amenities_no_happiness_add")
        if isinstance(amount, str):
            total += source.scalar(amount)
    return total


def drone_row(row_id: str, key: str, mirrors: list[str], blocks: dict[str, Any]) -> dict[str, Any]:
    block = blocks[key]
    resources = source.named(block).get("resources", [])
    kinds = {
        kind: {"produces": amounts_of(resources, "produces", kind, row_id), "upkeep": amounts_of(resources, "upkeep", kind, row_id)}
        for kind in KINDS
    }
    return {"id": row_id, "mirrors": mirrors, "kinds": kinds, "amenities": no_happiness_amenities(block), "swaps": tables_economy.job_swaps(block, row_id)}


def bio_trophy() -> dict[str, float]:
    block = next(value for key, value in source.parse(OTHER_JOB_FILE) if key == "bio_trophy")
    produced = next(value for name, value in source.named(block)["resources"] if name == "produces")
    return {"unity": source.scalar(source.named(produced)["unity"])}


def static_values() -> dict[str, float]:
    blocks = source.named(source.parse(STATIC_MODIFIER_FILE))
    return {name: source.scalar(source.named(blocks[row])[key]) for name, (row, key) in STATIC_NO_HAPPINESS.items()}


def trait_values() -> dict[str, float]:
    block = next(value for key, value in source.parse(TRAIT_FILE) if key == "trait_machine_unit")
    fields = source.named(source.named(block)["modifier"])
    return {
        "machineHabitabilityFloor": source.scalar(fields["habitability_floor_add"]),
        "machineWorldHabitability": source.scalar(fields["pc_machine_habitability"]),
        "machineLeaderLifespan": source.scalar(fields["leader_lifespan_add"]),
    }


def assembly_points() -> dict[str, float]:
    authority = next(value for key, value in source.parse(AUTHORITY_FILE) if key == "auth_machine_intelligence")
    modifier = source.named(source.named(authority)["country_modifier"])
    replicator = next(value for key, value in source.parse(GESTALT_JOB_FILE) if key == "replicator")
    roboticist = next(value for key, value in source.parse(SPECIALIST_FILE) if key == "roboticist")
    return {
        "assemblyBase": source.define("BASE_POP_ASSEMBLY"),
        "overcrowdingNoAssembly": source.define("OVERCROWDING_NO_ASSEMBLY_THRESHOLD"),
        "overcrowdingNoAssemblyAbsolute": source.define("OVERCROWDING_MACHINE_ABSOLUTE_THRESHOLD_FOR_NO_GROWTH"),
        "assemblyWhenOvercrowded": source.define("MACHINE_ASSEMBLY_WHEN_OVERCROWDED"),
        "authorityPoints": source.scalar(modifier["planet_pop_assembly_add"]),
        "replicatorPoints": first_assembly(replicator),
        "roboticistPoints": first_assembly(roboticist),
    }


def first_assembly(block: Any) -> float:
    for key, value in block:
        if key in ("planet_modifier", "triggered_planet_modifier") and isinstance(value, list) and "potential" not in source.named(value) and "planet_pop_assembly_add" in source.named(value):
            return source.scalar(source.named(value)["planet_pop_assembly_add"])
    raise SystemExit("job has no assembly points")


def processing_purge() -> dict[str, float]:
    swarm = next(value for key, value in source.parse(CIVIC_FILE) if key == "civic_hive_devouring_swarm")
    research = source.scalar(source.named(source.named(swarm)["modifier"])["planet_purge_jobs_society_research_produces_add"])
    return {
        "processingResearchPerJob": research,
    }


def citizenship_rows() -> list[dict[str, Any]]:
    rows = []
    for civic, (key, stratum) in CIVIC_CITIZENSHIP.items():
        relative = tables_rights.PURGE_FILE if key.startswith("purge_") else tables_rights.CITIZENSHIP_FILE
        tables_rights.block_of(relative, key)
        rows.append({"civic": civic, "source": key, "stratum": stratum, "purge": "processing" if key == "purge_processing" else "normal"})
    return rows


def extract_gestalt() -> dict[str, Any]:
    blocks = {key: block for key, block in [*source.parse(GESTALT_JOB_FILE), *source.parse(MACHINE_AGE_JOB_FILE)] if isinstance(block, list)}  # M40
    jobs = [drone_row(row_id, key, mirrors, blocks) for row_id, (key, mirrors) in DRONES.items()]
    constants = {**static_values(), **trait_values(), **assembly_points(), **processing_purge()}
    constants["bioTrophyUnity"] = bio_trophy()["unity"]
    return {"jobs": jobs, "citizenship": citizenship_rows(), "constants": [constants]}
