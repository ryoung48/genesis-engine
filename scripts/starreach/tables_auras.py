from __future__ import annotations

from typing import Any

import modifiers
import renames
import report
import source
import tables_shroud_events

TABLE = "auras"
AURA_FILE = "common/patrons/psionic_auras/00_auras.txt"
WIDE_FILE = "common/inline_scripts/shroud/aura_wide_modifiers.txt"
DEFINITION_FILE = "common/inline_scripts/shroud/psionic_aura_definition.txt"
DECREASE_FILE = "common/inline_scripts/shroud/psionic_aura_monthly_decrease.txt"
VALUES_FILE = "common/script_values/07_script_values_shroud.txt"
VARIABLE_FILE = "common/scripted_variables/09_scripted_variables_shroud.txt"
AURA_IDS = {
    "eater_aura": "eater",
    "souls_aura": "cradle",
    "composer_aura": "composer",
    "desire_aura": "instrument",
    "whisperers_aura": "whisperers",
    "end_aura": "end-of-the-cycle",
}
EFFECT_FILE = "common/scripted_effects/psionic_auras_scripted_effects.txt"
SURGE_EFFECTS = {"whisperers": "whisperers_aura_max_intensity_effect"}
SIDES = ("owner", "neutral", "rival")
TARGETS = ("fleet", "planet")
GALAXY_SIZE = source.scalar(source.named(source.named(source.parse("map/setup_scenarios/huge.txt"))["setup_scenario"])["name"])  # the generator reads this scenario (tables_galaxy.py:98), so galaxy_size is its name
DROPPED_POTENTIALS = {
    "is_ship_class": "starbases are not fleets in the model",
    "leader": "fleet leader trait leader_trait_disciple_of_the_end",
}
CONSTANT_VARIABLES = {
    "clashLoserDecrease": "aura_clashing_loser_decrease",
    "nonPsionicPop": "non_psionic_pop_intensity",
    "psionicPop": "psionic_pop_intensity",
    "happyThreshold": "excess_happiness_threshold",
    "happyIntensity": "excess_happiness_intensity",
    "neighborLevel2": "lvl2_psionic_aura_intensity",
    "neighborLevel3": "lvl3_psionic_aura_intensity",
    "sectorLeaderPerLevel": "sector_leader_intensity_per_level",
    "shroudedPlanet": "shrouded_planet_intensity",
    "emitter": "aura_emitter_intensity",
    "offices": "psionic_offices_intensity",
    "suppressorDecrease": "building_psionic_suppressor_decrease",
    "sealDecrease": "shroud_seal_decrease",
    "surgeDecrease": "accord_aura_intensity_loss",
    "accordYears": "accord_duration",
    "soulsTrust": "souls_aura_surge_trust",
    "soulsFavors": "souls_aura_surge_favors",
    "soulsFavorCap": "souls_aura_surge_favor_cap",
    "soulsLoyalty": "souls_aura_surge_loyalty",
    "soulsCohesion": "souls_aura_surge_cohesion",
    "soulsYears": "souls_aura_surge_duration_years",
    "soulsCrime": "souls_aura_surge_crime",
    "digestDevastation": "accord_digest_devastation",
    "generationPops": "accord_generation_pop_gain",
    "foresightProgress": "foresight_tech_progression",
}
GENERAL_FILE = "common/scripted_variables/00_scripted_variables.txt"
FAVOR_REWARDS = {"unity": "tier1unity", "influence": "tier1influence"}  # events/shroud_events.txt:11785-11803 shroud.4830
DISCONNECTED_DECREASE = 50  # common/inline_scripts/shroud/psionic_aura_monthly_decrease.txt:5 subtract = 50
ASCENSION_MAX = 10  # common/script_values/01_script_values_paragon.txt:845 add_planet_ascension_tier max = 10, and psionic_auras_scripted_effects.txt:545 has_planetary_ascension_tier < 10
SURGE_RESET = 2000  # common/inline_scripts/shroud/psionic_aura_definition.txt:26 set_aura_intensity = 2000
SURGE_FLAG_YEARS = 10  # psionic_aura_definition.txt:35 set_timed_star_flag aura_effect_triggered years = 10
COLONY_FLAG_YEARS = 10  # psionic_auras_scripted_effects.txt:376 recent_colony_aura_effect_triggered years = 10
SHROUDSTONE_DEPOSITS = 2  # psionic_auras_scripted_effects.txt:380 while count = 2 add_deposit d_shroudstone
DAYS_PER_MONTH = 30
POP_DIVISOR = 100  # script_values/07_script_values_shroud.txt calc_intensity_from_pops_in_system and calc_intensity_from_priests_in_system: divide = 100 (pop amounts are 100 per pop)
HAPPINESS_MULT = 100  # calc_intensity_from_happy_planets: mult = 100 before round
JOB_WORKFORCE = 100  # workforce of one filled job in the same pop-amount scale (total_system_workforce_with_job_tag, triggers.log:3636)
NEWLY_SPAWNED_MONTHS = 6  # psionic_auras_scripted_effects.txt:318 newly_spawned_psionic_aura months = 6


def potential_state(block: Any, row: str) -> bool:
    text = repr(block)
    for marker, reason in DROPPED_POTENTIALS.items():
        if marker in text:
            report.exclude_row(TABLE, row, reason)
            return False
    return True


def side_rows(level: Any, row: str) -> dict[str, dict[str, list[dict[str, Any]]]]:
    sides: dict[str, dict[str, list[dict[str, Any]]]] = {side: {target: [] for target in TARGETS} for side in SIDES}
    for key, raw in source.pairs(level):
        for side in SIDES:
            for target in TARGETS:
                if key != f"{side}_{target}_modifier":
                    continue
                fields = source.named(raw)
                if "potential" in fields and not potential_state(fields["potential"], f"{row}:{key}"):
                    continue
                entries = modifiers.map_modifiers(source.pairs(fields["modifier"]), TABLE, f"{row}:{key}")
                if entries:
                    sides[side][target].append({"modifiers": entries})
    return sides


def end_value(raw: str) -> float:
    if not str(raw).startswith("value:"):
        return float(source.scalar(raw))
    name = str(raw).removeprefix("value:")
    for key, block in source.parse(VALUES_FILE):
        if key != name:
            continue
        for item_key, item in source.pairs(block):
            if item_key == "modifier":
                fields = source.named(item)
                if fields.get("galaxy_size") == GALAXY_SIZE:
                    return float(source.scalar(fields["set"]))
    raise SystemExit(f"no {GALAXY_SIZE} value for {name}")


def scaled_rows(block: Any, row: str) -> list[dict[str, Any]]:
    rows = []
    for key, raw in source.pairs(block):
        fields = source.named(raw) if key == "triggered_system_modifier" and isinstance(raw, list) else {}
        if "mult" not in fields:
            continue
        variable = str(fields["mult"]).split(".")[-1]
        entries = modifiers.map_modifiers([(name, value) for name, value in source.pairs(raw) if name.startswith("station_")], TABLE, f"{row}:{variable}")
        rows.append({"flag": variable, "modifiers": entries})
    return rows


def type_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(AURA_FILE):
        if key not in AURA_IDS or not isinstance(block, list):
            continue
        levels = []
        for item_key, level in source.pairs(block):
            if item_key != "intensity_level":
                continue
            levels.append({"end": end_value(source.named(level)["end"]), **side_rows(level, AURA_IDS[key])})
        rows.append({"id": AURA_IDS[key], "patron": AURA_IDS[key], "levels": levels, "scaled": scaled_rows(block, AURA_IDS[key])})
    return rows


def wide_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in source.parse(WIDE_FILE):
        side, _, rest = key.partition("_")
        target = rest.removesuffix("_modifier")
        if side not in SIDES or target not in TARGETS:
            continue
        fields = source.named(block)
        potential = source.named(fields["potential"])
        owner = source.named(potential["from"]) if "from" in potential else {}
        flag = str(owner["has_country_flag"])
        gestalt = {True: "yes", False: "no"}.get(owner.get("is_gestalt"), "any")
        entries = modifiers.map_modifiers(source.pairs(fields["modifier"]), TABLE, f"wide:{flag}")
        if not entries:
            continue
        rows.append({"side": side, "target": target, "flag": flag, "gestalt": gestalt, "atWar": "controller" in potential, "modifiers": entries})
    return rows


SEAL_FILE = "common/megastructures/22_shroud_seal.txt"
SEAL_NEIGHBOR_TERMS = 2  # script_values/07_script_values_shroud.txt:354 (subtract = value:count_neighbor_shroud_seals) and :355-363 (a second subtract over count_neighbor_system with a seal): both apply to a neighbour seal
SEAL_DISABLED_FLAG = "shroud_seals_disabled"  # script_values/07_script_values_shroud.txt:364-367 factor 0, set by the intensification accord (events/shroud_events.txt:12595-12603)


HINDSIGHT_CHOICES = 4  # events/shroud_events.txt:12028-12200 shroud.4890 offers up to four candidate colonies (options a-d)
HINDSIGHT_AI = ((5000, 2), (2000, 5), (1000, 10))  # shroud.4890 ai_chance: factor 2 at count_owned_pop_amount <= 5000, 5 at <= 2000, 10 at <= 1000 (events/shroud_events.txt:12097-12123, same for every option)
HINDSIGHT_EXCLUDED = ("pc_relic", "pc_gaia", "pc_city")  # common/scripted_triggers/08_scripted_triggers_shroud.txt:1449-1460 can_be_chosen_for_hindsight
TRANSFORMATION_CLASSES = ("pc_molten", "pc_barren", "pc_barren_cold", "pc_toxic", "pc_frozen")  # common/scripted_triggers/00_scripted_triggers.txt:530-538 uninhabitable_regular_planet
ARTIFICIAL_CLASSES = ("habitat", "ring-segment")  # is_artificial = no (08_scripted_triggers_shroud.txt:1453): the two classes the model builds as megastructure bodies


def seal_relic() -> dict[str, Any]:
    fields = source.named(fields_pairs())
    produces = source.named(source.named(fields["resources"])["produces"])
    relic = str(source.named(source.named(produces["trigger"])["owner?"])["has_relic"])
    naval = next(source.named(block) for key, block in source.pairs(fields_pairs()) if key == "triggered_country_modifier" and "country_naval_cap_add" in source.named(block))
    return {"relic": renames.generic(relic.removeprefix("r_")), "unity": source.scalar(produces["unity"]), "navalCap": source.scalar(naval["country_naval_cap_add"])}


def fields_pairs() -> list[Any]:
    return next(block for key, block in source.parse(SEAL_FILE) if key == "shroud_seal")


def seal_ai() -> dict[str, float]:
    weight = next(block for key, block in source.pairs(fields_pairs()) if key == "ai_weight")
    mods = [source.named(block) for key, block in source.pairs(weight) if key == "modifier"]
    add = [source.scalar(mod["add"]) for mod in mods if "add" in mod]
    rush = next(mod for mod in mods if "set" in mod)
    below = source.scalar(source.named(source.named(rush["from"])["count_owned_megastructure"])["count"])
    return {"neighborHostile": add[0], "ownHostile": add[1], "rush": source.scalar(rush["set"]), "rushBelow": below}


def constants() -> dict[str, Any]:
    result: dict[str, Any] = {name: source.file_variable(VARIABLE_FILE, variable) for name, variable in CONSTANT_VARIABLES.items()}
    result["favorRewards"] = [{"resource": resource, "mult": source.file_variable(GENERAL_FILE, f"{stem}reward"), "min": source.file_variable(GENERAL_FILE, f"{stem}min"), "max": source.file_variable(GENERAL_FILE, f"{stem}max")} for resource, stem in FAVOR_REWARDS.items()]
    result["disconnectedDecrease"] = DISCONNECTED_DECREASE
    result["ascensionMax"] = ASCENSION_MAX
    result["surgeReset"] = SURGE_RESET
    result["surgeFlagYears"] = SURGE_FLAG_YEARS
    result["colonyFlagYears"] = COLONY_FLAG_YEARS
    result["shroudstoneDeposits"] = SHROUDSTONE_DEPOSITS
    result["daysPerMonth"] = DAYS_PER_MONTH
    result["newlySpawnedMonths"] = NEWLY_SPAWNED_MONTHS
    result["popDivisor"] = POP_DIVISOR
    result["happinessMult"] = HAPPINESS_MULT
    result["jobWorkforce"] = JOB_WORKFORCE
    result["psionicLeaderTraits"] = sorted({renames.generic(trait) for trait in tables_shroud_events.trait_names("has_psionic_leader_trait")})  # M46g: scripted_triggers has_psionic_leader_trait, read by calc_intensity_from_sector_leader and calc_intensity_from_psionic_governors_in_system
    relic = seal_relic()
    ai = seal_ai()
    result["sealNeighborTerms"] = SEAL_NEIGHBOR_TERMS
    result["sealDisabledFlag"] = SEAL_DISABLED_FLAG
    result["sealRelic"] = relic["relic"]
    result["sealRelicUnity"] = relic["unity"]
    result["sealRelicNavalCap"] = relic["navalCap"]
    result["sealAiNeighborHostile"] = ai["neighborHostile"]
    result["sealAiOwnHostile"] = ai["ownHostile"]
    result["sealAiRush"] = ai["rush"]
    result["sealAiRushBelow"] = ai["rushBelow"]
    result["hindsightChoices"] = HINDSIGHT_CHOICES
    result["hindsightAi"] = [{"max": limit, "factor": factor} for limit, factor in HINDSIGHT_AI]
    result["hindsightExcluded"] = [renames.planet_class(key) for key in HINDSIGHT_EXCLUDED]
    result["transformationClasses"] = [renames.planet_class(key) for key in TRANSFORMATION_CLASSES]
    result["artificialClasses"] = list(ARTIFICIAL_CLASSES)
    result["relicClass"] = renames.planet_class("pc_relic")
    result["gaiaClass"] = renames.planet_class("pc_gaia")
    result["gaiaSize"] = source.file_variable("common/scripted_variables/09_scripted_variables_shroud.txt", "accord_transformation_gaia_world_size")
    result["hyperlaneRange"] = 3  # script_values/07_script_values_shroud.txt psionic_aura_hyperlane_range base = 3
    return result


def surge_ops() -> dict[str, list[dict[str, Any]]]:
    effects = dict(source.parse(EFFECT_FILE))
    found: dict[str, list[dict[str, Any]]] = {}
    for aura, name in SURGE_EFFECTS.items():
        owner = source.named(source.named(effects[name])["aura_owner"])
        with tables_shroud_events.leaves(set()):
            found[aura] = tables_shroud_events.compile_ops([("random_list", owner["random_list"])], {"row": name, "seen": frozenset()})
    return found


def extract_auras() -> dict[str, Any]:
    return {"types": type_rows(), "wide": wide_rows(), "surges": surge_ops(), "constants": [constants()]}
