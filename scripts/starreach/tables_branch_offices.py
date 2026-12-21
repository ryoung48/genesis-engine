from __future__ import annotations

import re
from typing import Any

import inline
import modifiers
import renames
import report
import source
import tables_buildings
import tables_economy
import tables_technology

TABLE = "branch-offices"
BUILDING_FILE = "common/buildings/14_branch_office_buildings.txt"
VALUE_SCALE = "value:branch_office_value_for_buildings"
HOLDING_CRIME_SCALE = "branch_office_holding_crime_mult"
CRIMINAL_HOST_MODIFIER = ("common/static_modifiers/00_static_modifiers.txt", "has_criminal_branch_office")
DEFINES = {
    "incomeScale": "BRANCH_OFFICE_INCOME_SCALE",
    "influenceCostBase": "BRANCH_OFFICE_INFLUENCE_COST_BASE",
    "influenceCostPerJump": "BRANCH_OFFICE_INFLUENCE_COST_INCREASE_SCALE",
    "influenceCostMax": "BRANCH_OFFICE_INFLUENCE_MAX_COST",
    "baseSlots": "BASE_PLANET_BRANCH_OFFICE_BUILDING_SLOTS",
    "maxSlots": "MAX_PLANET_BRANCH_OFFICE_BUILDING_SLOTS",
    "syndicateHighCrimeMult": "CRIMINAL_SYNDICATE_HIGH_CRIME_MULT",
    "syndicateLowCrimeMult": "CRIMINAL_SYNDICATE_LOW_CRIME_MULT",
    "maxCrime": "MAX_PLANET_CRIME",
    "empireSizePerOffice": "EMPIRE_SIZE_FROM_BRANCH_OFFICES",
    "aiMinWorth": "AI_MIN_BRANCH_OFFICE_WORTH_TO_ESTABLISH",
}
CAPITAL_FILE = "common/buildings/00_capital_buildings.txt"
CAPITAL_SLOT_KEY = "branch_office_target_max_buildings_add"
CHARTER_MODIFIER = "imperial_charter"  # M51d: common/buildings/14_branch_office_buildings.txt:3873
SUPPORTED_OWNER_TRIGGERS = {"is_illegal_criminal", "is_legit_or_legal_criminal", "has_valid_civic"}


def strip_comments(text: str) -> str:
    return re.sub(r"#.*", "", text)


def job_names() -> tuple[list[dict[str, Any]], dict[str, str]]:
    jobs = [tables_economy.job_row(job_id, category, key) for job_id, (category, key) in tables_economy.JOB_MANIFEST.items()]
    return jobs, tables_economy.JOB_NAMES


def classify_potential(key: str, potential: Any) -> dict[str, Any]:
    row: dict[str, Any] = {"ownerNeeds": [], "hostExcluded": [], "unsupported": []}
    for name, value in source.pairs(potential):
        if name == "has_branch_office":
            continue
        if name == "branch_office_owner" and isinstance(value, list):
            atoms = atoms_of(source.pairs(value))
            if atoms is None:
                row["unsupported"].append("branch_office_owner")
            else:
                row["ownerNeeds"] += atoms
        elif name == "NOR" and isinstance(value, list):
            for inner, klass in source.pairs(value):
                ours = renames.planet_class(str(klass)) if inner == "is_planet_class" else None
                if ours is None:
                    row["unsupported"].append(f"NOR.{inner}")
                else:
                    row["hostExcluded"].append(ours)
        elif name == "is_artificial" and value == "no":
            row["hostNotArtificial"] = True
        else:
            row["unsupported"].append(name)
    return row


def atoms_of(items: list[tuple[str, Any]]) -> list[dict[str, Any]] | None:
    atoms: list[dict[str, Any]] = []
    for name, value in items:
        if name in ("exists", "always"):
            continue
        if name in ("has_valid_civic", "has_civic") and isinstance(value, str):
            atoms.append({"kind": "civic", "civics": [renames.generic(value)]})
        elif name == "has_origin" and isinstance(value, str):
            atoms.append({"kind": "origin", "origin": renames.generic(value), "value": True})
        elif name == "is_criminal_syndicate":
            atoms.append({"kind": "syndicate", "value": value == "yes"})
        elif name == "is_legit_or_legal_criminal":
            atoms.append({"kind": "legit", "value": value == "yes"})
        elif name == "is_illegal_criminal":
            atoms.append({"kind": "illegal", "value": value == "yes"})
        elif name == "NOT" and isinstance(value, list):
            inner = atoms_of(value)
            if inner is None or len(inner) != 1 or inner[0]["kind"] not in ("legit", "illegal", "syndicate", "origin"):
                return None
            atoms.append({**inner[0], "value": not inner[0]["value"]})
        elif name == "OR" and isinstance(value, list):
            pairs = source.pairs(value)
            if pairs and all(key in ("has_valid_civic", "has_civic") for key, _ in pairs):
                atoms.append({"kind": "civic", "civics": [renames.generic(str(raw)) for _, raw in pairs]})
            elif pairs and all(key in ("has_valid_civic", "has_civic") or (key, raw) == ("has_modifier", CHARTER_MODIFIER) for key, raw in pairs):
                atoms.append({"kind": "civic-or-charter", "civics": [renames.generic(str(raw)) for key, raw in pairs if key != "has_modifier"]})
            elif pairs == [("is_criminal_syndicate", "no"), ("AND", [("is_criminal_syndicate", "yes"), ("is_legit_or_legal_criminal", "yes")])]:
                atoms.append({"kind": "legit", "value": True})
            else:
                return None
        elif name == "branch_office_owner" and isinstance(value, list):
            inner = atoms_of(source.pairs(value))
            if inner is None:
                return None
            atoms += inner
        else:
            return None
    return atoms


def condition_of(potential: Any) -> list[dict[str, Any]] | None:
    return atoms_of(source.pairs(potential))


def modifier_entries(items: list[tuple[str, str]], jobs: list[dict[str, Any]], names: dict[str, str], row: str) -> list[dict[str, Any]]:
    by_job = {entry["id"]: entry for entry in jobs}
    body = [("triggered_planet_modifier", [("potential", [("always", "yes")])] + [(key, raw) for key, raw in items])]
    return tables_buildings.building_modifiers(body, row, by_job, names)


def triggered(block: Any, jobs: list[dict[str, Any]], names: dict[str, str], row: dict[str, Any]) -> None:
    for key, value in block:
        if key not in ("triggered_planet_modifier", "triggered_country_modifier") or not isinstance(value, list):
            continue
        fields = source.named(value)
        condition = condition_of(fields.get("potential", []))
        if condition is None:
            report.drop_row(TABLE, row["id"], key, "non-civic potential")
            continue
        items = [(name, raw) for name, raw in source.pairs(value) if isinstance(raw, str) and name not in ("mult",)]
        scale = fields.get("mult")
        target = row["hostModifiers"] if key == "triggered_planet_modifier" else row["ownerModifiers"]
        if key == "triggered_planet_modifier":
            crime = [(name, raw) for name, raw in items if name in ("planet_crime_add", "planet_crime_floor_add")]
            rest = [(name, raw) for name, raw in items if name not in ("planet_crime_add", "planet_crime_floor_add") and not re.fullmatch(r"job_\w+_add", name)]
            for name, raw in crime:
                entry = {"amount": source.scalar(raw), "holdingScaled": isinstance(scale, str) and HOLDING_CRIME_SCALE in scale, "needs": condition}
                row["crime" if name == "planet_crime_add" else "crimeFloor"].append(entry)
            mapped = modifier_entries(rest, jobs, names, row["id"])
        else:
            rest = [(name, raw) for name, raw in items if not re.fullmatch(r"job_(?!capital_trader)\w+_add", name)]
            mapped = modifiers.map_modifiers(rest, TABLE, row["id"])
        for entry in mapped:
            target.append({**entry, "scaled": isinstance(scale, str) and VALUE_SCALE == scale, "needs": condition})


def cost_rows(resources: Any, row: dict[str, Any]) -> None:
    items = []
    for key, value in resources:
        call = inline.inline_call(value) if key == "inline_script" else None
        items.extend(inline.expand(call[0], call[1]) if call else [(key, value)])
    for key, value in items:
        if key == "cost" and isinstance(value, list):
            fields = source.named(value)
            trigger = fields.get("trigger")
            text = str(trigger)
            if "is_nomadic', 'yes'" in text:
                continue
            for resource, amount in source.pairs(value):
                ours = renames.resource(resource)
                if ours is not None and isinstance(amount, str):
                    row["cost"][ours] = row["cost"].get(ours, 0) + source.scalar(amount)
        elif key in ("produces", "upkeep") and isinstance(value, list):
            fields = source.named(value)
            scale = fields.get("mult")
            for resource, amount in source.pairs(value):
                ours = renames.resource(resource)
                if ours is None or not isinstance(amount, str):
                    continue
                if key == "upkeep":
                    row["upkeep"][ours] = row["upkeep"].get(ours, 0) + source.scalar(amount)
                else:
                    row["produces"].append({"resource": ours, "amount": source.scalar(amount), "scaled": scale == VALUE_SCALE})


def ai_weight(block: Any, row: dict[str, Any]) -> None:
    fields = source.named(block) if isinstance(block, list) else {}
    row["aiWeight"] = source.scalar(fields.get("factor", fields.get("weight")), 1)
    mult = fields.get("mult")
    tag = re.fullmatch(r"value:num_jobs_with_tag\|TAG\|(\w+)\|", mult) if isinstance(mult, str) else None
    row["aiJobTag"] = tag.group(1) if tag else ""
    row["aiIncome"] = []
    for name, value in block if isinstance(block, list) else []:
        if name != "modifier":
            continue
        inner = source.named(value)
        owner = source.named(inner.get("branch_office_owner", []))
        income = source.named(owner.get("has_monthly_income", []))
        resource = renames.resource(str(income.get("resource", "")))
        if resource is None:
            report.drop_weight_modifier(TABLE, f"{row['id']}:{list(owner)}")
            continue
        row["aiIncome"].append({"resource": resource, "atLeast": source.scalar(income["value"]), "factor": source.scalar(inner.get("factor", inner.get("weight")))})


def building_row(key: str, block: Any, jobs: list[dict[str, Any]], names: dict[str, str], techs: set[str]) -> dict[str, Any] | None:
    fields = source.named(block)
    row: dict[str, Any] = {
        "id": renames.generic(key),
        "buildDays": source.scalar(fields["base_buildtime"]),
        "cost": {},
        "upkeep": {},
        "produces": [],
        "jobs": {},
        "hostModifiers": [],
        "ownerModifiers": [],
        "crime": [],
        "crimeFloor": [],
        "convertTo": renames.generic(str(fields["convert_to"][0])) if isinstance(fields.get("convert_to"), list) and fields["convert_to"] else "",
        "prerequisites": [tables_technology.tech_id(tech) for tech in fields.get("prerequisites", []) if isinstance(tech, str)],
        "minPops": 0,
        "needsMajorCapital": False,
    }
    row.update(classify_potential(key, fields["potential"]))
    destroy = source.named(fields.get("destroy_trigger", []))
    row["destroyedBy"] = "" if not destroy else ("legit" if "is_legit_or_legal_criminal" in str(destroy) else "illegal" if "is_illegal_criminal" in str(destroy) else "other")
    allow = source.named(fields.get("allow", []))
    row["minPops"] = source.scalar(allow.get("pop_amount"), 0)
    row["needsMajorCapital"] = allow.get("has_major_upgraded_capital") == "yes"
    for name in allow:
        if name not in ("pop_amount", "has_major_upgraded_capital", "always", "custom_tooltip"):
            row["unsupported"].append(f"allow.{name}")
    if destroy and row["destroyedBy"] == "other":
        row["unsupported"].append("destroy_trigger")
    for item in block:
        if item[0] in ("on_built", "on_destroy") and item[1]:
            row["unsupported"].append(item[0])
    cost_rows(fields["resources"], row)
    for name, amount in inline.jobs_of(block, tables_buildings.EVERY_JOB).items():
        ours = names.get(name)
        if ours is None:
            report.unmapped_modifier(TABLE, row["id"], f"job_{name}_add")
        else:
            row["jobs"][ours] = row["jobs"].get(ours, 0) + amount
    triggered(block, jobs, names, row)
    plain_planet = [(name, raw) for name, raw in source.pairs(fields.get("planet_modifier", [])) if isinstance(raw, str)]
    row["hostModifiers"] += [{**entry, "scaled": False, "needs": []} for entry in modifier_entries(plain_planet, jobs, names, row["id"])]
    for name, bad in (("country_modifier", "country_modifier"),):
        if name in fields:
            report.unmapped_modifier(TABLE, row["id"], bad)
    ai_weight(fields.get("ai_weight", []), row)
    missing = [tech for tech in row["prerequisites"] if tech not in techs]
    if missing:
        report.exclude_row(TABLE, row["id"], f"prerequisite techs {missing} are not in the candidate tech tree")
        return None
    if row["unsupported"]:
        report.exclude_row(TABLE, row["id"], f"unsupported conditions {sorted(set(row['unsupported']))}")
        return None
    return row


def capital_slots() -> list[dict[str, Any]]:
    text = strip_comments((source.INSTALL / CAPITAL_FILE).read_text(encoding="utf-8-sig", errors="ignore"))
    rows = []
    for key, block in source.parse(CAPITAL_FILE):
        if not isinstance(block, list):
            continue
        body = str(block)
        found = re.findall(rf"\('{CAPITAL_SLOT_KEY}', '([\d.\-]+)'\)", body)
        if found:
            rows.append({"id": renames.generic(key), "slots": sum(float(value) for value in found)})
    assert CAPITAL_SLOT_KEY in text
    return rows


def host_crime() -> int:
    file, key = CRIMINAL_HOST_MODIFIER
    block = source.named(source.parse(file))[key]
    return source.scalar(source.named(block)["planet_crime_add"])


def crime_close() -> dict[str, float]:
    text = (source.INSTALL / "events/crime_events.txt").read_text(encoding="utf-8-sig")
    start = text.index("id = crime.1000")
    block = text[start : text.index("# Criminal Branch Office Closes (Planet Owner)")]
    odds = re.search(r"random_list = \{\s*(\d+) = \{\}\s*(\d+) = \{", block)
    delay = re.search(r"carrier_event = \{ id = crime\.1001 days = (\d+) random = (\d+) \}", block)
    cooldown = re.search(r"flag = criminal_branch_closed_cooldown days = (\d+)", text[start : start + 6000])
    if odds is None or delay is None or cooldown is None:
        raise SystemExit("crime.1000 changed")
    return {"crimeCloseChance": int(odds.group(2)) / (int(odds.group(1)) + int(odds.group(2))), "crimeCloseDays": int(delay.group(1)), "crimeCloseRandomDays": int(delay.group(2)), "criminalCooldownDays": int(cooldown.group(1))}


def extract_branch_offices() -> dict[str, Any]:
    jobs, names = job_names()
    techs = tables_technology.candidate_ids()
    rows = []
    for key, block in source.parse(BUILDING_FILE):
        if not isinstance(block, list) or not key.startswith("building_"):
            continue
        row = building_row(key, block, jobs, names, techs)
        if row is not None:
            row.pop("unsupported", None)
            rows.append(row)
    constants = {name: source.define(define) for name, define in DEFINES.items()}
    constants["criminalHostCrime"] = host_crime()
    constants.update(crime_close())
    return {"buildings": sorted(rows, key=lambda entry: entry["id"]), "capitalSlots": capital_slots(), "constants": [constants]}
