from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import inline
import modifiers
import renames
import report
import source
import tables_technology
import triggers
from source import cw

TABLE = "economy-buildings"
BUILDING_DIR = "common/buildings"
CANDIDATE_PREFIXES = ("01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "17", "20", "22", "23")  # M45: 22_extreme_frontiers_buildings; M40: 20_machine_age_buildings; M42b: 17_paragon_buildings
SKIPPED_FILES = {
    "00_capital_buildings": "capital tiers are extracted separately as capitalTiers",
    "00_example": "documentation only",
    "11_primitive_buildings": "primitive civilizations are not built",
    "12_event_buildings": "event rewards are not built",
    "13_fallen_empire_buildings": "fallen empires are not built",
    "14_branch_office_buildings": "branch offices need megacorp trade deals that are not built",
    "15_overlord_holdings": "overlord holdings are extracted separately as holdings.json (M34)",
    "16_first_contact_buildings": "first-contact scenarios are not built",
    "18_astral_planes_buildings": "astral rifts are not built",
    "19_cosmic_storm_buildings": "cosmic storms are not built",
    "21_grand_archive_buildings": "the grand archive is not built",
    "21_wilderness_buildings": "wilderness empires are not built",
    "22_biogenesis_buildings": "biogenesis content is not built",
    "24_nomads_buildings": "nomadic empires are not built",
    "25_forceofwill_buildings": "force-of-will content is not built",
}
GESTALT = "gestalt-only job or housing model (drones, coordinators, hive or machine units) that is not built"
SPECIAL = "special world, origin or species content that is not built"
SKIPS = {
    "placed by a Paragons event with no build time (the Beholder planet and Azaryn terraform content is not modelled, M42b)": ["building_the_beholder", "building_contained_ecosphere"],  # M42b
    GESTALT: [
        "building_spawning_pool", "building_offspring_nest",
        "building_uplink_node", "building_network_junction", "building_system_conflux",
        "building_hive_node", "building_hive_cluster", "building_hive_confluence", "building_toxic_bath_hive",
        "building_toxic_bath_machine",
    ],
    "pop-modification, cloning or automation systems that are not built": [
        "building_necrophage_elevation_chamber", "building_necrophage_house_of_apotheosis",
        "building_clone_army_clone_vat", "building_posthumous_employment_center",
    ],
    "tech-tooltip building for the district automation bonus (potential = always no) that is not built": [
        "building_automation_1", "building_automation_2",
    ],
    "slavery, knights, psionics or terraforming systems that are not built": [
        "building_slave_processing", "building_overseer_homes", "building_order_keep", "building_order_castle",
        "building_gaiaseeders_1", "building_gaiaseeders_2", "building_gaiaseeders_3", "building_gaiaseeders_4",
        "building_gaiaseeders_pc_gaia", "building_volcanic_forge_1", "building_volcanic_forge_2",
    ],
    SPECIAL: [
        "building_baol_organic_plant", "building_resource_silo", "building_offworld_expedition_hub",
        "building_betharian_power_plant", "building_shroud_observatory_1", "building_shroud_observatory_2", "building_shroud_observatory_3",
        "building_vultaum_reality_computer", "building_ranger_lodge", "building_xeno_zoo",
        "building_toxic_bath", "building_dread_encampment", "building_league_offices",
        "building_organic_sanctuary", "building_organic_paradise", "building_trophy_vault",
    ],
    "Synaptic Lathe family on the cosmogenesis world, owned by the cosmogenesis crisis (M41)": [  # M40
        "building_lathe_capital", "building_lathe_major_capital", "building_lathe_super_capital", "building_lathe_resonator", "building_lathe_stabilisator",
        "building_lathe_overclocker", "building_lathe_preserver", "building_lathe_reactor", "building_lathe_life_support", "building_lathe_cogitator", "building_lathe_validator",
    ],
    "origin placeholder with no effect (tooltip only, can_build = no, no build time; 20_machine_age_buildings.txt:1421)": ["building_abandoned_gene_clinic"],  # M40
    "civic- or origin-gated variant of the unity-culture building family, or a relic vault, that is not built": [
        "building_galactic_memorial_1", "building_galactic_memorial_2", "building_galactic_memorial_3", "building_simulation_1",
        "building_simulation_2", "building_simulation_3", "building_corporate_monument", "building_corporate_site",
        "building_corporate_forum", "building_sensorium_1", "building_sensorium_2", "building_sensorium_3",
        "building_autocurating_vault", "building_corporate_vault", "building_alpha_hub", "building_citadel_of_faith",
        "building_sacrificial_temple_1", "building_sacrificial_temple_2", "building_sacrificial_temple_3",
    ],
}
SKIP = {key: reason for reason, keys in SKIPS.items() for key in keys}
UNBUILT_CIVICS = {"civic_dystopian_society"}
SWAP_VARIANT_TRIGGERS = {"enforcer_is_educator_trigger": False, "healthcare_is_genomic_researcher_trigger": False, "industrial_jobs_are_catalytic_trigger": False}
UNBUILT_PLANET_CLASS_VARIANTS = {"pc_shattered_ring_habitable"}
ABSENT_MODIFIER_SCALES = ("colony.modifier:", "owner.modifier:")
JOB_ALIASES = {"technicians": "technician", "metallurgists": "metallurgist", "doctors": "healthcare"}
HANDLED_MODIFIERS = {"planet_housing_add", "planet_amenities_add", "planet_amenities_no_happiness_add"}
RESOURCE_PATTERN = "|".join(sorted(renames.RESOURCES, key=len, reverse=True))
JOB_UPKEEP_KEY = re.compile(r"^planet_(?P<job>[a-z_]+?)_upkeep_mult$")
JOB_UPKEEP_ADD_KEY = re.compile(rf"^planet_(?P<job>[a-z_]+?)_(?P<resource>{RESOURCE_PATTERN})_upkeep_add$")
INDUSTRIAL_JOB_KEY = re.compile(rf"^industrial_jobs_(?P<resource>{RESOURCE_PATTERN})_produces_add$")
INDUSTRIAL_JOBS = ("metallurgist", "artisan")

RESEARCH_JOBS = ("researcher:physics", "researcher:society", "researcher:engineering")
JOB_OUTPUT_KEY = re.compile(rf"^planet_(?P<job>[a-z_]+?)_(?P<resource>{RESOURCE_PATTERN})_produces_add$")


class EveryJob(set):
    def __contains__(self, item: object) -> bool:
        return True


EVERY_JOB = EveryJob()


def candidate_files() -> list[str]:
    root = source.INSTALL / BUILDING_DIR
    chosen = []
    for path in sorted(root.glob("*.txt")):
        if path.stem in SKIPPED_FILES:
            report.exclude_row(TABLE, f"file:{path.stem}", SKIPPED_FILES[path.stem])
        elif path.stem[:2] in CANDIDATE_PREFIXES:
            chosen.append(f"{BUILDING_DIR}/{path.name}")
        else:
            raise SystemExit(f"{path.name} is neither a candidate nor in SKIPPED_FILES")
    return chosen


def guard(fields: dict[str, Any]) -> tuple[dict[str, Any], list[str]]:
    parts = []
    dropped = []
    with triggers.building_mode():
        for field in ("potential", "allow"):
            for chain in triggers.chains(triggers.without_absent_flags(fields.get(field, []))):
                predicate, unknown = triggers.compile_condition(chain)
                if predicate is None:
                    dropped.append(unknown or "?")
                else:
                    parts.append(predicate)
    return triggers.conjunction(parts), dropped


def expanded(block: Any) -> list[Any]:
    result: list[Any] = []
    for item in block:
        key, value = item
        call = inline.inline_call(value) if key == "inline_script" else None
        if call:
            try:
                result.extend(expanded(inline.expand(call[0], call[1])))
            except FileNotFoundError:
                result.append(item)
        else:
            result.append(item)
    return result


def swap_cleaned(value: Any) -> Any:
    if not isinstance(value, list) or all(isinstance(item, str) for item in value):
        return value
    cleaned = []
    for item in value:
        key, child = item
        if key == "has_valid_civic" and child in UNBUILT_CIVICS:
            cleaned.append(cw.Entry("always", "no", cw.op_of(item)))
        elif key == "is_planet_class" and child in UNBUILT_PLANET_CLASS_VARIANTS:
            cleaned.append(cw.Entry("always", "no", cw.op_of(item)))
        elif key in SWAP_VARIANT_TRIGGERS:
            wanted = "yes" if SWAP_VARIANT_TRIGGERS[key] else "no"
            cleaned.append(cw.Entry("always", "yes" if child == wanted else "no", cw.op_of(item)))
        else:
            cleaned.append(cw.Entry(key, swap_cleaned(child), cw.op_of(item)))
    return cleaned


def unconditional(item: Any) -> bool:
    scale = source.named(item[1]).get("mult")
    if isinstance(scale, str) and scale.startswith(ABSENT_MODIFIER_SCALES):
        return False
    with triggers.building_mode():
        predicate, unknown = triggers.compile_condition(triggers.without_absent_flags(swap_cleaned(source.named(item[1]).get("potential", []))))
    return predicate is not None and triggers.is_const(predicate, True)


def planet_modifier_pairs(block: Any) -> list[tuple[str, str]]:
    pairs: list[tuple[str, str]] = []
    for key, value in expanded(block):
        if key == "planet_modifier" and isinstance(value, list):
            pairs += [(name, raw) for name, raw in source.pairs(value) if isinstance(raw, str)]
        elif key == "triggered_planet_modifier" and isinstance(value, list) and unconditional((key, value)):
            inner = source.named(value).get("modifier", [item for item in value if item[0] not in ("potential", "mult")])
            pairs += [(name, raw) for name, raw in source.pairs(inner) if isinstance(raw, str)]
    return pairs


def job_ref(name: str, names: dict[str, str]) -> str | None:
    for candidate in (name, JOB_ALIASES.get(name, ""), name.removesuffix("s")):
        if candidate in names:
            return names[candidate]
    return None


def job_output_modifier(key: str, amount: float, jobs: dict[str, dict[str, Any]], names: dict[str, str]) -> tuple[str, float] | None:
    match = JOB_OUTPUT_KEY.match(key)
    if not match:
        return None
    job = job_ref(match.group("job"), names)
    resource = renames.resource(match.group("resource"))
    base = jobs[job]["produces"].get(resource) if job in jobs else None
    if job in jobs and resource is not None and not base:
        return f"job-extra:{job}:{resource}", amount
    if not base:
        return None
    return f"job-output:{job}", amount / base


def job_upkeep_add_modifier(key: str, amount: float, jobs: dict[str, dict[str, Any]], names: dict[str, str]) -> tuple[str, float] | None:
    match = JOB_UPKEEP_ADD_KEY.match(key)
    if not match:
        return None
    job = job_ref(match.group("job"), names)
    resource = renames.resource(match.group("resource"))
    base = jobs[job]["upkeep"].get(resource) if job in jobs else None
    return (f"job-upkeep:{job}", amount / base) if base else None


def building_modifiers(block: Any, row: str, jobs: dict[str, dict[str, Any]], names: dict[str, str]) -> list[dict[str, Any]]:
    mapped: dict[str, float] = {}
    leftover: list[tuple[str, str]] = []
    for key, raw in planet_modifier_pairs(block):
        if key in HANDLED_MODIFIERS or key.startswith(("job_", "district_")) and key.endswith(("_add", "_max_add")):
            continue
        amount = source.scalar(raw)
        if not isinstance(amount, (int, float)) or isinstance(amount, bool):
            report.unmapped_modifier(TABLE, row, key)
            continue
        job_key = job_output_modifier(key, amount, jobs, names)
        upkeep = JOB_UPKEEP_KEY.match(key)
        industrial = INDUSTRIAL_JOB_KEY.match(key)
        upkeep_add = job_upkeep_add_modifier(key, amount, jobs, names)
        if industrial:
            resource = renames.resource(industrial.group("resource"))
            for job in INDUSTRIAL_JOBS:
                mapped[f"job-extra:{job}:{resource}"] = mapped.get(f"job-extra:{job}:{resource}", 0) + amount
        elif upkeep_add:
            mapped[upkeep_add[0]] = mapped.get(upkeep_add[0], 0) + upkeep_add[1]
        elif JOB_UPKEEP_ADD_KEY.match(key):
            report.unmapped_modifier(TABLE, row, key)
        elif upkeep:
            targets = RESEARCH_JOBS if upkeep.group("job") in ("researcher", "researchers") else (job_ref(upkeep.group("job"), names),)
            for target in targets:
                if target is None:
                    report.unmapped_modifier(TABLE, row, key)
                else:
                    mapped[f"job-upkeep:{target}"] = mapped.get(f"job-upkeep:{target}", 0) + amount
        elif job_key:
            mapped[job_key[0]] = mapped.get(job_key[0], 0) + job_key[1]
        elif JOB_OUTPUT_KEY.match(key):
            report.unmapped_modifier(TABLE, row, key)
        else:
            leftover.append((key, raw))
    for entry in modifiers.map_modifiers(leftover, TABLE, row):
        mapped[entry["key"]] = mapped.get(entry["key"], 0) + entry["value"]
    for scope in ("country_modifier", "triggered_country_modifier"):
        if any(key == scope for key, _ in block):
            report.unmapped_modifier(TABLE, row, scope)
    return [{"key": key, "value": round(value, 6)} for key, value in mapped.items()]


def limit_of(fields: dict[str, Any], name: str) -> float:
    raw = fields.get(name)
    if isinstance(raw, list):
        raw = source.named(raw).get("base")
    value = source.scalar(raw, 0)
    return value if isinstance(value, (int, float)) and not isinstance(value, bool) else 0


def building_row(key: str, block: Any, jobs: dict[str, dict[str, Any]], names: dict[str, str]) -> dict[str, Any]:
    fields = source.named(block)
    resources = fields.get("resources", [])
    flat = {name: raw for name, raw in planet_modifier_pairs(block)}
    caps = {kind: source.scalar(flat[f"district_{kind}_max_add"]) for kind in ("generator", "mining", "farming") if f"district_{kind}_max_add" in flat}
    found = inline.jobs_of(block, EVERY_JOB)
    mapped_jobs = {}
    for name, amount in found.items():
        ours = names.get(name)
        if ours is None:
            report.unmapped_modifier(TABLE, renames.generic(key), f"job_{name}_add")
        else:
            mapped_jobs[ours] = amount
    upkeep = {renames.resource(k): v for k, v in inline.plain_amounts(resources, "upkeep").items() if renames.resource(k)}
    predicate, dropped = guard(fields)
    row_id = renames.generic(key)
    made, gate = flat_produces(resources)
    weight = source.scalar(fields.get("ai_weight_coefficient"), 1)
    if dropped:
        report.zero_weight(TABLE, row_id)
        weight = 0
    return {
        "id": row_id,
        "sets": [item for item in fields.get("building_sets", []) if isinstance(item, str)],
        "cost": {renames.resource(k): v for k, v in inline.cost_of(resources).items() if renames.resource(k)},
        "upkeep": upkeep,
        "produces": made,
        "gate": gate,
        "conditionalUpkeep": conditional_upkeep(resources, row_id),
        "growth": growth_terms(block, row_id),
        "housing": source.scalar(flat.get("planet_housing_add"), 0),
        "amenities": source.scalar(flat.get("planet_amenities_add"), 0) + source.scalar(flat.get("planet_amenities_no_happiness_add"), 0),
        "buildDays": source.scalar(fields["base_buildtime"]),
        "jobs": mapped_jobs,
        "districtCapAdd": caps,
        "modifiers": building_modifiers(block, row_id, jobs, names),
        "planetLimit": limit_of(fields, "planet_limit"),
        "empireLimit": limit_of(fields, "empire_limit"),
        "prerequisites": [tables_technology.tech_id(tech) for tech in fields.get("prerequisites", []) if isinstance(tech, str)],
        "upgrades": [renames.generic(name) for name in fields.get("upgrades", []) if isinstance(name, str)],
        "aiWeight": weight,
        "aiGuard": predicate,
    }


GROWTH_SCRIPT = "output/bonus_pop_growth"


def flat_produces(resources: Any) -> tuple[dict[str, float], list[str]]:
    made: dict[str, float] = {}
    gate: list[str] = []
    for name, value in (item for item in resources if isinstance(item, tuple)):
        if name != "produces" or not isinstance(value, list):
            continue
        for resource, amount in (item for item in value if isinstance(item, tuple)):
            if resource == "trigger":
                gate += [renames.resource(deficit) for deficit in re.findall(r"has_deficit', '(\w+)", str(amount)) if renames.resource(deficit)]
            elif isinstance(amount, str) and renames.resource(resource):
                made[renames.resource(resource)] = made.get(renames.resource(resource), 0) + source.scalar(amount)
    return made, sorted(set(gate))


EMPIRE_OPS = {"const", "and", "or", "not", "has-tradition", "species-archetype", "has-technology", "has-trait", "has-ethic", "has-civic", "has-origin", "has-authority", "machine-empire", "hive-empire", "has-ascension-perk", "has-policy-flag"}


def empire_only(predicate: Any) -> bool:
    if not isinstance(predicate, dict):
        return False
    if predicate["op"] not in EMPIRE_OPS:
        return False
    return all(empire_only(child) for child in ([predicate["arg"]] if "arg" in predicate else predicate.get("args", [])))


def conditional_upkeep(resources: Any, row_id: str) -> list[dict[str, Any]]:
    rows = []
    for name, value in (item for item in resources if isinstance(item, tuple)):
        if name != "upkeep" or not isinstance(value, list) or inline.plain_block(value):
            continue
        entries = [item for item in value if isinstance(item, tuple)]
        triggers_found = [sub for key, sub in entries if key == "trigger"]
        amounts = {renames.resource(k): source.scalar(v) for k, v in entries if k != "trigger" and isinstance(v, str) and renames.resource(k)}
        if not amounts or len(triggers_found) != 1:
            continue
        with triggers.building_mode():
            parts = []
            for chain in triggers.chains(triggers.without_absent_flags(triggers_found[0])):
                predicate, _ = triggers.compile_condition(chain)
                parts.append(predicate)
        if any(part is None or not empire_only(part) for part in parts):
            continue
        rows.append({"when": triggers.conjunction(parts), "upkeep": amounts})
    return rows


def growth_terms(block: Any, row_id: str) -> list[dict[str, Any]]:
    from clausewitz import parse_text

    terms = []
    for key, value in block:
        call = inline.inline_call(value) if key == "inline_script" else None
        if call is None or call[0] != GROWTH_SCRIPT:
            continue
        params = call[1]
        entries = parse_text(params["TRIGGER"].strip(chr(34))) if params.get("TRIGGER") else []
        with triggers.building_mode():
            parts = []
            for chain in triggers.chains(triggers.without_absent_flags(entries)):
                predicate, unknown = triggers.compile_condition(chain)
                if predicate is None:
                    raise SystemExit(f"{row_id}: bonus_pop_growth trigger {unknown} is not modelled")
                parts.append(predicate)
        terms.append({"when": triggers.conjunction(parts), "amount": source.scalar(params["AMOUNT"])})
    return terms


def has_effect(row: dict[str, Any]) -> bool:
    return bool(row["jobs"] or row["modifiers"] or row["housing"] or row["amenities"] or row["districtCapAdd"] or row["produces"] or row["growth"])


def extract_buildings(jobs: list[dict[str, Any]], names: dict[str, str]) -> list[dict[str, Any]]:
    by_job = {row["id"]: row for row in jobs}
    techs = tables_technology.candidate_ids()
    rows: list[dict[str, Any]] = []
    seen = set()
    for relative in candidate_files():
        for key, block in source.parse(relative):
            if not isinstance(block, list) or not key.startswith("building_"):
                continue
            seen.add(key)
            if key in SKIP:
                report.exclude_row(TABLE, renames.generic(key), SKIP[key])
                continue
            row = building_row(key, block, by_job, names)
            missing = [tech for tech in row["prerequisites"] if tech not in techs]
            if missing:
                report.exclude_row(TABLE, row["id"], f"prerequisite techs {missing} are not in the candidate tech tree")
            elif not has_effect(row):
                report.exclude_row(TABLE, row["id"], "no modelled effect (no jobs, modifiers, housing, amenities or district caps)")
            else:
                rows.append(row)
    unknown = sorted(set(SKIP) - seen)
    if unknown:
        raise SystemExit(f"SKIP names keys that do not exist: {unknown}")
    kept = {row["id"] for row in rows}
    for row in rows:
        row["upgrades"] = [name for name in row["upgrades"] if name in kept]
    return rows
