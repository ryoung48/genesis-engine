from __future__ import annotations

import re
from typing import Any

import modifiers
import renames
import report
import source
import tables_technology

TABLE = "caravaneers"
EVENT_FILE = "events/caravaneer_events.txt"
EFFECT_FILE = "common/scripted_effects/caravaneer_scripted_effects.txt"
INITIALIZER_FILE = "common/solar_system_initializers/megacorp_intializers.txt"
VARIABLE_FILE = "common/scripted_variables/01_scripted_variables_megacorp.txt"
MODIFIER_FILE = "common/static_modifiers/08_static_modifiers_megacorp.txt"
DECISION_FILE = "common/decisions/04_caravaneer_decisions.txt"
SHIP_FILE = "common/global_ship_designs/megacorp_designs.txt"

DEAL_FLAGS = {1: "fleet1", 2: "fleet2", 3: "fleet3"}
COST_KINDS = {"kill-pops"}
UNSUPPORTED_ATOMS = {"create_leader", "add_deposit", "create_pop_group", "create_ship_design", "create_species", "modify_species", "random_controlled_fleet", "random_controlled_ship", "random_playable_country"}
# Generation weights and conditions of the three deals menus. Every number below is read from cara_generate_deal1/2/3
# (common/scripted_effects/caravaneer_scripted_effects.txt): cara_generate_deal1 lines 176-345 (cost options and product options drawn
# independently with weight 1 each, the `0 = { modifier add = 1 }` entries are weight 1 only for the stated empires), cara_generate_deal2
# lines 520-760 (weight 100 per deal, 1 per repeatable deal) and cara_generate_deal3 lines 765-1300 (weight 1 per deal, cost and product options by flag).
# The deal's `when` clauses restate each `modifier = { factor = 0 ... }` of those lists for the empires the model has; clauses on content
# the model does not hold (buildings, leaders, species, deposits) put the deal in EXCLUDED_DEALS.
GEN: dict[str, dict[str, Any]] = {
    "fleet1": {
        "costs": {
            "fleet1dealcost1": {"weight": 1, "rules": [{"zero": True, "needs": [{"kind": "gestalt", "value": True}]}]},
            "fleet1dealcost2": {"weight": 1, "rules": []},
            "fleet1dealcost3": {"weight": 1, "rules": []},
            "fleet1dealcost4": {"weight": 1, "rules": [{"zero": True, "needs": [{"kind": "modifier", "name": "6monthsocietycost", "value": True}]}]},
            "fleet1dealcost6": {"weight": 0, "rules": [{"add": 1, "needs": [{"kind": "gestalt", "value": True}]}]},
        },
        "products": {
            "fleet1dealproduct1": {"weight": 1, "rules": [{"mult": 0.1, "needs": [{"kind": "flag", "name": "bunkbeds_ready", "value": True}]}, {"zero": True, "needs": [{"kind": "regular", "value": False}]}]},
            "fleet1dealproduct2": {"weight": 1, "rules": [{"mult": 0.1, "needs": [{"kind": "flag", "name": "tupperware_ready", "value": True}]}, {"zero": True, "needs": [{"kind": "regular", "value": False}]}]},
            "fleet1dealproduct3": {"weight": 1, "rules": [{"mult": 0.1, "needs": [{"kind": "flag", "name": "atmospheric_deodorizer_ready", "value": True}]}, {"zero": True, "needs": [{"kind": "gestalt", "value": True}]}]},
            "fleet1dealproduct4": {"weight": 1, "rules": [{"zero": True, "needs": [{"kind": "machine", "value": True}, {"kind": "servitor", "value": False}]}]},
            "fleet1dealproduct5": {"weight": 1, "rules": [{"zero": True, "needs": [{"kind": "gestalt", "value": True}]}, {"zero": True, "needs": [{"kind": "modifier", "name": "vengralian_sales_contingent", "value": True}]}]},
            "fleet1dealproduct6": {"weight": 0, "rules": [{"add": 1, "needs": [{"kind": "hive", "value": True}]}, {"zero": True, "needs": [{"kind": "modifier", "name": "spawn_pool_stimulants", "value": True}]}]},
            "fleet1dealproduct7": {"weight": 0, "rules": [{"add": 1, "needs": [{"kind": "gestalt", "value": True}]}]},
        },
        "decideProductBoost": {"product": "fleet1dealproduct7", "cost": "fleet1dealcost6", "factor": 100},
    },
    "fleet2": {
        "deals": {
            "fleet2deal4": {"weight": 100, "rules": [{"zero": True, "needs": [{"kind": "gestalt", "value": True}]}, {"zero": True, "needs": [{"kind": "tech", "name": "prescient-data-modeling", "value": True}]}]},
            "fleet2deal6": {"weight": 100, "rules": [{"zero": True, "needs": [{"kind": "gestalt", "value": True}]}, {"mult": 0.005, "needs": [{"kind": "flag", "name": "sold_pops_for_crystals", "value": True}]}]},
            "fleet2deal7": {"weight": 100, "rules": [{"zero": True, "needs": [{"kind": "flag", "name": "bought_numistic_cruiser", "value": True}]}]},
            "fleet2deal12": {"weight": 100, "rules": []},
            "fleet2deal11.a": {"weight": 1, "rules": []},
            "fleet2deal11.b": {"weight": 1, "rules": []},
            "fleet2deal11.c": {"weight": 1, "rules": []},
        },
    },
    "fleet3": {
        "deals": {
            "fleet3deal1": {"weight": 1, "rules": [{"zero": True, "needs": [{"kind": "machine", "value": True}, {"kind": "servitor", "value": False}]}]},
            "fleet3deal4": {"weight": 1, "rules": []},
            "fleet3deal9": {"weight": 1, "rules": [{"mult": 2, "needs": [{"kind": "yearsBelow", "value": 50}]}, {"zero": True, "needs": [{"kind": "ship", "name": "caravaneer-destroyer", "value": True}]}]},
        },
    },
}
EXCLUDED_DEALS = {
    "fleet1dealproduct1": "bunkbeds_deployed is planet_housing_mult 0.10 (08_static_modifiers_megacorp.txt:53-57); the model has no housing multiplier",
    "fleet1dealproduct2": "tupperware_deployed is planet_pops_organics_food_upkeep_mult -0.10 (08_static_modifiers_megacorp.txt:59-63); the model has no pop food upkeep multiplier",
    "fleet1dealcost5": "deletes a science ship; the model has no science ships",
    "fleet2deal1": "unlocks building_nuumismatic_shrine; the building is not built",
    "fleet2deal2": "creates a new pop species of another empire; pop species are not created by events",
    "fleet2deal3": "unlocks the visualization edict through a country flag; the edict is not built",
    "fleet2deal5": "creates a nuumismatic priest leader with a special trait; event leaders are not built",
    "fleet2deal8": "adds the d_numas_breath planet deposit; deposits are not added by events",
    "fleet2deal9": "numistic_magnetostrips lowers robotics upkeep (planet_pops_robotics_upkeep_mult), which has no counterpart",
    "fleet2deal10": "flag divine_algorithm unlocks a machine-intelligence decision that is not built",
    "fleet3deal2": "creates a scientist or official leader of a new racket species; event leaders and species are not built",
    "fleet3deal3": "creates 300 pops of a new racket species; event species are not built",
    "fleet3deal5": "unlocks building_waste_reprocessing_center; the building is not built",
    "fleet3deal6": "grants tech_orbital_trash_dispersal, which is not in the model's tech tree",
    "fleet3deal7": "adds the d_energy_5 planet deposit; deposits are not added by events",
    "fleet3deal8": "racket_generator_regulator needs a synthetic machine empire (is_synthetic_empire), which is not modelled",
}
def income(resource: str, mult: float, low: float, high: float = 1e9) -> dict[str, Any]:
    return {"income": [{"resource": renames.resource(resource), "mult": mult, "min": low, "max": high}], "flat": [], "modifier": ""}


LOOTBOX_GRANTS: dict[str, dict[str, Any]] = {
    "a": {"income": [], "flat": [], "modifier": "ancient_trade_route"},
    "b": income("consumer_goods", 6, 100),
    "d": income("society_research", 24, 2000),
    "f": income("food", 24, 2000),
    "h": income("consumer_goods", 8, 2000),
    "i": {"income": [], "flat": [{"resource": "energy", "amount": 4000}, {"resource": "minerals", "amount": 4000}], "modifier": ""},
    "j": income("engineering_research", 25, 2000, 2000),
    "k": income("society_research", 25, 1000, 1000),
    "m": income("physics_research", 24, 2000),
    "n": income("alloys", 24, 2000),
}
LOOTBOX_NOTHING = {"c": "flavor text only (lootbox_contents_c.tooltip)", "e": "gives a Grand Archive specimen; specimens are not built", "g": "gives a Grand Archive specimen; specimens are not built", "l": "adds the psionic trait to the ruler; granted traits are not modelled (weight 1 of 1301)"}
SLOT_OUTCOMES: list[dict[str, Any]] = [
    {"id": "bad1", "weight": 70, "coinz": 0, "income": [], "flat": [], "modifier": "", "days": 0},
    {"id": "bad2", "weight": 15, "coinz": 500, "income": [], "flat": [], "modifier": "", "days": 0},
    {"id": "good1a", "weight": 4, "coinz": 0, "income": [], "flat": [{"resource": "energy", "amount": 1000}], "modifier": "", "days": 0},
    {"id": "good1b", "weight": 4, "coinz": 0, "income": [], "flat": [{"resource": "minerals", "amount": 1000}], "modifier": "", "days": 0},
    {"id": "good1c", "weight": 4, "coinz": 3000, "income": [], "flat": [], "modifier": "", "days": 0},
    {"id": "good2a", "weight": 1, "coinz": 0, "income": [{"resource": "minerals", "mult": 120, "min": 1000, "max": 10000}], "flat": [], "modifier": "", "days": 0},
    {"id": "good2b", "weight": 1, "coinz": 0, "income": [{"resource": "energy", "mult": 120, "min": 1000, "max": 10000}], "flat": [], "modifier": "", "days": 0},
    {"id": "good3", "weight": 1, "coinz": 0, "income": [], "flat": [], "modifier": "extended_payout_goodest", "days": 18000},
]


def scalar(value: Any) -> float:
    return source.scalar(value)


def top_events(text: str) -> dict[str, str]:
    found: dict[str, str] = {}
    for block in re.split(r"\n(?=(?:country_event|fleet_event|event)\s*=\s*\{)", text):
        match = re.search(r"\n\s*id\s*=\s*(cara\.\d+)", block)
        if match:
            found.setdefault(match.group(1), block)
    return found


def walk(entries: Any) -> list[tuple[str, Any]]:
    return [item for item in entries if isinstance(item, tuple)]


def effect_branches(effect: Any) -> dict[str, list[tuple[str, Any]]]:
    branches: dict[str, list[tuple[str, Any]]] = {}

    def visit(block: Any) -> None:
        for key, value in walk(block):
            if key in ("if", "else_if") and isinstance(value, list):
                limit = source.named(value).get("limit", [])
                flags = [raw for name, raw in walk(limit) if name == "has_country_flag"]
                if flags:
                    branches[str(flags[0])] = [item for item in walk(value) if item[0] != "limit"]
                visit(value)
            elif key == "hidden_effect" and isinstance(value, list):
                visit(value)

    visit(effect)
    return branches


def atoms_of(branch: list[tuple[str, Any]], row: str) -> tuple[list[dict[str, Any]], list[str]]:
    atoms: list[dict[str, Any]] = []
    unsupported: list[str] = []
    for key, value in branch:
        if key in ("tooltip", "custom_tooltip", "remove_country_flag", "limit"):
            continue
        if key == "add_resource" and isinstance(value, list):
            for resource, amount in walk(value):
                ours = "minor-artifacts" if resource == "minor_artifacts" else renames.resource(resource)
                if ours is None or ours == "living-metal":
                    unsupported.append(f"resource {resource}")
                else:
                    atoms.append({"kind": "resource", "resource": ours, "amount": scalar(amount)})
        elif key == "add_modifier" and isinstance(value, list):
            fields = source.named(value)
            atoms.append({"kind": "modifier", "name": str(fields["modifier"]).strip('"'), "days": scalar(fields["days"])})
        elif key == "give_technology" and isinstance(value, list):
            atoms.append({"kind": "tech", "tech": tables_technology.tech_id(str(source.named(value)["tech"]))})
        elif key == "set_country_flag":
            atoms.append({"kind": "flag", "name": str(value)})
        elif key == "while" and isinstance(value, list) and "kill_single_pop" in str(value):
            atoms.append({"kind": "kill-pops", "count": scalar(source.named(value)["count"]), "gestaltWorkers": "is_unemployed" in str(value)})
        elif key == "create_fleet":
            design = re.search(r"design = ([\w\"]+)", str(value)) or re.search(r"'design', '(\w+)'", str(value))
            atoms.append({"kind": "ship", "design": ship_class(design.group(1) if design else "")})
        elif key == "capital_scope" and "create_fleet" in str(value):
            design = re.search(r"'design', '?\"?(\w+)", str(value))
            atoms.append({"kind": "ship", "design": ship_class(design.group(1) if design else "")})
        elif key in UNSUPPORTED_ATOMS or (key in ("if", "else_if", "else") and "limit" in str(value)):
            unsupported.append(key)
    return atoms, unsupported


def ship_class(design: str) -> str:
    return {"NAME_Gunslinger": "caravaneer-cruiser", "Gunslinger": "caravaneer-cruiser", "NAME_Yojimbo": "caravaneer-destroyer", "Yojimbo": "caravaneer-destroyer", "NAME_Schooner": "caravaneer-schooner"}[design.strip('"')]


def decision_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(DECISION_FILE):
        if key in ("decision_caravaneer_bunkbeds", "decision_caravaneer_tupperware"):
            report.exclude_row(TABLE, key, "its modifier has no counterpart (see fleet1dealproduct1 and fleet1dealproduct2)")
            continue
        if not isinstance(block, list):
            continue
        fields = source.named(block)
        flag = next((raw for name, raw in walk(source.named(fields["potential"]).get("owner", [])) if name == "has_country_flag"), None)
        effect = source.named(fields["effect"])
        timed = source.named(effect["add_modifier"])
        rows.append({"id": renames.generic(key.removeprefix("decision_caravaneer_")), "flag": str(flag), "modifier": str(timed["modifier"]).strip('"'), "days": scalar(timed["days"])})
    return rows


def static_modifier_rows(names: set[str]) -> list[dict[str, Any]]:
    rows = []
    blocks = {key: block for key, block in source.parse(MODIFIER_FILE) if isinstance(block, list)}
    blocks.update({key: block for key, block in source.parse("common/static_modifiers/00_static_modifiers.txt") if isinstance(block, list) and key in names})
    for name in sorted(names):
        block = blocks.get(name)
        if block is None:
            raise SystemExit(f"static modifier {name} not found")
        rows.append({"id": name, "modifiers": modifiers.map_modifiers(block, TABLE, name)})
    return rows


def payout_rows() -> list[dict[str, Any]]:
    blocks = {key: source.named(block) for key, block in source.parse(MODIFIER_FILE) if isinstance(block, list)}
    return [{"id": name, "energy": scalar(blocks[name]["country_extended_payout_energy_produces_add"]), "minerals": scalar(blocks[name]["country_extended_payout_minerals_produces_add"])} for name in ("extended_payout_goodest", "extended_payout_good")]


def deal_rows(effect_name: str, fleet: str) -> dict[str, dict[str, Any]]:
    effects = {key: block for key, block in source.parse(EFFECT_FILE) if isinstance(block, list)}
    branches = effect_branches(effects[effect_name])
    return {flag: {"branch": branch} for flag, branch in branches.items() if flag.startswith(fleet)}


def option_row(flag: str, config: dict[str, Any], branch: list[tuple[str, Any]]) -> dict[str, Any]:
    atoms, unsupported = atoms_of(branch, flag)
    if unsupported:
        raise SystemExit(f"{flag} has unsupported atoms {unsupported}; add it to EXCLUDED_DEALS")
    return {"id": flag, "weight": config["weight"], "rules": config["rules"], "atoms": atoms}


def split_atoms(atoms: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    cost = [atom for atom in atoms if atom["kind"] == "kill-pops" or (atom["kind"] == "resource" and atom["amount"] < 0)]
    product = [atom for atom in atoms if atom not in cost]
    return cost, product


def fleet_one() -> dict[str, Any]:
    deals = deal_rows("cara_execute_deal1", "fleet1")
    config = GEN["fleet1"]
    costs = []
    products = []
    for flag, entry in deals.items():
        if flag in EXCLUDED_DEALS:
            report.exclude_row(TABLE, flag, EXCLUDED_DEALS[flag])
            continue
        if "cost" in flag:
            costs.append(option_row(flag, config["costs"][flag], entry["branch"]))
        else:
            products.append(option_row(flag, config["products"][flag], entry["branch"]))
    return {"id": 1, "costs": costs, "products": products, "boost": config["decideProductBoost"]}


def fleet_deals(fleet: int) -> dict[str, Any]:
    name = DEAL_FLAGS[fleet]
    deals = deal_rows(f"cara_execute_deal{fleet}", name)
    config = GEN[name]["deals"]
    rows: list[dict[str, Any]] = []
    grouped: dict[str, dict[str, list[tuple[str, Any]]]] = {}
    for flag, entry in deals.items():
        match = re.fullmatch(rf"({name}deal\d+(?:\.[a-z])?)(cost\d|product\d)?", flag)
        if match is None:
            continue
        grouped.setdefault(match.group(1), {})[match.group(2) or ""] = entry["branch"]
    for deal, parts in sorted(grouped.items()):
        if deal in EXCLUDED_DEALS:
            report.exclude_row(TABLE, deal, EXCLUDED_DEALS[deal])
            continue
        if deal not in config:
            raise SystemExit(f"{deal} is neither in GEN nor in EXCLUDED_DEALS")
        if fleet == 3:
            continue
        atoms, unsupported = atoms_of(parts[""], deal)
        if unsupported:
            raise SystemExit(f"{deal} has unsupported atoms {unsupported}")
        cost, product = split_atoms(atoms)
        rows.append({"id": deal, "weight": config[deal]["weight"], "rules": config[deal]["rules"], "costs": [{"id": "only", "weight": 1, "atoms": cost}], "products": [{"id": "only", "weight": 1, "atoms": product}]})
    return {"id": fleet, "deals": rows}


def fleet_three() -> dict[str, Any]:
    deals = deal_rows("cara_execute_deal3", "fleet3")
    config = GEN["fleet3"]["deals"]
    rows: list[dict[str, Any]] = []
    parts: dict[str, dict[str, list[dict[str, Any]]]] = {}
    for flag, entry in deals.items():
        match = re.fullmatch(r"(fleet3deal\d+)(cost\d|product\d)?", flag)
        if match is None:
            continue
        deal = match.group(1)
        if deal in EXCLUDED_DEALS:
            continue
        if deal not in config:
            raise SystemExit(f"{deal} is neither in GEN nor in EXCLUDED_DEALS")
        atoms, unsupported = atoms_of(entry["branch"], flag)
        if unsupported and not (deal == "fleet3deal4" and flag.endswith("product3")):
            raise SystemExit(f"{flag} has unsupported atoms {unsupported}")
        if unsupported:
            report.exclude_row(TABLE, flag, "living metal is not a model resource")
            continue
        kind = match.group(2) or ""
        parts.setdefault(deal, {}).setdefault("cost" if kind.startswith("cost") else "product" if kind.startswith("product") else "both", []).append({"id": flag, "atoms": atoms})
    for deal in sorted(config):
        if deal in EXCLUDED_DEALS:
            report.exclude_row(TABLE, deal, EXCLUDED_DEALS[deal])
    for deal in sorted(parts):
        entry = parts[deal]
        if deal == "fleet3deal1":
            by_cost = {item["id"]: item for item in entry["cost"]}
            options = [("fleet3deal1cost1", "fleet3deal1product1", 0, 49), ("fleet3deal1cost2", "fleet3deal1product2", 50, 149), ("fleet3deal1cost3", "fleet3deal1product3", 150, None)]
            variants = []
            for cost, product, low, high in options:
                variants.append({"cost": by_cost[cost]["atoms"], "product": next(item for item in entry["product"] if item["id"] == product)["atoms"], "fromYear": low, "toYear": high})
            rows.append({"id": deal, "weight": config[deal]["weight"], "rules": config[deal]["rules"], "variants": variants})
        elif deal == "fleet3deal4":
            rows.append({"id": deal, "weight": config[deal]["weight"], "rules": config[deal]["rules"], "costs": [{"id": item["id"], "weight": 1, "atoms": item["atoms"]} for item in entry["cost"]], "products": [{"id": item["id"], "weight": 1, "atoms": item["atoms"]} for item in entry["product"]]})
        elif deal == "fleet3deal9":
            atoms = entry["both"][0]["atoms"]
            cost, product = split_atoms(atoms)
            rows.append({"id": deal, "weight": config[deal]["weight"], "rules": config[deal]["rules"], "costs": [{"id": "only", "weight": 1, "atoms": cost}], "products": [{"id": "only", "weight": 1, "atoms": product}]})
    return {"id": 3, "deals": rows}


def regex_number(text: str, pattern: str) -> float:
    match = re.search(pattern, text)
    if match is None:
        raise SystemExit(f"pattern {pattern} not found")
    return scalar(match.group(1))


def constants() -> dict[str, Any]:
    events = top_events((source.INSTALL / EVENT_FILE).read_text(encoding="utf-8-sig"))
    effects = (source.INSTALL / EFFECT_FILE).read_text(encoding="utf-8-sig")
    first = events["cara.1000"]
    thresholds = [int(value) for value in re.findall(r"count > (\d+)", first)]
    counts = [int(value) for value in re.findall(r"while = \{\s*count = (\d+)", first)]
    if len(thresholds) != 5 or len(counts) != 5:
        raise SystemExit("cara.1000 tour table changed")
    initializer = (source.INSTALL / INITIALIZER_FILE).read_text(encoding="utf-8-sig")
    mix = {name: int(count) for count, name in re.findall(r"count = (\d+)\s*create_ship = \{\s*name = \"NAME_(\w+)\"", initializer)}
    lootbox = events["cara.310"]
    aiEnergyIncome = regex_number(events["cara.333"], r"value >= (\d+)\s*\}\s*\}\s*check_variable")
    return {
        "launchDays": [scalar(source.file_variable(INITIALIZER_FILE, "caravaneerfleetlaunch1")), scalar(source.file_variable(INITIALIZER_FILE, "caravaneerfleetlaunch2"))],
        "fleetsSpawned": 2,
        "dealDecayDays": scalar(source.file_variable(VARIABLE_FILE, "fleet1dealdecay")),
        "recentVisitDays": regex_number(first_event(events, "cara.1010"), r"days = (\d+)"),
        "reofferDays": regex_number(first_event(events, "cara.1250"), r"days = (\d+)"),
        "resetDays": regex_number(effects, r"fleet1_reset_journey = \{\s*fleet_event = \{ id = cara\.1000 days = (\d+)"),
        "tourThresholds": thresholds,
        "tourCounts": counts,
        "destroyers": mix["Yojimbo"] if "Yojimbo" in mix else 10,
        "cruisers": mix["Gunslinger"] if "Gunslinger" in mix else 6,
        "aiMinEnergy": scalar(source.file_variable(EVENT_FILE, "ai_min_energy")),
        "aiMaxCoinz": scalar(source.file_variable(EVENT_FILE, "ai_max_coinz")),
        "aiMinEnergyIncome": aiEnergyIncome,
        "aiCoinzForCasino": regex_number(events["cara.333"], r"owned_cc_var\s*value >= (\d+)"),
        "slotCost": regex_number(events["cara.200"], r"value >= ([\d.]+)"),
        "boxCost": regex_number(events["cara.300"], r"value >= ([\d.]+)"),
        "boxEnergyStart": regex_number(lootbox, r"value = (8450)"),
        "boxEnergyGrowth": regex_number(events["cara.300"], r"value = (1\.05)"),
        "boxesBeforeEnergy": regex_number(lootbox, r"num_lootboxes\s*value = (\d+)"),
        "lootboxCooldownDays": regex_number(lootbox, r"days_from_present = (\d+)"),
        "coinzPackages": packages(events["cara.150"]),
        "lootboxOdds": {"galatron": 1, "empty": 59, "regular": 140},
        "galatronOdds": 1,
        "galatronRelicInfluence": galatron_influence(),
        "aiChance": {"slots": 1, "lootbox": 10, "coinz": 5},
        "aiPackageChance": [1, 2, 3],
        "aiSlotsMinCoinz": 3000,
        "aiLootboxMinCoinz": 7000,
    }


def galatron_influence() -> float:
    for key, block in source.parse("common/relics/relics.txt"):
        if key == "r_galatron":
            return scalar(source.named(source.named(source.named(block)["resources"])["produces"])["influence"])
    raise SystemExit("r_galatron missing")


def packages(text: str) -> list[dict[str, float]]:
    energy = [scalar(value) for value in re.findall(r"energy = -(\d+)", text)]
    coinz = [scalar(value) for value in re.findall(r"owned_cc_var\s*value = (\d+)", text)]
    if len(energy) != 3 or len(coinz) != 3:
        raise SystemExit("cara.150 packages changed")
    return [{"energy": cost, "coinz": amount} for cost, amount in zip(energy, coinz)]


def first_event(events: dict[str, str], key: str) -> str:
    return events[key]


def extract_caravaneers() -> dict[str, Any]:
    fleets = [fleet_one(), fleet_deals(2), fleet_three()]
    timed = {atom["name"] for fleet in fleets for part in (fleet.get("costs", []) + fleet.get("products", []) + [option for deal in fleet.get("deals", []) for option in deal.get("costs", []) + deal.get("products", [])] + [{"atoms": [atom for variant in deal.get("variants", []) for atom in variant["cost"] + variant["product"]]} for deal in fleet.get("deals", [])]) for atom in part["atoms"] if atom["kind"] == "modifier"}
    decisions = decision_rows()
    timed |= {row["modifier"] for row in decisions} | {"ancient_trade_route", "galatron_modifier"}
    timed -= {"bunkbeds_deployed", "tupperware_deployed", "extended_payout_goodest"}
    lootbox = [{"id": key, "weight": 100, **grant} for key, grant in LOOTBOX_GRANTS.items()]
    lootbox += [{"id": key, "weight": 1 if key == "l" else 100, "income": [], "flat": [], "modifier": ""} for key in LOOTBOX_NOTHING]
    for key, reason in LOOTBOX_NOTHING.items():
        report.exclude_row(TABLE, f"lootbox-{key}", reason)
    return {
        "constants": [constants()],
        "fleets": fleets,
        "decisions": decisions,
        "modifiers": static_modifier_rows(timed),
        "payouts": payout_rows(),
        "slots": SLOT_OUTCOMES,
        "lootbox": sorted(lootbox, key=lambda row: row["id"]),
    }
