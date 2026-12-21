from __future__ import annotations

from typing import Any

import inline
import modifiers
import renames
import report
import source
import tables_buildings
import triggers
from source import cw

JOB_FILES = {
    "ruler": "common/pop_jobs/01_ruler_jobs.txt",
    "specialist": "common/pop_jobs/02_specialist_jobs.txt",
    "worker": "common/pop_jobs/03_worker_jobs.txt",
}
JOB_MANIFEST = {
    "farmer": ("worker", "farmer"),
    "miner": ("worker", "miner"),
    "technician": ("worker", "technician"),
    "clerk": ("worker", "clerk"),
    "artisan": ("specialist", "artisan"),
    "metallurgist": ("specialist", "foundry"),
    "researcher:physics": ("specialist", "physicist"),
    "researcher:society": ("specialist", "biologist"),
    "researcher:engineering": ("specialist", "engineer"),
    "trader": ("specialist", "trader"),
    "bureaucrat": ("specialist", "bureaucrat"),
    "entertainer": ("specialist", "entertainer"),
    "soldier": ("specialist", "soldier"),
    "politician": ("ruler", "politician"),
    "roboticist": ("specialist", "roboticist"),
    "colonist": ("worker", "colonist"),
    "healthcare": ("specialist", "healthcare"),
    "enforcer": ("specialist", "enforcer"),
    "telepath": ("specialist", "telepath"),
    "culture-worker": ("specialist", "culture_worker"),
    "criminal": ("worker", "criminal"),
    "deviant-drone": ("worker", "deviant_drone"),
    "corrupt-drone": ("worker", "corrupt_drone"),
    "resort-worker": ("specialist", "resort_worker"),
    "slave-overseer": ("worker", "slave_overseer"),
    "augmentor": ("specialist", "augmentor"),  # M40
    "identity-designer": ("specialist", "identity_designer"),  # M40
}
OTHER_FILE_JOBS = {"criminal", "deviant-drone", "corrupt-drone", "slave-overseer"}
MACHINE_AGE_JOB_FILE = "common/pop_jobs/13_machine_age_jobs.txt"  # M40
MACHINE_AGE_JOBS = {"augmentor", "identity-designer"}  # M40
PATROL_DRONE_FILE = "common/pop_jobs/04_gestalt_jobs.txt"
ENFORCER_SCRIPT = "jobs/enforcers_add"
EXPANDED_JOBS = {"healthcare", "enforcer", "culture-worker", "slave-overseer", "telepath"}
JOB_NAMES = {raw: ours for ours, (_, raw) in JOB_MANIFEST.items()} | {ours: ours for ours in JOB_MANIFEST} | {"patrol_drone": "enforcer"}
POP_CATEGORY_FILE = "common/pop_categories/00_social_classes.txt"
COLONIST_JOB_SCRIPT = "shroud/jobs/colonist_job"
COLONIST_ADD_SCRIPT = "shroud/jobs/colonist_add"
TELEPATH_JOB_SCRIPT = "jobs/job_telepath"
STATIC_MODIFIER_FILE = "common/static_modifiers/00_static_modifiers.txt"
LOW_HABITABILITY_MODIFIER = "pop_low_habitability"
LOW_HABITABILITY_KEYS = {
    "growth": "logistic_growth_mult",
    "workforce": "pop_bonus_workforce_mult",
    "amenitiesUse": "pop_amenities_usage_mult",
    "upkeep": "planet_pops_upkeep_mult",
}
RESOURCE_BLOCK_NAMES = ("produces", "upkeep")
JOB_TRIGGER_OPS = {
    "const", "and", "or", "not", "has-ethic", "has-authority", "has-civic", "has-valid-civic", "has-origin", "species-archetype",
    "gestalt", "machine-empire", "hive-empire", "megacorp", "regular-empire", "has-tradition", "has-building",
    "has-deposit", "planet-class", "climate", "has-colony-modifier", "has-trait",  # M40
    "has-holding", "has-designation",
}
DISTRICT_FILES = {
    "city": ("common/districts/00_urban_districts.txt", "district_city"),
    "generator": ("common/districts/02_rural_districts.txt", "district_generator"),
    "mining": ("common/districts/02_rural_districts.txt", "district_mining"),
    "farming": ("common/districts/02_rural_districts.txt", "district_farming"),
    "arcology-housing": ("common/districts/01_arcology_districts.txt", "district_arcology_housing"),
}
ZONE_FILE = "common/zones/00_zones.txt"
ZONE_SLOT_FILE = "common/zone_slots/00_zone_slots.txt"
ZONE_MANIFEST = [
    "zone_default", "zone_urban", "zone_trade", "zone_fortress", "zone_industrial", "zone_foundry",
    "zone_factory", "zone_research_unity", "zone_research", "zone_research_physics", "zone_research_society", "zone_research_engineering",
    "zone_unity", "zone_minerals", "zone_energy", "zone_food",
]
SLOT_MANIFEST = {
    "slot_city_government": "government",
    "slot_city_01": "city-1",
    "slot_city_02": "city-2",
    "slot_minerals": "minerals",
    "slot_energy": "energy",
    "slot_food": "food",
}
SLOT_DISTRICT = {
    "government": "city", "city-1": "city", "city-2": "city",
    "minerals": "mining", "energy": "generator", "food": "farming",
}
CAPITAL_FILE = "common/buildings/00_capital_buildings.txt"
CAPITAL_MANIFEST = ["building_colony_shelter", "building_capital", "building_major_capital", "building_system_capital"]
CAPITAL_VARIANTS = {"building_resort_capital": ("resort-colony", "resort-worker"), "building_slave_capital": ("slave-colony", "slave-overseer")}
POLITICIAN_SCRIPT = "jobs/politician_add"
RESOURCE_FILE = "common/strategic_resources/00_strategic_resources.txt"
UNSTORED_RESOURCES: set[str] = set()
ARTIFACT_STOCK = "minor-artifacts"  # M29b
POP_UPKEEP_FILE = "common/traits/02_species_traits_basic_characteristics.txt"
POP_UPKEEP_TRAITS = {"biological": "trait_organic", "lithoid": "trait_lithoid", "machine": "trait_machine_unit", "robot": "trait_mechanical"}
UNMODELLED_UPKEEP_TRIGGERS = ("is_phototrophic', 'yes'", "trait_cybernetic")
CIVILIAN_FILE = "common/pop_jobs/00_other_jobs.txt"
GROWTH_DEFINES = {
    "growthRate": "LOGISTIC_POP_GROWTH_R",
    "growthFloor": "LOGISTIC_POP_GROWTH_FLOOR",
    "growthMinPops": "LOGISTIC_POP_GROWTH_MIN_POPS",
    "colonyPopsRequired": "COLONY_POPS_REQUIRED",
    "colonyMonthlyGrowth": "COLONY_MONTHLY_GROWTH",
    "colonyBombardmentDamage": "COLONY_BOMBARDMENT_DAMAGE",
    "zoneBuildingSlots": "DEFAULT_MAX_PLANET_BUILDINGS_PER_ZONE",
    "districtsBase": "NUM_DISTRICTS_BASE",
    "districtsPerPlanetSize": "NUM_DISTRICTS_FROM_PLANET_SIZE",
    "overcrowdingNoGrowth": "OVERCROWDING_NO_GROWTH_THRESHOLD",
    "overcrowdingNoGrowthAbsolute": "OVERCROWDING_ABSOLUTE_THRESHOLD_FOR_NO_GROWTH",
    "aiPlanetAmenityTarget": "AI_PLANET_AMENITY_TARGET",
    "aiPlanetHousingTargetBufferFactor": "AI_PLANET_HOUSING_TARGET_BUFFER_FACTOR",
    "aiFreeJobsDistrictBuildCap": "AI_FREE_JOBS_DISTRICT_BUILD_CAP",
    "aiFreeJobsBuildingBuildCap": "AI_FREE_JOBS_BUILDING_BUILD_CAP",
}
HOUSING_TECH_POTENTIAL = "has_technology"
DOCUMENTED_CONSTANTS = {
    "unemployedNoGrowthShare": 0.07,
    "popsPerJob": 100,
    "outpostUpkeepEnergy": 1,
    "queueDaysPerMonth": 30,
}
JOB_TIE_ORDER = [
    "farmer", "technician", "miner", "politician", "entertainer", "metallurgist", "artisan", "roboticist",
    "researcher:physics", "researcher:society", "researcher:engineering", "trader", "bureaucrat", "soldier", "clerk",
    "colonist", "healthcare", "enforcer", "telepath", "culture-worker", "criminal", "deviant-drone", "corrupt-drone", "resort-worker", "slave-overseer", "augmentor", "identity-designer",
]
START_CAPITAL = {
    "pops": 4800,
    "capitalTier": 1,
    "districts": {"city": 2, "generator": 2, "mining": 2, "farming": 3},
    "zones": {
        "government": "default", "city-1": "research-unity", "city-2": "industrial",
        "minerals": "", "energy": "", "food": "",
    },
    "buildings": [{"slot": "city-2", "id": "factory-1"}],
    "stockpile": {
        "energy": 200, "minerals": 200, "alloys": 200, "food": 200, "trade": 200,
        "influence": 100, "consumer-goods": 100, "unity": 50,
    },
}

HAS_CIVIC = lambda civic: {"op": "has-civic", "value": civic}
USES_BIO = {"op": "has-flag", "value": "uses_bio_ships"}
INFERNAL = {"op": "species-class", "value": "infernal"}
CATALYTIC = ("catalytic-processing", "corporate-catalytic-processing", "hive-catalytic-processing", "machine-catalytic-processing")  # scripted_triggers/00_scripted_triggers.txt:4121
START_GRANTS = [  # give_starting_resources_effect, scripted_effects/01_start_of_game_effects.txt:3660-3745; regular empires only (the flat stockpile above is the actor and nomad grant)
    {"resource": "energy", "amount": 200, "when": {"op": "const", "value": True}},
    {"resource": "minerals", "amount": 200, "when": {"op": "const", "value": True}},
    {"resource": "alloys", "amount": 200, "when": {"op": "const", "value": True}},
    {"resource": "trade", "amount": 200, "when": {"op": "const", "value": True}},
    {"resource": "influence", "amount": 100, "when": {"op": "const", "value": True}},
    {"resource": "unity", "amount": 50, "when": {"op": "const", "value": True}},
    {"resource": "food", "amount": 200, "when": {"op": "or", "args": [USES_BIO, HAS_CIVIC("hive-cordyceptic-drones")]}},
    {"resource": "alloys", "amount": -50, "when": {"op": "or", "args": [USES_BIO, HAS_CIVIC("hive-cordyceptic-drones")]}},
    {"resource": "food", "amount": -200, "when": INFERNAL},
    {"resource": "minerals", "amount": 50, "when": INFERNAL},
    {"resource": "alloys", "amount": 50, "when": INFERNAL},
    {"resource": "food", "amount": 200, "when": {"op": "and", "args": [{"op": "not", "arg": INFERNAL}, {"op": "or", "args": [{"op": "species-archetype", "value": "biological"}, USES_BIO]}]}},  # country_uses_food_game_start, scripted_triggers/00_scripted_triggers_ai.txt:50
    {"resource": "consumer-goods", "amount": 100, "when": {"op": "or", "args": [{"op": "not", "arg": {"op": "gestalt", "value": True}}, HAS_CIVIC("machine-obsessional-directive"), HAS_CIVIC("machine-servitor")]}},  # :89
    {"resource": "food", "amount": 200, "when": {"op": "or", "args": [HAS_CIVIC(civic) for civic in CATALYTIC]}},
]


START_BUILDING_SCRIPTS = ("game_start/ethics", "game_start/civics")
START_BUILDING_EFFECTS = {
    "add_building": "government",
    "add_building_if_not_present": "government",
    "add_building_to_starting_research_unity_zone": "city-1",
    "add_building_to_starting_industry_zone": "city-2",
}


def start_building_rows(entries: Any, conditions: list[Any], kept: set[str], rows: list[dict[str, Any]]) -> None:
    chain: list[Any] = []
    for key, value in entries if isinstance(entries, list) else []:
        if key == "inline_script":
            call = inline.inline_call(value)
            if call is not None:
                start_building_rows(inline.expand(*call), conditions, kept, rows)
            continue
        if key in ("if", "else_if", "else"):
            if key == "if":
                chain = []
            limit = source.named(value).get("limit", []) if key != "else" else []
            compiled, unknown = triggers.compile_condition(limit)
            if compiled is None:
                report.exclude_row("startBuildings", str(unknown), "unknown trigger in a game_start limit")
                continue
            branch = conditions + [triggers.negation(prior) for prior in chain] + [compiled]
            chain.append(compiled)
            start_building_rows(value, branch, kept, rows)
            continue
        if key in START_BUILDING_EFFECTS:
            raw = value if isinstance(value, str) else source.named(value).get("BUILDING")
            if not isinstance(raw, str):
                continue
            building = renames.generic(raw.removeprefix("building_"))
            if building not in kept:
                report.exclude_row("startBuildings", building, "building not in the buildings table")
                continue
            rows.append({
                "id": building,
                "slot": START_BUILDING_EFFECTS[key],
                "onlyIfAbsent": key == "add_building_if_not_present",
                "condition": triggers.conjunction(list(conditions)),
            })


def start_buildings(kept: set[str]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for script in START_BUILDING_SCRIPTS:
        start_building_rows(inline.expand(script, {}), [], kept, rows)
    return rows


def tech_id(key: str) -> str:
    return renames.generic(key)


def rows_of(relative: str, keys: list[str]) -> dict[str, Any]:
    blocks = {key: block for key, block in source.parse(relative) if key in keys and isinstance(block, list)}
    missing = [key for key in keys if key not in blocks]
    if missing:
        raise SystemExit(f"{relative} lacks {missing}")
    return blocks


def amenity_amount(block: Any) -> float:
    total = 0.0
    for key, value in block:
        if key != "triggered_planet_modifier" or not isinstance(value, list):
            continue
        potential = source.named(value).get("potential")
        trivial = potential in inline.PLAIN_AMENITY_POTENTIALS
        amount = source.named(value).get("planet_amenities_add")
        if trivial and isinstance(amount, str):
            total += source.scalar(amount)
    return total


def expanded_job(block: Any) -> Any:
    for key, value in block:
        if key != "inline_script":
            continue
        call = inline.inline_call(value)
        if call and call[0] == COLONIST_JOB_SCRIPT:
            return inline.expand(call[0], call[1])
        if call and call[0] == TELEPATH_JOB_SCRIPT:
            return [item for item in block if item[0] != "inline_script"] + tables_buildings.expanded(inline.expand(call[0], call[1]))
    return block


def colonist_produces(resources: Any, job_id: str) -> dict[str, float]:
    produces: dict[str, float] = {}
    for name, value in resources:
        if name != "produces" or not isinstance(value, list):
            continue
        amounts = {resource: amount for resource, amount in value if resource != "trigger" and isinstance(amount, str)}
        trigger = repr(source.named(value).get("trigger", []))
        for resource, amount in amounts.items():
            ours = renames.resource(resource)
            if ours and "'is_lithoid_empire', 'no'" in trigger:
                produces[ours] = produces.get(ours, 0) + source.scalar(amount)
            else:
                report.exclude_row("economy-jobs", f"{job_id}:{resource}", "colonist variant for lithoid, infernal or machine empires")
    return produces


def job_modifiers(block: Any, job_id: str) -> list[dict[str, Any]]:
    mapped: list[dict[str, Any]] = []
    for key, value in block:
        if key == "planet_modifier" and isinstance(value, list):
            mapped += modifiers.map_modifiers(value, "economy-jobs", job_id)
    return mapped


def weight_of(block: Any) -> float:
    entries = source.named(block).get("weight", [])
    total = source.scalar(source.named(entries)["weight"])
    for key, value in entries:
        if key != "modifier" or not isinstance(value, list):
            continue
        if [name for name, _ in value] == ["factor"] and isinstance(value[0][1], str):
            total *= source.scalar(value[0][1])
    return total


def expanded_job_effects(block: Any, job_id: str) -> tuple[float, list[dict[str, Any]]]:
    amenities = 0.0
    pairs: list[tuple[str, str]] = []
    for key, value in tables_buildings.expanded(block):
        if key not in ("triggered_planet_modifier", "planet_modifier") or not isinstance(value, list):
            continue
        if key == "triggered_planet_modifier":
            if not tables_buildings.unconditional((key, value)):
                continue
        for name, raw in source.pairs(value):
            if not isinstance(raw, str) or name in ("mult", "potential"):
                continue
            if name == "planet_amenities_add":
                amenities += source.scalar(raw)
            elif not name.startswith("job_"):
                pairs.append((name, raw))
    return amenities, modifiers.map_modifiers(pairs, "economy-jobs", job_id)


def job_scopes(block: Any, job_id: str) -> list[Any]:
    prefixes = ("output/", "jobs/") if job_id in EXPANDED_JOBS else ("output/",)
    resources = source.named(block).get("resources", [])
    scopes = [resources]
    for name, value in resources:
        if name == "inline_script":
            call = inline.inline_call(value)
            if call and call[0].startswith(prefixes):
                scopes.append(inline.expand(call[0], call[1]))
    return scopes


def job_amounts(block: Any, job_id: str) -> tuple[dict[str, float], dict[str, float]]:
    resources = source.named(block).get("resources", [])
    produces: dict[str, float] = {}
    upkeep: dict[str, float] = {}
    for scope in job_scopes(block, job_id):
        for target, name in ((produces, "produces"), (upkeep, "upkeep")):
            for resource, amount in inline.plain_amounts(scope, name).items():
                ours = renames.resource(resource)
                if ours:
                    target[ours] = target.get(ours, 0) + amount
                else:
                    report.exclude_row("economy-jobs", f"{job_id}:{resource}", "resource outside the kept set")
    if job_id == "colonist":
        produces = colonist_produces(resources, job_id)
    return produces, upkeep


def predicate_ops(predicate: dict[str, Any]) -> set[str]:
    if predicate["op"] in ("and", "or"):
        return set().union(*(predicate_ops(arg) for arg in predicate["args"]))
    if predicate["op"] == "not":
        return predicate_ops(predicate["arg"])
    return {predicate["op"]}


def compiled_trigger(trigger: Any, job_id: str, field: str) -> dict[str, Any] | None:
    with triggers.government_dlcs(), triggers.job_mode():
        when, unknown = triggers.compile_condition(trigger)
    if when is None:
        report.drop_row("economy-jobs", job_id, field, unknown or "?")
        return None
    unsupported = predicate_ops(when) - JOB_TRIGGER_OPS
    if triggers.is_const(when, False):
        return None
    if unsupported:
        report.drop_row("economy-jobs", job_id, field, ", ".join(sorted(unsupported)))
        return None
    return when


def triggered_amounts(block: Any, job_id: str) -> list[dict[str, Any]]:
    rows = []
    for scope in job_scopes(block, job_id):
        for name, value in scope:
            if name not in RESOURCE_BLOCK_NAMES or not isinstance(value, list) or inline.plain_block(value):
                continue
            trigger = source.named(value).get("trigger")
            if trigger is None or job_id == "colonist":
                continue
            when = compiled_trigger(trigger, job_id, f"triggered {name}")
            if when is None:
                continue
            amounts = {}
            for resource, amount in inline.plain_amounts([(name, [item for item in value if item[0] != "trigger"])], name).items():
                ours = renames.resource(resource)
                if ours:
                    amounts[ours] = amount
            if amounts:
                rows.append({"when": when, "produces": amounts if name == "produces" else {}, "upkeep": amounts if name == "upkeep" else {}, "amenities": 0})
    for key, value in tables_buildings.expanded(block):
        if key != "triggered_planet_modifier" or not isinstance(value, list) or tables_buildings.unconditional((key, value)):
            continue
        amount = source.named(value).get("planet_amenities_add")
        potential = source.named(value).get("potential")
        if not isinstance(amount, str) or potential is None:
            continue
        when = compiled_trigger(potential, job_id, "triggered amenities")
        if when is not None:
            rows.append({"when": when, "produces": {}, "upkeep": {}, "amenities": source.scalar(amount)})
    return rows


def edict_fund_rows(block: Any) -> list[dict[str, Any]]:  # M57b
    rows = []
    for key, value in tables_buildings.expanded(block):
        if key != "triggered_country_modifier" or not isinstance(value, list):
            continue
        fields = source.named(value)
        if "country_edict_fund_add" not in fields:
            continue
        civics = [
            inner for name, outer in source.pairs(source.named(fields.get("potential", [])).get("owner?", []))
            for inner in ([outer] if name == "has_valid_civic" else [])
        ]
        if len(civics) != 1 or not str(fields.get("mult", "")).startswith("value:job_total_output_modifier"):
            report.exclude_row("economy-jobs", "edict-fund", "country edict fund bonus that does not depend on one civic and the job's output modifier")
            continue
        rows.append({"civic": renames.generic(civics[0]), "value": source.scalar(fields["country_edict_fund_add"])})
    return rows


def job_swaps(block: Any, job_id: str) -> list[dict[str, Any]]:  # swappable_data.swap_type: the job is renamed by the highest-weight swap whose trigger holds
    swaps = []
    for name, value in source.named(block).get("swappable_data", []):
        fields = source.named(value) if name == "swap_type" else {}
        if "name" not in fields or "trigger" not in fields:
            continue
        when = compiled_trigger(fields["trigger"], job_id, f"swap {fields['name']}")
        if when is not None:
            swaps.append({"id": renames.generic(fields["name"]), "weight": source.scalar(fields["weight"]), "when": when})
    return swaps


def job_file(job_id: str, category: str) -> str:
    if job_id in MACHINE_AGE_JOBS:  # M40
        return MACHINE_AGE_JOB_FILE
    return CIVILIAN_FILE if job_id in OTHER_FILE_JOBS else JOB_FILES[category]


def patrol_drone_modifiers() -> list[dict[str, Any]]:
    block = rows_of(PATROL_DRONE_FILE, ["patrol_drone"])["patrol_drone"]
    mapped: list[dict[str, Any]] = []
    for key, value in block:
        if key == "planet_modifier" and isinstance(value, list):
            mapped += [entry for entry in modifiers.map_modifiers(value, "economy-jobs", "enforcer:patrol_drone") if entry["key"] == "deviancy"]
    return mapped


def job_bases() -> dict[str, dict[str, Any]]:
    bases = {}
    for job_id, (category, key) in JOB_MANIFEST.items():
        produces, _ = job_amounts(expanded_job(rows_of(job_file(job_id, category), [key])[key]), job_id)
        bases[job_id] = {"produces": produces}
    return bases


def job_row(job_id: str, category: str, key: str) -> dict[str, Any]:
    block = expanded_job(rows_of(job_file(job_id, category), [key])[key])
    effects = expanded_job_effects(block, job_id) if job_id in EXPANDED_JOBS else None
    produces, upkeep = job_amounts(block, job_id)
    mapped = effects[1] if effects else job_modifiers(block, job_id) if job_id == "colonist" else []
    if job_id == "enforcer":
        mapped = mapped + patrol_drone_modifiers()
    return {
        "id": job_id,
        "category": category,
        "produces": produces,
        "upkeep": upkeep,
        "amenities": effects[0] if effects else amenity_amount(block),
        "modifiers": mapped,
        "triggered": triggered_amounts(block, job_id),
        "fund": edict_fund_rows(block),
        "swaps": job_swaps(block, job_id),
        "weight": weight_of(block),
    }


def category_ranks() -> dict[str, int]:
    return {key: source.scalar(source.named(block)["rank"]) for key, block in source.parse(POP_CATEGORY_FILE) if key in ("ruler", "specialist", "worker")}


def job_priority(jobs: list[dict[str, Any]]) -> list[str]:
    ranks = category_ranks()
    tie = {job: index for index, job in enumerate(JOB_TIE_ORDER)}
    ordered = sorted(jobs, key=lambda row: (-ranks[row["category"]], -row["weight"], tie[row["id"]]))
    return [row["id"] for row in ordered]


def low_habitability() -> dict[str, float]:
    block = source.named(source.named(source.parse(STATIC_MODIFIER_FILE))[LOW_HABITABILITY_MODIFIER])
    return {name: source.scalar(block[key]) for name, key in LOW_HABITABILITY_KEYS.items()}


def civilian_job() -> dict[str, Any]:
    for key, block in source.parse(CIVILIAN_FILE):
        if key != "civilian":
            continue
        resources = source.named(block)["resources"]
        produces = next(value for name, value in resources if name == "produces" and "trigger" not in source.named(value))
        hedonist_produces = next(value for name, value in resources if name == "produces" and "unity" in source.named(value))
        hedonist_upkeep = next(value for name, value in resources if name == "upkeep" and "trigger" in source.named(value))
        amenities = next(source.named(value)["planet_amenities_add"] for name, value in block if name == "triggered_planet_modifier" and "planet_amenities_add" in source.named(value))
        with triggers.government_dlcs():
            hedonist, _ = triggers.compile_condition([("is_pleasure_seeker_empire", "yes")])
            housing, _ = triggers.compile_condition([("is_pleasure_seeker_empire", "no"), ("NOT", [("has_valid_civic", "civic_dystopian_society")])])
        return {
            "trade": source.scalar(source.named(produces)["trade"]),
            "amenities": source.scalar(amenities),
            "amenitiesWhen": housing,
            "hedonist": {
                "when": hedonist,
                "unity": source.scalar(source.named(hedonist_produces)["unity"]),
                "consumerGoods": source.scalar(source.named(hedonist_upkeep)["consumer_goods"]),
            },
        }
    raise SystemExit("civilian job not found")


def stockpile_caps() -> dict[str, float]:
    caps = {}
    for key, block in source.parse(RESOURCE_FILE):
        ours = renames.resource(key)
        if not isinstance(block, list) or ours is None or ours in UNSTORED_RESOURCES:
            continue
        fields = source.named(block)
        if "max" in fields:
            caps[ours] = source.scalar(fields["max"])
    caps[ARTIFACT_STOCK] = source.scalar(source.named(source.named(source.parse(RESOURCE_FILE))["minor_artifacts"])["max"])  # M29b: strategic_resources minor_artifacts max 2000
    return caps


def pop_upkeep() -> list[dict[str, Any]]:
    traits = {key: block for key, block in source.parse(POP_UPKEEP_FILE) if isinstance(block, list)}
    rows = []
    for archetype, trait in POP_UPKEEP_TRAITS.items():
        for name, value in source.named(traits[trait])["resources"]:
            if name != "upkeep" or any(marker in repr(value) for marker in UNMODELLED_UPKEEP_TRIGGERS):
                continue
            for resource, amount in value:
                if resource != "trigger":
                    rows.append({"archetype": archetype, "resource": renames.resource(resource), "amount": source.scalar(amount)})
    return rows


def district_housing(block: Any) -> float:
    for key, value in block:
        if key == "planet_modifier" and "planet_housing_add" in source.named(value):
            return source.scalar(source.named(value)["planet_housing_add"])
    for key, value in block:
        if key == "triggered_planet_modifier":
            inner = source.named(source.named(value).get("modifier", []))
            if "planet_housing_add" in inner:
                return source.scalar(inner["planet_housing_add"])
    raise SystemExit("district has no housing")


def tech_housing(block: Any) -> list[dict[str, Any]]:
    rows = []
    for key, value in block:
        if key != "triggered_planet_modifier" or not isinstance(value, list):
            continue
        fields = source.named(value)
        amount = source.named(fields.get("modifier", [])).get("planet_housing_add")
        owner = source.named(source.named(fields.get("potential", [])).get("owner", []))
        tech = owner.get(HOUSING_TECH_POTENTIAL)
        if isinstance(tech, str) and isinstance(amount, str) and "has_valid_civic" not in owner:
            rows.append({"tech": tech_id(tech), "housing": source.scalar(amount)})
    return rows


def district_row(district: str, relative: str, key: str) -> dict[str, Any]:
    block = rows_of(relative, [key])[key]
    fields = source.named(block)
    resources = fields.get("resources", [])
    jobs = inline.jobs_of(block, {"technician", "miner", "farmer"})
    return {
        "id": district,
        "cost": inline.cost_of(resources),
        "buildDays": source.scalar(fields["base_buildtime"]),
        "housing": district_housing(block),
        "techHousing": tech_housing(block),
        "upkeep": inline.plain_amounts(resources, "upkeep"),
        "jobs": {JOB_RENAME.get(name, name): amount for name, amount in jobs.items()},
        "zoneSlots": [SLOT_MANIFEST[slot] for slot in fields.get("zone_slots", []) if slot in SLOT_MANIFEST],
        "prerequisites": [tech_id(tech) for tech in fields.get("prerequisites", []) if isinstance(tech, str)],
    }


JOB_RENAME = {raw: ours for raw, ours in JOB_NAMES.items() if raw != ours}
ZONE_JOBS = {
    "zone_default": {}, "zone_urban": {},
    "zone_trade": {"trader"}, "zone_fortress": {"soldier"},
    "zone_industrial": {"foundry", "artisan"}, "zone_foundry": {"foundry"}, "zone_factory": {"artisan"},
    "zone_research_unity": {"physicist", "biologist", "engineer", "bureaucrat"},
    "zone_research": {"physicist", "biologist", "engineer"}, "zone_unity": {"bureaucrat"},
    "zone_research_physics": {"physicist"}, "zone_research_society": {"biologist"}, "zone_research_engineering": {"engineer"},
    "zone_minerals": {"miner"}, "zone_energy": {"technician"}, "zone_food": {"farmer"},
}


def slot_rows() -> list[dict[str, Any]]:
    blocks = rows_of(ZONE_SLOT_FILE, list(SLOT_MANIFEST))
    rows = []
    for key, ours in SLOT_MANIFEST.items():
        text = repr(blocks[key])
        techs = [tech_id(tech) for tech in ("tech_mineral_purification_1", "tech_power_hub_1", "tech_food_processing_1") if tech in text]
        rows.append({
            "id": ours,
            "district": SLOT_DISTRICT[ours],
            "zoneSets": source.named(blocks[key]).get("included_zone_sets", []),
            "needsUpgradedCapital": "has_upgraded_capital" in text,
            "prerequisites": techs,
        })
    return rows


def zone_row(key: str, block: Any) -> dict[str, Any]:
    fields = source.named(block)
    expanded: list[Any] = []
    for name, value in block:
        if name == "inline_script":
            call = inline.inline_call(value)
            if call and call[0].startswith("zones/"):
                expanded += list(inline.expand(call[0], call[1]))
    jobs = inline.jobs_of(block, set(ZONE_JOBS[key]))
    housing = 0.0
    for name, value in list(block) + list(expanded):
        if name == "triggered_district_planet_modifier" and isinstance(value, list):
            amount = source.named(value).get("planet_housing_add")
            if isinstance(amount, str):
                housing = source.scalar(amount)
                break
    for name, value in list(block) + list(expanded):
        if name == "inline_script":
            call = inline.inline_call(value)
            if call and call[0] == "zones/shared_city_non_urban_zone_modifiers":
                housing = source.variable("zone_urban_housing_negative")
    merged = source.named(expanded) | fields
    building_sets = ["government"] if key == "zone_default" else sorted({
        item
        for name, value in list(block) + list(expanded)
        if name == "included_building_sets"
        for item in value
        if isinstance(item, str)
    })  # M27: union of every included_building_sets entry, so the automation sets reach rural zones
    return {
        "id": renames.generic(key),
        "zoneSets": fields.get("zone_sets", []),
        "jobs": {JOB_RENAME.get(name, name): amount for name, amount in jobs.items()},
        "housing": housing,
        "buildingSets": building_sets,
        "maxBuildings": source.scalar(merged["max_buildings"]) if "max_buildings" in merged else source.define("DEFAULT_MAX_PLANET_BUILDINGS_PER_ZONE"),
        "cost": {renames.resource(k): v for k, v in inline.cost_of(merged.get("resources", [])).items() if renames.resource(k)},
        "buildDays": source.scalar(merged.get("base_buildtime", "0")),
    }


def capital_job_scripts(block: Any) -> list[Any]:
    return [
        item for item in block
        if item[0] == "inline_script" and (inline.inline_call(item[1]) or ("", {}))[0] == "buildings/regular_empire_capital_jobs"
    ]


def colonist_jobs(block: Any) -> dict[str, float]:
    for key, value in block:
        call = inline.inline_call(value) if key == "inline_script" else None
        if call and call[0] == COLONIST_ADD_SCRIPT:
            return {"colonist": source.scalar(call[1]["AMOUNT"])}
    raise SystemExit("colony shelter lacks the colonist jobs script")


def enforcer_jobs(block: Any) -> dict[str, float]:
    for key, value in block:
        call = inline.inline_call(value) if key == "inline_script" else None
        if call and call[0] == ENFORCER_SCRIPT:
            return {"enforcer": source.scalar(call[1]["AMOUNT"])}
    raise SystemExit("capital building lacks the enforcer jobs script")


def promotion_pops(fields: dict[str, Any]) -> float:
    return source.scalar(source.named(fields.get("allow", [])).get("sapient_pop_amount"), 0)


def capital_rows() -> list[dict[str, Any]]:
    blocks = rows_of(CAPITAL_FILE, CAPITAL_MANIFEST)
    rows = []
    for tier, key in enumerate(CAPITAL_MANIFEST):
        block = blocks[key]
        fields = source.named(block)
        modifier = source.named(fields["planet_modifier"])
        resources = fields.get("resources", [])
        jobs = {**inline.jobs_of(capital_job_scripts(block), {"politician"}), **enforcer_jobs(block)} if tier > 0 else colonist_jobs(block)
        rows.append({
            "tier": tier,
            "id": renames.generic(key),
            "cost": {renames.resource(k): v for k, v in inline.cost_of(resources).items() if renames.resource(k)},
            "buildDays": source.scalar(fields.get("base_buildtime", "0")),
            "upkeep": inline.plain_amounts(resources, "upkeep"),
            "housing": source.scalar(modifier["planet_housing_add"]),
            "amenities": source.scalar(modifier["planet_amenities_add"]),
            "defenseArmies": source.scalar(modifier.get("planet_defense_armies_add", "0")),
            "promotionPops": promotion_pops(fields),
            "jobs": jobs,
            "prerequisites": [tech_id(tech) for tech in fields.get("prerequisites", []) if isinstance(tech, str)],
        })
    return rows


def variant_jobs(block: Any, job_id: str) -> dict[str, float]:
    jobs: dict[str, float] = {}
    for key, value in block:
        call = inline.inline_call(value) if key == "inline_script" else None
        if call and call[0] == POLITICIAN_SCRIPT:
            jobs["politician"] = source.scalar(call[1]["AMOUNT"])
    jobs[job_id] = source.scalar(source.named(source.named(block)["planet_modifier"])[f"job_{job_id.replace('-', '_')}_add"])
    return jobs


def capital_variants() -> list[dict[str, Any]]:
    blocks = rows_of(CAPITAL_FILE, list(CAPITAL_VARIANTS))
    rows = []
    for key, (modifier, job_id) in CAPITAL_VARIANTS.items():
        fields = source.named(blocks[key])
        planet = source.named(fields["planet_modifier"])
        rows.append({
            "id": renames.generic(key),
            "modifier": modifier,
            "tier": 1,
            "housing": source.scalar(planet["planet_housing_add"]),
            "amenities": source.scalar(planet["planet_amenities_add"]),
            "stability": source.scalar(planet.get("planet_stability_add", "0")),
            "upkeep": inline.plain_amounts(fields.get("resources", []), "upkeep"),
            "jobs": variant_jobs(blocks[key], job_id),
        })
    return rows


CAPITAL_SCRIPT = "common/inline_scripts/buildings/on_all_capital_buildings.txt"
CAPITAL_PRODUCTIVITY_TECH = "tech_capital_productivity_"
GAME_TIER_OFFSET = 1


def nested_values(block: Any, name: str) -> list[Any]:
    found: list[Any] = []
    for item in block if isinstance(block, list) else []:
        key, value = item[0], item[1]
        if key == name:
            found.append(item)
        elif isinstance(value, list):
            found.extend(nested_values(value, name))
    return found


def capital_productivity() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(CAPITAL_SCRIPT):
        if key != "triggered_planet_modifier" or not isinstance(block, list):
            continue
        techs = [item[1] for item in nested_values(block, "has_technology") if isinstance(item[1], str) and item[1].startswith(CAPITAL_PRODUCTIVITY_TECH)]
        tiers = nested_values(block, "capital_tier")
        amount = source.named(block).get("pop_bonus_workforce_mult")
        if not techs or amount is None:
            continue
        rows.append({
            "tech": tech_id(techs[0]),
            "minTier": int(source.scalar(tiers[0][1])) - GAME_TIER_OFFSET,
            "workforce": source.scalar(amount),
        })
    if len(rows) != 3:
        raise SystemExit(f"capital productivity rows: expected 3, found {rows}")
    return rows


def country_base() -> list[dict[str, Any]]:
    block = source.named(source.parse("common/country_types/00_country_types.txt"))["default"]
    for key, value in block:
        if key != "resources" or source.named(value).get("category") != "country_base":
            continue
        rows = []
        for name, produced in value:
            if name != "produces" or not isinstance(produced, list):
                continue
            amounts = {
                renames.resource(resource): source.scalar(amount)
                for resource, amount in produced
                if resource not in ("trigger", "mult") and isinstance(amount, str) and renames.resource(resource)
            }
            when, unknown = triggers.compile_condition(triggers.without_absent_flags(source.named(produced).get("trigger", [])))
            if when is None:
                raise SystemExit(f"country_base trigger uses {unknown}")
            if amounts and not triggers.is_const(when, False):
                rows.append({"when": when, "amounts": amounts})
        return rows
    raise SystemExit("country_base block not found")


def extract_economy() -> dict[str, Any]:
    jobs = [job_row(job_id, category, key) for job_id, (category, key) in JOB_MANIFEST.items()]
    districts = [district_row(name, *DISTRICT_FILES[name]) for name in DISTRICT_FILES]
    zone_blocks = rows_of(ZONE_FILE, ZONE_MANIFEST)
    zones = [zone_row(key, zone_blocks[key]) for key in ZONE_MANIFEST]
    buildings = tables_buildings.extract_buildings(jobs=jobs, names=JOB_NAMES)
    kept_ids = {row["id"] for row in buildings}
    for row in buildings:
        row["upgrades"] = [name for name in row["upgrades"] if name in kept_ids]
    kept_sets = {name for row in buildings for name in row["sets"]} | {"government"}
    for zone in zones:
        zone["buildingSets"] = [name for name in zone["buildingSets"] if name in kept_sets and name != "urban"]
    constants = {name: source.define(define) for name, define in GROWTH_DEFINES.items()}
    constants |= DOCUMENTED_CONSTANTS
    constants["countryBase"] = country_base()
    constants["civilianJob"] = civilian_job()
    constants["stockpileCaps"] = stockpile_caps()
    constants["popUpkeep"] = pop_upkeep()
    constants["jobPriority"] = job_priority(jobs)
    constants["amenityAiLimit"] = source.variable("amenity_ai_limit")
    constants["automatedWorkforceMax"] = source.define("AUTOMATED_WORKFORCE_MAX_PERC")  # M27
    constants["automationUpkeep"] = {  # M27
        category: source.variable(f"automation_upkeep_{name}") for category, name in (("worker", "worker"), ("specialist", "specialist"), ("ruler", "elite"))
    }
    constants["lowHabitability"] = low_habitability()
    constants["startingCapital"] = START_CAPITAL | {"conditionalBuildings": start_buildings(kept_ids), "grants": START_GRANTS}
    return {
        "jobs": jobs,
        "districts": districts,
        "zoneSlots": slot_rows(),
        "zones": zones,
        "buildings": buildings,
        "capitalTiers": capital_rows(),
        "capitalVariants": capital_variants(),
        "capitalProductivity": capital_productivity(),
        "constants": [constants],
    }
