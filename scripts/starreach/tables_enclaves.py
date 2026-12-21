from __future__ import annotations

import re
from typing import Any

import modifiers
import renames
import report
import source

PROJECT_FILES = ("common/special_projects/00_projects_1.txt", "common/special_projects/00_projects_2.txt", "common/special_projects/00_projects_3.txt")
ANOMALY_EVENT_FILES = tuple(f"events/anomaly_events_{index}.txt" for index in range(1, 5))
SITE_EVENT_FILES = ("events/ancient_relics_arcsite_events_1.txt", "events/ancient_relics_arcsite_events_2.txt")
LEVIATHAN_MODIFIER_FILE = "common/static_modifiers/03_static_modifiers_leviathans.txt"
OVERLORD_MODIFIER_FILE = "common/static_modifiers/16_static_modifiers_overlord.txt"
FESTIVAL_VARIABLE = ("events/leviathans_events_1.txt", "festivalDuration")
INITIALIZER_FILE = "common/solar_system_initializers/leviathans_system_initializers.txt"
LEVIATHAN_EVENTS = "events/leviathans_events_1.txt"
OVERLORD_EVENTS = "events/overlord_enclaves_events.txt"
OVERLORD_INITIALIZER_FILE = "common/solar_system_initializers/overlord_initializers.txt"  # M34
SALVAGER_INITIALIZER = "salvager_enclave_init_01"  # M34 line 12
SALVAGER_EFFECT = "create_salvager_enclave_country"  # M34 common/scripted_effects/enclave_effects.txt line 141
SHROUDWALKER_INITIALIZER = "shroudwalker_enclave_init_01"  # M46 overlord_initializers.txt line 483
SHROUDWALKER_EFFECT = "create_shroudwalker_enclave_country"  # M46 enclave_effects.txt line 224
STATIC_MODIFIER_FILE = "common/static_modifiers/00_static_modifiers.txt"
MERCENARY_EFFECT_FILE = "common/scripted_effects/enclave_effects.txt"
OVERLORD_TRIGGER_FILE = "common/scripted_triggers/00_scripted_triggers_overlord.txt"
CIVIC_DIR = "common/governments/civics"
PERK_DIR = "common/ascension_perks"
COUNTRY_IDS = {
    "NAME_Artisan_Troupe": "artisan",
    "NAME_Curator_Order": "curator",
    "NAME_XuraCorp": "xuracorp",
    "NAME_Riggan_Commerce_Exchange": "riggan",
    "NAME_Muutagan_Merchant_Guild": "muutagan",
}
TRADER_EVENTS = {"xuracorp": ("leviathans.130", "xur"), "riggan": ("leviathans.131", "rig"), "muutagan": ("leviathans.132", "mut")}
YEARLY_TRUST_EVENT = "leviathans.122"
TRADE_TIERS = range(1, 6)
DEPARTMENTS = {"physics_technology": "physics", "society_technology": "society", "engineering_technology": "engineering"}
SCIENCE_REQUIREMENTS = {"shipclass_science_ship", "leader", "skill"}
EVENT_START = re.compile(r"\n(?=(?:ship_event|country_event|planet_event|fleet_event)\s*=\s*\{)")
EVENT_ID = re.compile(r"\n\tid\s*=\s*([\w.]+)")

# Documented success tables: the files fire hand-written events on success, which are not ported (plans/starreach-m15-draft.md DP52).
# Each department keeps the reward kinds of the DP37 anomaly tables, weighted toward the resource the department researches.
SUCCESS_TABLES = {
    "physics": [
        (4, 0, {"kind": "resources", "resource": "energy"}),
        (2, 0, {"kind": "resources", "resource": "physics"}),
        (3, 1, {"kind": "tech"}),
        (2, 1, {"kind": "modifier", "key": "research-speed:all", "sign": 1}),
        (1, 2, {"kind": "ship"}),
        (1, 0, {"kind": "nothing"}),
    ],
    "society": [
        (4, 0, {"kind": "resources", "resource": "unity"}),
        (2, 0, {"kind": "resources", "resource": "society"}),
        (2, 1, {"kind": "tech"}),
        (2, 1, {"kind": "modifier", "key": "unity-output", "sign": 1}),
        (2, 2, {"kind": "leader"}),
        (1, 0, {"kind": "nothing"}),
    ],
    "engineering": [
        (4, 0, {"kind": "resources", "resource": "alloys"}),
        (2, 0, {"kind": "resources", "resource": "minerals"}),
        (2, 1, {"kind": "tech"}),
        (2, 2, {"kind": "deposit"}),
        (2, 2, {"kind": "ship"}),
        (1, 1, {"kind": "blocker"}),
        (1, 0, {"kind": "nothing"}),
    ],
}

# Offer rows. Each cost, duration and trust figure is cited to events/leviathans_events_1.txt (4.6.2):
#   artisan-patron: leviathans.310 (pop tiers 6000/12000/18000/24000 -> 1000..5000 energy, 3600 days, add_trust 20, modifier enclave_artist_patron)
#   artisan-festival: leviathans.330 (1000 energy, @festivalDuration days, add_trust 15, modifier enclave_artist_festival); option allow in leviathans.300: trust >= 50
#   curator-insight: leviathans.507 (500 energy, 3600 days, add_trust 20, modifier curator_insight); the empire-size multiplier edict_size_effect is dropped
# aiWeight is Documented: patron and insight give a standing output bonus for the same energy as the festival's happiness.
OFFERS = [
    {"id": "artisan-patron", "enclave": "artisan", "modifier": "enclave_artist_patron", "days": 3600, "trustGain": 20, "minTrust": 0, "aiWeight": 2,
     "costTiers": [{"minPops": 0, "cost": 1000}, {"minPops": 6000, "cost": 2000}, {"minPops": 12000, "cost": 3000}, {"minPops": 18000, "cost": 4000}, {"minPops": 24000, "cost": 5000}]},
    {"id": "artisan-festival", "enclave": "artisan", "modifier": "enclave_artist_festival", "days": None, "trustGain": 15, "minTrust": 50, "aiWeight": 1,
     "costTiers": [{"minPops": 0, "cost": 1000}]},
    {"id": "curator-insight", "enclave": "curator", "modifier": "curator_insight", "days": 3600, "trustGain": 20, "minTrust": 0, "aiWeight": 3,
     "costTiers": [{"minPops": 0, "cost": 500}]},
]
# M34 salvager offers (events/overlord_enclaves_events.txt, 4.6.2):
#   salvager-overdrive: enclave.335 option DEAL (trust >= 50 at line ~5826; 800 energy and 20 volatile motes; add_modifier salvager_overdrive days = 720; add_trust 5). The motes are dropped (offers take one resource) and the 1440-day service timeout is not kept: the offer is re-buyable once its 720 days end.
#   salvager-insight: enclave.345 (trust >= 10 at line ~4482; energy @SalvagerInsightEnergyCost -15 per pop-value scaled 1.25 early game, capped at 3000; alloys @SalvagerInsightAlloyCost -150; add_modifier salvager_insight years = 5; add_trust 5). The alloy cost folds into energy at one for one; the cap tiers below are 15 * pops / 100 * 1.25 from 2000 pops up to the 3000 cap reached at 16000 pops.
SALVAGER_OFFERS = [
    {"id": "salvager-overdrive", "enclave": "salvager", "modifier": "salvager_overdrive", "days": 720, "trustGain": 5, "minTrust": 50, "aiWeight": 2,
     "costTiers": [{"minPops": 0, "cost": 800}]},
    {"id": "salvager-insight", "enclave": "salvager", "modifier": "salvager_insight", "days": 1800, "trustGain": 5, "minTrust": 10, "aiWeight": 3,
     "costTiers": [{"minPops": pops, "cost": min(3000, round(15 * pops / 100 * 1.25)) + 150} for pops in range(0, 16001, 2000)]},
]
# M46 shroudwalker offers (events/overlord_enclaves_events.txt and shroud_events.txt, 4.6.2):
#   shroudwalker-psionic-theory: enclave.405 option h (shown at trust >= 60, allowed at trust >= 90, lines ~7157-7190) and shroud.5350 (1000 energy and 50 influence at 14701-14706, tech progress 0.25 at 14707, flag psionic_theory_help_received so once). The influence folds into energy (offers take one resource); the three other-ascension exclusions are not read.
#   shroudwalker-shroud-beacon: enclave.420 option b (energy 800 at 7480-7483, trust >= 40 at 7476-7478, +10 trust at 7488-7491, once via flag shroudwalker_enclave_bought_shroud_beacon at 7471). Deviation: the starbase building (shroud_beacon, 720 days, 00_starbase_buildings.txt:1086-1090) is replaced by an immediate shroud tunnel between the capital system and the enclave system (shroudwalker_enclave_starbase_create_shroud_tunnel, enclave_effects.txt:510-532); the tunnel is usable by every empire because the lane graph is global.
#   shroudwalker-divination: enclave.410 option b (energy -30 per divination_pop_value_var, influence -50 (04_scripted_variables_overlord.txt 67-68), +10 trust, flag divination_purchase 180 days) then enclave.4100 (5/5 random start of divination_locus or divination_visitors, factor 0.2 when the same one ran in the last 20 years). var = pop_amount x mult / 2 / 100 rounded to 10, capped at 300 above 30000 pops (mid-game mult 1.0, enclave.410 lines 7263-7330); the early and late multipliers (1.4 and 0.7) are not kept.
DIVINATION_ENERGY_PER_UNIT = 30
DIVINATION_INFLUENCE = 50
DIVINATION_POP_STEP = 2000
DIVINATION_POP_CAP = 30000
SHROUDWALKER_OFFERS = [
    {"id": "shroudwalker-psionic-theory", "enclave": "shroudwalker", "effect": "psionic-theory", "days": 36000, "trustGain": 0, "minTrust": 90, "aiWeight": 3,
     "costTiers": [{"minPops": 0, "cost": 1000 + 50}]},
    {"id": "shroudwalker-shroud-beacon", "enclave": "shroudwalker", "effect": "shroud-beacon", "days": 36000, "trustGain": 10, "minTrust": 40, "aiWeight": 2,
     "costTiers": [{"minPops": 0, "cost": 800}]},
    {"id": "shroudwalker-divination", "enclave": "shroudwalker", "effect": "divination", "days": 180, "trustGain": 10, "minTrust": 0, "aiWeight": 1,
     "costTiers": [{"minPops": pops, "cost": DIVINATION_ENERGY_PER_UNIT * min(300, round(pops / 200 / 10) * 10) + DIVINATION_INFLUENCE} for pops in range(0, DIVINATION_POP_CAP + 1, DIVINATION_POP_STEP)]},
]
EXCLUDED_OFFERS = {
    "shroudwalker-aid": "enclave.7100 hires a teacher leader with a hand-written trait event",
    "shroudwalker-insight": "enclave.7050 needs a nemesis crisis and a spy network",
    "shroudwalker-zro-technology": "enclave.7250 grants tech_mine_zro; zro is not modelled",
    "shroudwalker-open-rift": "needs Astral Planes (excluded from the port)",
    "salvager-scrap-fleet": "enclave.310 scraps a chosen fleet into alloys by its build cost; the model has no per-fleet scrap command",
    "salvager-reclaimed-vessels": "enclave.320 sells a single ship that spawns hand-built; actors run no ship purchase",
    "salvager-salvage-works": "enclave.330 builds a starbase building on the empire's starbase; starbases carry no enclave buildings",
    "salvager-commission-salvage": "enclave.340 starts a hand-written salvage special project",
    "salvager-master-salvager": "enclave.350 grants a leader skill reward through a hand-written event",
    "artisan-art-monument": "a per-planet decision modifier raising one planet's amenities; the model has no planet-level timed modifier",
    "artisan-art-college": "needs a shared system with a waystation ship (nomads)",
    "curator-scientist-and-information": "hand-written leader and story events (scientist, gestalt trait, intel, think tank, containment vessel, L-cluster clue, guardian information) with no mapped effect",
}
# Documented placement and fleet rules (everything else is read from the files):
# techTier: an enclave's AI has `tech = yes`, but actors run no research, so its designs come from a fixed early tier (tiers 2 and above jump to far stronger weapons than any regular empire fields).
# offerShares / rebuildMonths: three rentable fleets stand at home, each sized as a share of the mean regular-empire fleet power when it is built (the files
#   size them from the enclave's own alloy production, 250 a month at country_types line 1253, which is twenty times a regular empire's alloy income in the model,
#   so absolute sizes would price every fleet out of reach); a rented-out slot is refilled after rebuildMonths.
# prolongWindowDays: a contract may be extended in its last year.
# minJumps: enclaves keep the guardians' distance from every home (actors.json guardianSystemMinJumps); the files only bar fallen-empire and empire clusters (leviathans_system_initializers.txt 20-26), which the home distance approximates.
# foundingCheckMonths: the files give no AI trigger for decommissioning a fleet (it is a player button that fires on_establish_mercenary_enclave, 00_on_actions.txt 4955-4960), so an AI empire that meets every condition rolls enclave.2's DEAL/NODEAL weights once a year.
DOCUMENTED_CONSTANTS = {
    "techTier": 1,
    "offerShares": [0.1, 0.2, 0.4],
    "rebuildMonths": 12,
    "prolongWindowDays": 360,
    "minJumps": 4,
    "foundingCheckMonths": 12,
}
# hull weights mirror the marauder clan fleet shape: many small ships, few capital ships.
HULL_WEIGHTS = (("corvette", 4), ("destroyer", 4), ("cruiser", 2), ("battleship", 1))


def strip_comments(text: str) -> str:
    return re.sub(r"#.*", "", text)


def event_shares(files: tuple[str, ...]) -> tuple[int, int]:
    total = 0
    enabling = 0
    for file in files:
        text = strip_comments((source.INSTALL / file).read_text(encoding="utf-8-sig", errors="ignore"))
        for block in EVENT_START.split(text):
            if EVENT_ID.search(block) is None:
                continue
            total += 1
            enabling += "enable_special_project" in block
    return enabling, total


def project_cost(fields: dict[str, Any]) -> float:
    cost = fields.get("cost", 0)
    return source.scalar(source.named(cost).get("base"), 0) if isinstance(cost, list) else source.scalar(cost, 0)


SHIP_ROLES = {"shipclass_constructor": "construction", "shipclass_transport": "transport", "shipclass_science_ship": "survey", "shipclass_military": "military", "fleet_power": "military"}


def ship_role(fields: dict[str, Any]) -> str:  # `requirements` of a special project: the fleet that must be on site; "" needs neither ship nor leader (documentation.txt)
    needs = {item[0] for item in source.pairs(fields.get("requirements", []))}
    return next((role for need, role in SHIP_ROLES.items() if need in needs), "")


def project_rows() -> list[dict[str, Any]]:
    rows = []
    counts: dict[str, int] = {}
    for file in PROJECT_FILES:
        for key, block in source.parse(file):
            if key != "special_project" or not isinstance(block, list):
                continue
            fields = source.named(block)
            department = DEPARTMENTS.get(str(fields.get("tech_department", "")))
            if department is None:
                report.exclude_row("projects", "unassigned-project", "no research department")
                continue
            required = {item[0] for item in source.pairs(fields.get("requirements", []))}
            if not required <= SCIENCE_REQUIREMENTS:
                report.exclude_row("projects", f"{department}-project", "needs military ships, transports or armies beyond a science ship and a scientist")
                continue
            cost = project_cost(fields)
            days = source.scalar(fields.get("days_to_research"), 0)
            if cost <= 0 and days <= 0:
                report.exclude_row("projects", f"{department}-project", "neither a research cost nor days to research")
                continue
            counts[department] = counts.get(department, 0) + 1
            rows.append({"id": f"{department}-project-{counts[department]:03d}", "department": department, "days": days if cost <= 0 else 0, "cost": cost, "costPerLevel": 0, "story": False, "shipRole": ship_role(fields)})
    return rows


def success_tables() -> list[dict[str, Any]]:
    return [
        {"id": department, "outcomes": [{"weight": weight, "tier": tier, "reward": reward} for weight, tier, reward in table]}
        for department, table in SUCCESS_TABLES.items()
    ]


def extract_projects() -> dict[str, Any]:
    anomaly_enabling, anomaly_total = event_shares(ANOMALY_EVENT_FILES)
    site_enabling, site_total = event_shares(SITE_EVENT_FILES)
    constants = {
        "baseProgress": source.define("SPECIAL_PROJECT_BASE_PROGRESS"),
        "experience": source.define("LEADER_SCIENTIST_COMPLETED_SPECIAL_PROJECT_EXPERIENCE"),
        "anomalyChance": anomaly_enabling / anomaly_total,
        "siteChance": site_enabling / site_total,
        "anomalyEvents": anomaly_total,
        "anomalyProjectEvents": anomaly_enabling,
        "siteEvents": site_total,
        "siteProjectEvents": site_enabling,
    }
    import tables_distant_stars  # M25: story projects share the chain engine
    import tables_origin_chains  # ORIGINS24: the doorstep story projects
    import tables_paragon_chains  # M42b: the Paragons story projects

    return {"projects": project_rows() + tables_distant_stars.project_chain_rows() + tables_origin_chains.project_chain_rows() + tables_paragon_chains.project_chain_rows(), "successTables": success_tables(), "constants": [constants]}


def static_modifier(file: str, name: str) -> Any:
    return {key: value for key, value in source.parse(file) if isinstance(value, list)}[name]


def offer_rows() -> list[dict[str, Any]]:
    rows = []
    for offer in OFFERS:
        days = int(source.file_variable(*FESTIVAL_VARIABLE)) if offer["days"] is None else offer["days"]
        row = {key: value for key, value in offer.items() if key not in ("modifier", "days")}
        mapped = modifiers.map_modifiers(static_modifier(LEVIATHAN_MODIFIER_FILE, offer["modifier"]), "enclaves", offer["id"])
        rows.append({**row, "resource": "energy", "days": days, "modifiers": mapped, "flows": [], "exclusive": False, "yearlyTrust": 0, "effect": ""})
    for offer in SALVAGER_OFFERS:
        row = {key: value for key, value in offer.items() if key not in ("modifier", "days")}
        mapped = modifiers.map_modifiers(static_modifier(OVERLORD_MODIFIER_FILE, offer["modifier"]), "enclaves", offer["id"])
        rows.append({**row, "resource": "energy", "days": offer["days"], "modifiers": mapped, "flows": [], "exclusive": False, "yearlyTrust": 0, "effect": ""})
    for offer in SHROUDWALKER_OFFERS:  # M46
        rows.append({**offer, "resource": "energy", "modifiers": [], "flows": [], "exclusive": False, "yearlyTrust": 0})
    for name, reason in EXCLUDED_OFFERS.items():
        report.exclude_row("enclaves", name, reason)
    return rows


def hired_modifier(key: str) -> float:
    return source.scalar(source.named(static_modifier(OVERLORD_MODIFIER_FILE, "hired_mercenary_fleet_naval_cap_usage_no_galcom"))[key])


def merc_constants() -> dict[str, Any]:
    prefix = "MERCENARY_ENCLAVE_OFFER_FLEET_"
    names = {
        "rentDays": "RENT_DAYS",
        "prolongDays": "CONTRACT_PROLONGATION_DAYS",
        "canAffordFactor": "CAN_AFFORD_FACTOR",
        "powerScoreFactor": "POWER_SCORE_FACTOR",
        "costScoreFactor": "COST_SCORE_FACTOR",
        "remotenessScoreFactor": "REMOTENESS_SCORE_FACTOR",
        "chanceBase": "AI_CHANCE_TRHESHOLD",
        "chanceWar": "AI_CHANCE_INWAR_ADD",
        "chancePreparing": "AI_CHANCE_PREPARING_WAR_ADD",
        "powerToPrice": "POWER_TO_PRICE_FACTOR",
        "trustPriceFactor": "TRUST_PRICE_FACTOR",
        "trustThreshold": "TRUST_THRESHOLD",
        "landlordPriceFactor": "LANDLORD_OPINION_PRICE_FACTOR",
        "landlordThreshold": "LANDLORD_OPINION_THRESHOLD",
        "prolongPowerToPrice": "CONTRACT_PROLONGATION_POWER_TO_PRICE_FACTOR",
        "prolongTrustPriceFactor": "CONTRACT_PROLONGATION_TRUST_PRICE_FACTOR",
        "prolongTrustThreshold": "CONTRACT_PROLONGATION_TRUST_THRESHOLD",
        "prolongLandlordPriceFactor": "CONTRACT_PROLONGATION_LANDLORD_OPINION_PRICE_FACTOR",
        "prolongLandlordThreshold": "CONTRACT_PROLONGATION_LANDLORD_OPINION_THRESHOLD",
    }
    constants = {name: source.define(prefix + define) for name, define in names.items()}
    constants["capacityMax"] = source.define("COUNTRY_ENCLAVE_CAPACITY_MAX")
    constants["navalCapUsageMult"] = hired_modifier("mod_ship_naval_cap_usage_mult")
    constants["energyUpkeepMult"] = hired_modifier("ships_energy_upkeep_mult")
    return constants


def walk(value: Any, key: str, found: list[Any]) -> list[Any]:
    for item in value if isinstance(value, list) else []:
        if not isinstance(item, tuple):
            continue
        if item[0] == key:
            found.append(item[1])
        walk(item[1], key, found)
    return found


def event(file: str, event_id: str) -> list[Any]:
    for key, block in source.parse(file):
        if key.endswith("_event") and isinstance(block, list) and source.named(block).get("id") == event_id:
            return block
    raise KeyError(event_id)


def options(block: list[Any]) -> list[Any]:
    return [value for key, value in block if key == "option"]


def tier_of(name: str) -> int:
    return int(re.search(r"enclave_trade_(\d)_", name).group(1))


def yearly_trust(suffix: str) -> dict[int, float]:
    result: dict[int, float] = {}
    for switch in walk(source.named(event(LEVIATHAN_EVENTS, YEARLY_TRUST_EVENT))["immediate"], "switch", []):
        for key, value in switch:
            if key.endswith(f"_{suffix}"):
                result[tier_of(key)] = source.scalar(dict(walk(value, "add_trust", [])[0])["amount"])
    return result


def trade_flows(name: str) -> list[dict[str, Any]]:
    flows = []
    for key, raw in source.pairs(static_modifier(STATIC_MODIFIER_FILE, name)):
        match = re.fullmatch(r"monthly_trades_(\w+)_produces_add", key)
        resource = renames.resource(match.group(1)) if match else None
        if resource is None:
            report.unmapped_modifier("enclaves", name, key)
            continue
        flows.append({"resource": resource, "perMonth": source.scalar(raw)})
    return flows


def trader_offer_rows() -> list[dict[str, Any]]:
    rows = []
    for country, (event_id, suffix) in TRADER_EVENTS.items():
        yearly = yearly_trust(suffix)
        for option in options(event(LEVIATHAN_EVENTS, event_id)):
            added = walk(option, "add_modifier", [])
            if not added:
                continue
            fields = dict(added[0])
            tier = tier_of(fields["modifier"])
            rows.append({
                "id": f"{country}-deal-{tier}",
                "enclave": country,
                "resource": "energy",
                "days": source.scalar(fields["days"]),
                "trustGain": source.scalar(dict(walk(option, "add_trust", [])[0])["amount"]),
                "minTrust": 0,
                "aiWeight": tier,
                "exclusive": bool(walk(option, "NOR", [])),
                "effect": "",
                "yearlyTrust": yearly[tier],
                "costTiers": [{"minPops": 0, "cost": -source.scalar(dict(walk(option, "add_resource", [])[0])["energy"])}],
                "modifiers": [],
                "flows": trade_flows(fields["modifier"]),
            })
    return rows


def country_row(block: list[Any], country: str) -> dict[str, Any]:
    fields = source.named(block)
    ethics = [renames.ethic_id(value) for key, value in source.pairs(fields["ethos"]) if key == "ethic"]
    fanatic = [ethic for ethic in ethics if ethic is not None and ethic.startswith("fanatic-")]
    return {
        "id": country,
        "ethic": (fanatic or [ethic for ethic in ethics if ethic is not None])[0],
        "authority": renames.AUTHORITIES[fields["authority"]],
        "civic": renames.generic(source.pairs(fields["civics"])[0][1]),
    }


def star_row(block: list[Any]) -> dict[str, Any]:
    key = source.named(block)["class"]
    if key in renames.STAR_RANDOMIZERS:
        return {"kind": "randomizer", "id": renames.STAR_RANDOMIZERS[key]}
    return {"kind": "class", "id": renames.STAR_CLASSES[key]}


def system_rows() -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    countries: dict[str, dict[str, Any]] = {}
    systems = []
    for key, block in source.parse(INITIALIZER_FILE):
        created = walk(block, "create_country", []) if key.startswith("guardians_") and isinstance(block, list) else []
        if not created or source.named(created[0]).get("name") not in COUNTRY_IDS:
            continue
        country = country_row(created[0], COUNTRY_IDS[source.named(created[0])["name"]])
        countries.setdefault(country["id"], country)
        systems.append({"id": key.removeprefix("guardians_").replace("_", "-"), "country": country["id"], "star": star_row(block), "maxInstances": source.scalar(source.named(block)["max_instances"])})
    initializer = {key: value for key, value in source.parse(OVERLORD_INITIALIZER_FILE) if isinstance(value, list)}[SALVAGER_INITIALIZER]  # M34
    salvager = next(block for key, block in source.parse(MERCENARY_EFFECT_FILE) if key == SALVAGER_EFFECT)
    country = country_row(walk(salvager, "create_country", [])[0], "salvager")
    countries.setdefault("salvager", country)
    systems.append({"id": "salvager", "country": "salvager", "star": star_row(initializer), "maxInstances": source.scalar(source.named(initializer)["max_instances"])})
    walker_initializer = {key: value for key, value in source.parse(OVERLORD_INITIALIZER_FILE) if isinstance(value, list)}[SHROUDWALKER_INITIALIZER]  # M46
    walker = next(block for key, block in source.parse(MERCENARY_EFFECT_FILE) if key == SHROUDWALKER_EFFECT)
    countries.setdefault("shroudwalker", country_row(walk(walker, "create_country", [])[0], "shroudwalker"))
    systems.append({"id": "shroudwalker", "country": "shroudwalker", "star": star_row(walker_initializer), "maxInstances": source.scalar(source.named(walker_initializer)["max_instances"])})
    return list(countries.values()), systems


def founding_factors(chance: list[Any]) -> list[dict[str, Any]]:
    factors = []
    for key, value in chance:
        if key != "modifier":
            continue
        fields = source.named(value)
        owner = source.named(fields["owner"])
        factor = source.scalar(fields["factor"])
        if "is_fanatic_pacifist" in owner:
            factors.append({"kind": "ethic", "value": "fanatic-peaceful", "factor": factor})
        elif "is_megacorp" in owner:
            factors.append({"kind": "authority", "value": "corporate", "factor": factor})
        elif renames.ethic_id(owner["has_ethic"]) is None:
            report.exclude_row("enclaves", owner["has_ethic"], "ethic is not in the model")
        else:
            factors.append({"kind": "ethic", "value": renames.ethic_id(owner["has_ethic"]), "factor": factor})
    return factors


def capacity_rows() -> list[dict[str, Any]]:
    rows = []
    for kind, directory in (("civic", CIVIC_DIR), ("perk", PERK_DIR)):
        for key, block in source.parse_many(directory):
            amounts = walk(block, "country_enclave_capacity_add", []) if isinstance(block, list) else []
            if amounts:
                rows.append({"kind": kind, "id": renames.generic(key), "value": sum(source.scalar(amount) for amount in amounts)})
    return rows


def founding_constants() -> dict[str, Any]:
    chosen = event(OVERLORD_EVENTS, "enclave.2")
    deal, no_deal = (next(option for option in options(chosen) if source.named(option).get("name") == name) for name in ("DEAL", "NODEAL"))
    spend = {key: -source.scalar(value) for added in walk(deal, "add_resource", []) for key, value in added}
    militarist = source.named(next(value for key, value in source.named(no_deal)["ai_chance"] if key == "modifier"))
    text = (source.INSTALL / OVERLORD_TRIGGER_FILE).read_text(encoding="utf-8-sig")
    delay = walk(source.parse(MERCENARY_EFFECT_FILE), "set_timed_country_flag", [])
    return {
        "fleetSize": source.scalar(re.search(r"FLEET_SIZE\s*=\s*(\d+)", text).group(1)),
        "trust": source.scalar(dict(walk(event(OVERLORD_EVENTS, "enclave.21"), "create_enclave_with_country", [])[0])["TRUST"]),
        "energy": spend["energy"],
        "alloys": spend["alloys"],
        "influence": spend["influence"],
        "aiDealBase": source.scalar(source.named(source.named(deal)["ai_chance"])["factor"]),
        "aiDealFactors": founding_factors(source.named(deal)["ai_chance"]),
        "aiNoDealBase": source.scalar(source.named(source.named(no_deal)["ai_chance"])["factor"]),
        "aiNoDealMilitaristFactor": source.scalar(militarist["factor"]),
        "hireDelayDays": 360 * source.scalar(dict(next(flag for flag in delay if "merc_ai_delay" in str(flag)))["years"]),
        "capacity": capacity_rows(),
        "country": country_row(walk(source.parse(MERCENARY_EFFECT_FILE), "create_country", [])[0], "mercenary"),
    }


def extract_enclaves() -> dict[str, Any]:
    countries, systems = system_rows()
    return {
        "countries": countries,
        "systems": systems,
        "offers": offer_rows() + trader_offer_rows(),
        "hulls": [{"id": hull, "weight": weight} for hull, weight in HULL_WEIGHTS],
        "founding": founding_constants(),
        "constants": [{**merc_constants(), **DOCUMENTED_CONSTANTS}],
    }
