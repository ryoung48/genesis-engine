from __future__ import annotations

import re
from typing import Any

import modifiers
import renames
import report
import source

TABLE = "holdings"
HOLDING_FILE = "common/buildings/15_overlord_holdings.txt"
JOB_FILE = "common/pop_jobs/08_overlord_jobs.txt"
JOB_ADD = re.compile(r"^job_(?P<job>[a-z_]+)_add$")
OWNER_ETHICS = {"is_egalitarian": "equality", "is_authoritarian": "order", "is_pacifist": "peaceful", "is_spiritualist": "devout"}

# Requirements are read by hand from each file's `potential`, `allow` and `destroy_trigger` (15_overlord_holdings.txt line in brackets):
# a requirement the model has no state for (wilderness empires, free districts, planet classes, galactic-community terms) is dropped.
REQUIREMENTS: dict[str, list[tuple[str, str]]] = {
    "holding_propaganda_office": [("capital", "")],  # allow 109-112
    "holding_emporium": [("overlord-organic", "")],  # potential 208-214: overlord is neither machine nor hive
    "holding_energy_requisitorium": [("overlord-tech", "power-hub-2")],  # allow 356-360
    "holding_material_requisitorium": [("overlord-tech", "mineral-purification-2")],  # allow 413-417
    "holding_produce_requisitorium": [("overlord-tech", "food-processing-2")],  # allow 474-478
    "holding_splinter_hive": [("overlord-hive", ""), ("min-pops", "2500")],  # potential 561-566, allow 570-577
    "holding_distributed_processing": [("overlord-machine", ""), ("not-overlord-civic", "machine-servitor")],  # potential 631-639
    "holding_offspring_nest": [("overlord-hive", ""), ("not-subject-origin", "progenitor-hive")],  # potential 704-712, allow 714-720
    "holding_offworld_foundry": [("subject-specialist", "prospectorium")],  # allow 745-751, destroy_trigger 752-758
    "holding_overlord_vigil_command": [("capital", ""), ("subject-specialist", "bulwark")],  # allow 853-868
    "holding_parasitic_algorithms": [("capital", ""), ("subject-specialist", "scholarium")],  # allow 964-979
    "holding_noble_vacation_homes": [("overlord-civic", "aristocratic-elite")],  # potential 1039-1041
    "holding_dread_outpost": [("overlord-civic", "reanimated-armies"), ("not-subject-civic", "reanimated-armies")],  # potential 1108-1114, allow 1116-1123
    "holding_communal_housing_outreach": [("overlord-civic", "shared-burden"), ("not-subject-civic", "shared-burden")],  # potential 1172-1181
    "holding_reemployment_center": [("overlord-civic", "permanent-employment"), ("not-subject-civic", "permanent-employment"), ("not-subject-machine", "")],  # potential 1368-1380
    "holding_recruitment_office": [("overlord-civic", "citizen-service")],  # potential 1432-1437
    "holding_park_ranger_lodge": [("overlord-civic", "environmentalist"), ("not-subject-civic", "environmentalist")],  # potential 1493-1507
    "holding_tree_of_life_sapling": [("overlord-origin", "tree-of-life")],  # potential 1583-1595
    "holding_experimental_crater": [("overlord-origin", "lithoid")],  # potential 1651-1653
    "holding_organic_sanctuary": [("overlord-civic", "machine-servitor"), ("not-subject-machine", "")],  # potential 1702-1708
    "holding_franchise_headquarters": [("overlord-civic", "franchising")],  # potential 1743-1745; the branch-office requirement (allow 1748) is dropped: branch offices are per empire pair, not per planet
    "holding_knight_commandery": [("overlord-origin", "toxic-knights"), ("capital", ""), ("min-pops", "5000")],  # potential 2104-2112, allow 2114-2122
    "holding_wilderness_glade": [("min-pops", "2500")],  # allow 2282-2294 (the wilderness overlord requirement is dropped)
    "holding_aid_agency": [],  # allow 262-275: overlord is not homicidal and not xenophobe
}
UNBUILT_ROWS = {
    "holding_idyllic_bloom": "gaia seeding is not built (the bloom needs `can_build_overlord_gaiaseeder`, allow line 1263)",
    "holding_sacrificial_shrine": "death cult overlords are not in the model",
    "holding_transcendental_retreat": "natural design (genetic ascension) overlords are not in the model",
}


def stats(block: Any) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    for key, raw in source.pairs(block):
        resource = renames.resource(key)
        value = source.scalar(raw) if isinstance(raw, str) else None
        if resource is not None and isinstance(value, (int, float)) and not isinstance(value, bool):
            found.append({"resource": resource, "amount": value})
    return found


def plain_blocks(entries: Any, name: str) -> list[Any]:
    return [raw for key, raw in source.pairs(entries) if key == name and not any(inner == "trigger" for inner, _ in source.pairs(raw))]


def merged(blocks: list[Any]) -> list[dict[str, Any]]:
    totals: dict[str, float] = {}
    for block in blocks:
        for row in stats(block):
            totals[row["resource"]] = totals.get(row["resource"], 0) + row["amount"]
    return [{"resource": resource, "amount": amount} for resource, amount in totals.items()]


def cost_rows(resources: Any) -> list[dict[str, Any]]:
    rows = merged(plain_blocks(resources, "cost"))
    for key, raw in source.pairs(resources):
        if key != "inline_script":
            continue
        fields = source.named(raw)
        if "COST" in fields:
            rows.append({"resource": renames.resource(fields["REGULAR_RESOURCE"]), "amount": source.scalar(fields["COST"])})
    return rows


def gestalt_of(potential: Any) -> str | None:
    owner = source.pairs(source.named(potential).get("planet.owner", []))
    flags = [value for key, value in owner if key == "is_gestalt"]
    unsupported = [key for key, value in owner if key != "is_gestalt" and not (key == "is_catalytic_empire" and value == "no")]
    if unsupported:
        return None
    return flags[0] if flags else ("any" if not source.pairs(potential) else None)


def ethic_of(potential: Any) -> tuple[str, bool] | None:
    for key, raw in source.pairs(source.named(potential).get("planet.owner", [])):
        if key in OWNER_ETHICS:
            return OWNER_ETHICS[key], raw == "yes"
    return None


def holding_row(key: str, block: Any, jobs: set[str]) -> dict[str, Any]:
    fields = source.named(block)
    resources = fields.get("resources", [])
    loyalty = sum(source.scalar(value, 0) for name, raw in source.pairs(block) if name == "planet_modifier" for inner, value in source.pairs(raw) if inner == "monthly_loyalty")
    loyalty_by = []
    slots: list[dict[str, Any]] = []
    for name, raw in source.pairs(block):
        if name != "planet_modifier":
            continue
        for inner, value in source.pairs(raw):
            match = JOB_ADD.match(inner)
            if match:
                slots.append({"job": match["job"], "slots": source.scalar(value), "gestalt": "any"})
    for name, raw in source.pairs(block):
        if name != "triggered_planet_modifier":
            continue
        potential = source.named(raw).get("potential", [])
        effect = source.named(raw).get("modifier", [x for x in source.pairs(raw) if x[0] != "potential"])
        gestalt = gestalt_of(potential)
        ethic = ethic_of(potential)
        for inner, value in source.pairs(effect):
            match = JOB_ADD.match(inner)
            if match and gestalt is not None:
                slots.append({"job": match["job"], "slots": source.scalar(value), "gestalt": gestalt})
            elif inner == "monthly_loyalty" and ethic is not None:
                loyalty_by.append({"ethic": ethic[0], "present": ethic[1], "value": source.scalar(value)})
    overlord_jobs = [slot for slot in slots if slot["job"] in jobs]
    for slot in slots:
        if slot["job"] not in jobs:
            report.exclude_row(TABLE, f"{key}:{slot['job']}", "the job is not an overlord job (08_overlord_jobs.txt), so its output stays with the subject")
    country = modifiers.map_modifiers(fields.get("country_modifier", []), TABLE, key)
    for name, raw in source.pairs(block):
        if name != "triggered_country_modifier":
            continue
        if any(inner == "potential" for inner, _ in source.pairs(raw)):
            report.exclude_row(TABLE, f"{key}:triggered_country_modifier", "a country modifier that depends on the subject's specialist tier is not modelled")
        else:
            country += modifiers.map_modifiers(raw, TABLE, key)
    if any(inner == "upkeep" for inner, raw in source.pairs(resources) if any(item == "trigger" for item, _ in source.pairs(raw))):
        report.exclude_row(TABLE, f"{key}:upkeep", "an upkeep that depends on the planet owner's species traits is not modelled")
    return {
        "id": key.removeprefix("holding_").replace("_", "-"),
        "buildDays": source.scalar(fields["base_buildtime"]),
        "cost": cost_rows(resources),
        "upkeep": merged(plain_blocks(resources, "upkeep")),
        "produces": merged(plain_blocks(resources, "produces")),
        "limit": "empire" if "empire_limit" in fields else "planet",
        "requires": [{"kind": kind, "value": value} for kind, value in REQUIREMENTS.get(key, [])],
        "loyalty": loyalty,
        "loyaltyBy": loyalty_by,
        "jobs": overlord_jobs,
        "modifiers": country,
    }


def job_rows(wanted: set[str]) -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(JOB_FILE):
        if not isinstance(block, list) or key not in wanted:
            continue
        fields = source.named(block)
        for name, entries in (("subject", fields.get("resources", [])), ("overlord", fields.get("overlord_resources", []))):
            for kind, raw in source.pairs(entries):
                if kind in ("produces", "upkeep") and any(inner == "trigger" for inner, _ in source.pairs(raw)):
                    report.exclude_row(TABLE, f"{key}:{name}:{kind}", "a conditional output or upkeep that depends on the planet owner's species traits is not modelled")
        rows.append(
            {
                "id": key,
                "subjectProduces": merged(plain_blocks(fields.get("resources", []), "produces")),
                "subjectUpkeep": merged(plain_blocks(fields.get("resources", []), "upkeep")),
                "overlordProduces": merged(plain_blocks(fields.get("overlord_resources", []), "produces")),
                "overlordUpkeep": merged(plain_blocks(fields.get("overlord_resources", []), "upkeep")),
            }
        )
    return rows


def extract_holdings() -> dict[str, Any]:
    all_jobs = {key for key, block in source.parse(JOB_FILE) if isinstance(block, list)}
    rows = []
    for key, block in source.parse(HOLDING_FILE):
        if not key.startswith("holding_") or not isinstance(block, list):
            continue
        if key in UNBUILT_ROWS:
            report.exclude_row(TABLE, key, UNBUILT_ROWS[key])
            continue
        rows.append(holding_row(key, block, {job.removeprefix("job_") for job in all_jobs}))
    used = {slot["job"] for row in rows for slot in row["jobs"]}
    return {"holdings": sorted(rows, key=lambda row: row["id"]), "jobs": sorted(job_rows(used), key=lambda row: row["id"])}
