from __future__ import annotations

from typing import Any

import output
import renames
import report
import source
from source import cw
import story_effects
import tables_apocalypse
import tables_situations_m26 as m26
import triggers

TABLE = "extreme-frontiers"
CATEGORY_FILE = "common/anomalies/103_anomaly_categories_extreme_frontiers.txt"
CATEGORY_FILES = (CATEGORY_FILE, "common/anomalies/103_anomaly_categories_unplugged.txt", "common/anomalies/103_anomaly_categories_infernals.txt")  # M45: the four Machine Legacy categories (spawn_chance base 0) share the table; the origin script places them
PROJECT_FILE = "common/special_projects/05_projects_extreme_frontiers.txt"
SURVEYOR_SCOPES = {"from.leader", "from.controller", "owner_main_species"}


def flattened(entries: Any) -> Any:
    if not isinstance(entries, list):
        return entries
    result: list[Any] = []
    for item in entries:
        if not isinstance(item, tuple):
            result.append(item)
        elif item[0] in SURVEYOR_SCOPES and isinstance(item[1], list):
            result.extend(flattened(item[1]))
        else:
            result.append(cw.Entry(item[0], flattened(item[1]), cw.op_of(item)))
    return result


SURVEYOR_KEYS = {"from.leader", "from.controller"}
LEAVES = {
    "is_robotic": lambda raw, entry_op: triggers.archetype_leaf("machine", raw),
    "is_lithoid": lambda raw, entry_op: triggers.archetype_leaf("lithoid", raw),
    "has_infernals": lambda raw, entry_op: triggers.literal(triggers.truthy(raw)),  # M43: the Infernals pack is part of the ported game
    "has_shroud_dlc": lambda raw, entry_op: triggers.literal(triggers.truthy(raw)),  # deviation: the Shroud DLC is in scope (user 2026-12-16), so the 4.6.2 spawn gates read it as owned
    "exists": lambda raw, entry_op: triggers.FALSE,  # M45b: event_target:survivalist_scru is only saved by create_survivalist_scru_leader (extreme_frontiers_scripted_effects.txt:112), called from extreme_frontiers.350, the on_success of this category alone (103_anomaly_categories_extreme_frontiers.txt:626-645), which is max_once_global; the gate is false until the pod resolves and the category is spent then, so false is equivalent
    "has_encountered_tiyanki": lambda raw, entry_op: triggers.literal(triggers.truthy(raw)),
}


def compiled(entries: Any, row: str, field: str) -> dict[str, Any]:
    leaves = {**LEAVES, "is_ai": triggers.SCALAR_LEAVES["is_ai"]}
    with m26.leaves(), triggers.leaf_mode(leaves, {}):
        predicate, unknown = triggers.compile_condition(triggers.without_absent_flags(flattened(entries)))
    if predicate is None:
        report.drop_row(TABLE, row, field, unknown or "?")
        return triggers.FALSE
    return predicate


def spawn_weight(block: Any, key: str) -> tuple[dict[str, Any], dict[str, Any]]:
    modifiers = []
    gate: list[dict[str, Any]] = []
    for name, raw in source.pairs(block):
        if name != "modifier" or not isinstance(raw, list):
            continue
        fields = source.named(raw)
        surveyor = [item for item in raw if item[0] in SURVEYOR_KEYS]
        planet = [item for item in raw if item[0] not in SURVEYOR_KEYS and item[0] not in ("add", "factor")]
        if surveyor:
            if "factor" in fields and source.scalar(fields["factor"], 1) == 0:
                gate.append(triggers.negation(compiled(surveyor, key, "spawn_chance gate")))
                continue
            if "add" in fields:
                gate.append(compiled(surveyor, key, "spawn_chance gate"))
        when = compiled(planet, key, "spawn_chance") if planet else triggers.TRUE
        if "add" in fields:
            modifiers.append({"add": source.scalar(fields["add"]), "when": when})
        elif "factor" in fields:
            modifiers.append({"factor": source.scalar(fields["factor"], 1), "when": when})
        else:
            report.drop_row(TABLE, key, "spawn_chance", "modifier without add or factor")
    return {"base": 0, "modifiers": modifiers}, triggers.conjunction(gate) if gate else triggers.TRUE


def category_rows() -> list[dict[str, Any]]:
    rows = []
    for key, block in (entry for file in CATEGORY_FILES for entry in source.parse(file)):
        if not isinstance(block, list) or "level" not in source.named(block):
            continue
        fields = source.named(block)
        weight, gate = spawn_weight(next((value for name, value in block if name == "spawn_chance" and isinstance(value, list)), []), key)
        event = str(fields.get("on_success", "")).strip('"')
        ctx = {"table": TABLE, "row": key, "depth": 0, "seen": frozenset()}
        rows.append(
            {
                "id": renames.generic(key.removesuffix("_CAT").removesuffix("_cat")),
                "key": key,
                "level": int(source.scalar(fields["level"])),
                "weight": weight,
                "gate": gate,
                "maxOnce": source.scalar(fields.get("max_once"), False) is True,
                "maxOnceGlobal": source.scalar(fields.get("max_once_global"), False) is True,
                "ops": story_effects.event_ops(event, ctx) if event else [],
            }
        )
    return rows


EFFECTS_FILE = "common/scripted_effects/extreme_frontiers_scripted_effects.txt"
SIZES = {"big": (2, 100, 500), "medium": (2, 100, 250), "small": (2, 10, 75)}  # extreme_frontiers_scripted_effects.txt:536-565 (add_toxified_resource_big, _medium, _small)
CLIMATE_TOXIFY = {"dry": ("alloys", "medium", "d_alloys_4"), "wet": ("energy", "big", "d_energy_8"), "cold": ("minerals", "big", "d_minerals_8")}  # :610-620 start and :691-703 finish
CLASS_TOXIFY = {  # :624-657 monthly resource and :705-738 finish deposit
    "exotic_gases": (["pc_desert", "pc_ocean", "pc_tundra"], "d_exotic_gases_2"),
    "rare_crystals": (["pc_arid", "pc_continental", "pc_arctic"], "d_rare_crystals_2"),
    "volatile_motes": (["pc_savannah", "pc_tropical", "pc_alpine"], "d_volatile_motes_2"),
}
RANDOM_RESOURCES = [("minerals", "big"), ("alloys", "medium"), ("energy", "big"), ("food", "big")]  # :606-623, four equal-weight branches of 10
RECENT_DAYS = 180  # decisions/14_extreme_frontiers_decisions.txt:92 and scripted_effects :594
AI_WEIGHT = 5  # decisions/14_extreme_frontiers_decisions.txt:107
CYCLE_PROGRESS = 20  # events/extreme_frontiers_events.txt:5530-5538 (extreme_frontiers.2000: add_situation_progress = 20, then toxify_world)
DISPLACEMENT_DEPOSIT = "d_georadiation_displacement"  # scripted_effects :583-585 (toxify_world adds it after removing a random other deposit)


def income(resource: str, size: str) -> dict[str, Any]:
    mult, low, high = SIZES[size]
    return {"op": "income", "resource": resource, "mult": mult, "min": low, "max": high}


def toxify_table() -> dict[str, Any]:
    resources = [{"weight": 10, "ops": [income(resource, size)]} for resource, size in RANDOM_RESOURCES]
    return {
        "constants": [{"aiWeight": AI_WEIGHT, "recentDays": RECENT_DAYS, "cycleProgress": CYCLE_PROGRESS, "displacement": renames.BLOCKERS.get(DISPLACEMENT_DEPOSIT) or renames.generic(DISPLACEMENT_DEPOSIT), "technology": "georadiation-terraforming", "targetClass": "toxic"}],
        "climates": [{"climate": climate, "income": income(resource, size), "deposit": renames.BLOCKERS.get(deposit) or renames.generic(deposit)} for climate, (resource, size, deposit) in CLIMATE_TOXIFY.items()],
        "classes": [{"class": renames.PLANET_CLASSES[key], "income": income(resource, "small"), "deposit": renames.BLOCKERS.get(deposit) or renames.generic(deposit)} for resource, (keys, deposit) in CLASS_TOXIFY.items() for key in keys],
        "random": [{"op": "random", "branches": resources}],
    }


UNPLUGGED_FILE = "common/scripted_effects/unplugged_effects.txt"
LEGACY_TOMB_SYSTEMS = 4  # unplugged_effects.txt:85-95 (unplugged_origin_system_backup_effect keeps spawning tomb systems while fewer than 4 exist)
LEGACY_BORDER_WEIGHTS = [8, 4, 2, 1]  # unplugged_effects.txt:27-37: a backup tomb is placed from a flagged system drawn x8 on border ring 1, x4 on ring 2, x2 on ring 3 and x1 on any other flagged system
LEGACY_CATEGORIES = ["MACHINE-LEGACY-MAKERS-UNPLUGGED", "MACHINE-LEGACY-TAKEN", "MACHINE-LEGACY-CREATORS", "MACHINE-LEGACY-MAKERS"]  # anomalies/103_anomaly_categories_unplugged.txt:3-50, one per tomb system, in file order of the placement events unplugged.2005, 2105, 2200, 2006
TOMB_CLASS = "tomb"  # the initializers unplugged_machine_legacy_tomb_1..4_system_init (initializers/unplugged_initializers.txt) place pc_nuked worlds


IDENTITY = {
    "startBenefits": 3, "startNegatives": 3,  # unplugged_events.txt:25-35 (unplugged.199 sets both variables to 3)
    "factionChange": 4,  # script_values/06_script_values_unplugged.txt:1 (@totalIdentitySituationChange), multiplied by the faction's support (:48-49)
    "embraceFactions": ["supremacist", "technologist", "imperialist"],  # :6-13 (+1)
    "resistFactions": ["prosperity", "traditionalist", "xenoist", "progressive", "isolationist"],  # :16-25 (-1)
    "statusQuoFaction": "totalitarian",  # :28-47: +1 while progress < 45, -1 while progress > 55
    "statusQuoLow": 45, "statusQuoHigh": 55,
    "perkBonus": 6, "perks": ["the-flesh-is-weak", "synthetic-evolution"],  # situations/12_unplugged_situations.txt:121-136
    "settledLow": [5, 15, -2], "settledHigh": [85, 95, 2], "floorBelow": 5, "ceilingAbove": 95,  # :146-168 (min -2 in 5..15, max 2 in 85..95, min 0 below 5, max 0 above 95)
    "eventsDecay": 0.9, "eventsZeroBand": 0.2,  # events/unplugged_events.txt:3703-3727 (unplugged.3900)
    "stageEventDays": 1800, "stageEventRandom": 120,  # common/scripted_effects/unplugged_effects.txt:603-609
    "sameStageMonths": 48, "differentStageSwitches": 2,  # events/unplugged_events.txt:3963-3996 (unplugged.3902)
    "changeTrendInfluence": 25,  # events/unplugged_events.txt:2931-2958 (options unplugged.3105.a ...)
    "unityReward": {"resource": "unity", "mult": 6, "min": 100, "max": 100000},  # scripted_variables/00_scripted_variables.txt:107-109 (@tier1unity*), unplugged.3117.a
    "stageOneEvents": ["unplugged.3105", "unplugged.3106", "unplugged.3107"], "stageThreeEvents": ["unplugged.3110", "unplugged.3111", "unplugged.3112"], "stageTwoEvents": ["unplugged.3115", "unplugged.3116", "unplugged.3117"],
    "traitFamilies": ["positives", "negatives"], "traitPrefix": "unplugged-cybernetic-", "decyberized": "unplugged-decyberized",
}


def deposit(key: str) -> str:
    return renames.BLOCKERS.get(key) or renames.generic(key)


LEGACY = {
    "coreArcs": [{"connect": 1, "min": 210, "max": 330}, {"connect": 2, "min": 330, "max": 90}, {"connect": 3, "min": 90, "max": 210}], "coreDistance": 15,  # 01_start_of_game_effects.txt:4925-4961 (random_list 1/1/1, distance 15 exactly)
    "peripheryAngles": [90, 210, 330], "peripheryDistance": 6,  # :4965-5001 (spawned from the core, hyperlane = no)
    "coreWeights": {"base": 1, "ownNear": {"factor": 1000000, "min": 3, "max": 4}, "otherNear": {"factor": 0.5, "min": 1, "max": 3}, "crowded": {"factor": 2, "above": 2}},  # :4871-4921 (closest_system without bypasses, steps window, owner origin)
    "special": [{"initializer": "legacy-tomb-1", "ring": 3}, {"initializer": "legacy-tomb-2", "ring": 3}, {"initializer": "legacy-tomb-3", "ring": 1}, {"initializer": "legacy-tomb-4", "ring": 2}], "specialDistance": {"min": 10, "max": 15},  # :5073-5091, unplugged_effects.txt:1-20
    "backupInitializers": ["legacy-tomb-1", "legacy-tomb-2", "legacy-tomb-3", "legacy-tomb-4"], "backupDistance": {"min": 10, "max": 30},  # unplugged_effects.txt:46-84 (random_list 25 each)
    "coreInitializer": "legacy-core", "peripheryInitializer": "legacy-periphery",
    "borderRolls": [  # unplugged_effects.txt:176-315, the difficulty level of a flagged system by border flag (weight, level)
        {"ring": 3, "rolls": [[55, 4], [30, 3], [10, 5], [5, 7]]},
        {"ring": 2, "rolls": [[50, 11], [25, 14], [15, 17], [10, 21]]},
        {"ring": 1, "rolls": [[50, 25], [25, 28], [15, 33], [10, 35]]},
    ],
    "otherBorderLevel": 5, "peripheryRolls": [[50, 37], [35, 42], [15, 44]],  # unplugged_effects.txt:316-323 (default branch), unplugged_initializers.txt:716-741
    "makerLevel": 7, "takenLevel": 10, "unpluggedLevel": 15, "preFtlLevel": 3,  # unplugged_effects.txt:325-378, :388-400
    "fleet": {"corvetteCap": 7, "destroyerEvery": 7, "cruiserEvery": 11, "battleshipEvery": 17, "difficultyMult": 1},  # unplugged_effects.txt:408-562 (Ensign is the empty branch of is_difficulty)
    "designs": {"corvette": "unplugged-machine-legacy-corvette", "destroyer": "unplugged-machine-legacy-destroyer", "cruiser": "unplugged-machine-legacy-cruiser", "battleship": "unplugged-machine-legacy-battleship", "sentinel": "opus-sentinel"},
    "countries": {"assimilator": "unplugged_assimilator", "sentinel": "guardian_opus_sentinel"},
    "carrierFlag": "unplugged_machine_legacy_carrier_flag", "preFtlCarrierFlag": "unplugged_pre_ftl_carrier_flag",
    "creatorsDeposits": [  # unplugged_effects.txt:335-378 (random_list 25 each, after clear_deposits)
        [deposit("d_mineral_fields"), deposit("d_tempestous_mountain"), deposit("d_bomb_crater"), deposit("d_bomb_crater"), deposit("d_radioactive_wasteland"), deposit("d_radioactive_wasteland"), deposit("d_radioactive_wasteland")],
        [deposit("d_mineral_fields"), deposit("d_searing_desert"), deposit("d_bomb_crater"), deposit("d_bomb_crater"), deposit("d_bomb_crater"), deposit("d_radioactive_wasteland")],
        [deposit("d_ore_rich_caverns"), deposit("d_dust_caverns"), deposit("d_bomb_crater"), deposit("d_bomb_crater"), deposit("d_radioactive_wasteland"), deposit("d_radioactive_wasteland")],
        [deposit("d_ore_rich_caverns"), deposit("d_searing_desert"), deposit("d_bomb_crater"), deposit("d_bomb_crater"), deposit("d_radioactive_wasteland")],
    ],
    "makerDeposit": deposit("d_fallen_orbital_shipyard"), "startFleetShips": 3, "armies": 10  # :316-323; unplugged_events.txt:49-80 (unplugged.199 civil war fleet and 10 assault armies)
}


COUNTRY_MODIFIERS = ("unplugged_rerouted_medical_resources", "unplugged_partial_system_access", "unplugged_free_speech_encouraged")  # M45b: country modifiers of events 5001.a, 5003.d, 5004.c (unplugged_events.txt:4066, 4262, 4377)


DAYS_PER_YEAR = 360
POSITIVE = "positive"


def option(option_id: str, **fields: Any) -> dict[str, Any]:
    return {"id": option_id, "requires": [], "costs": [], "country": None, "home": None, "killPositive": 0, "killChance": 1.0, "devastation": 0, "stations": False, "ethics": [], **fields}


AFTERMATH = {  # M45b: events 5001-5004, unplugged_events.txt:4055-4384; queued by unplugged_decyberization_random_event_effect (unplugged_effects.txt:942-983)
    "queue": {"none": 2, "events": 1, "days": 30, "random": 30},
    "events": [
        {"id": "unplugged.5001", "flag": "unplugged_5001_triggered", "immediate": [], "options": [
            option("a", country={"modifier": "unplugged-rerouted-medical-resources", "days": 3 * DAYS_PER_YEAR}, killPositive=1, killChance=1 / 3),  # 4066-4082: random_list 1 kills a pop, 2 nothing
            option("b", requires=[{"resource": "nanites", "amount": 100}], home={"modifier": "planet-new-colony-egalitarian-attraction", "days": 3 * DAYS_PER_YEAR}),  # 4084-4094
            option("c", killPositive=3),  # 4096-4108
        ]},
        {"id": "unplugged.5002", "flag": "unplugged_5002_triggered", "immediate": [], "options": [
            option("a", requires=[{"resource": "alloys", "amount": 100}, {"resource": "minerals", "amount": 500}], costs=[{"resource": "alloys", "amount": 100}, {"resource": "minerals", "amount": 500}]),  # 4130-4141
            option("b", killPositive=1, devastation=25),  # 4143-4175 (the enforcer pop is not modelled)
            option("c", home={"modifier": "unplugged-widespread-riots", "days": 5 * DAYS_PER_YEAR}),  # 4177-4187
        ]},
        {"id": "unplugged.5003", "flag": "unplugged_5003_triggered", "immediate": [], "options": [
            option("a", home={"modifier": "unplugged-building-new-planetary-interface", "days": 3 * DAYS_PER_YEAR}),  # 4211-4222
            option("b", requires=[{"resource": "energy", "amount": 2500}], costs=[{"resource": "energy", "amount": 2500}]),  # 4224-4234
            option("c", requires=[{"resource": "influence", "amount": 50}], costs=[{"resource": "influence", "amount": 50}], stations=True),  # 4236-4270 (only offered while a research station stands in the home system)
            option("d", country={"modifier": "unplugged-partial-system-access", "days": 5 * DAYS_PER_YEAR}),  # 4272-4282
        ]},
        {"id": "unplugged.5004", "flag": "unplugged_5004_triggered", "immediate": [{"op": "add", "ethic": "martial", "pops": 10}], "options": [
            option("a", requires=[{"resource": "unity", "amount": 50}], costs=[{"resource": "unity", "amount": 50}], ethics=[{"op": "add", "ethic": "equality", "pops": 5}]),  # 4310-4345
            option("b", ethics=[{"op": "transfer", "from": "martial", "ethic": "order", "pops": 5}]),  # 4347-4370
            option("c", country={"modifier": "unplugged-free-speech-encouraged", "days": 5 * DAYS_PER_YEAR}),  # 4372-4382
        ]},
    ],
}


def unplugged_table() -> dict[str, Any]:
    return {"aftermath": AFTERMATH, "modifiers": [tables_apocalypse.static_row(name, tables_apocalypse.UNPLUGGED_MODIFIERS) for name in COUNTRY_MODIFIERS], "constants": [{"origin": "unplugged", "situation": "situation-unplugged-identity", "tombSystems": LEGACY_TOMB_SYSTEMS, "tombClass": TOMB_CLASS, "ringWeights": LEGACY_BORDER_WEIGHTS, "categories": LEGACY_CATEGORIES}], "identity": IDENTITY, "legacy": LEGACY}


def extract_extreme_frontiers() -> dict[str, Any]:
    return {"categories": output.sorted_rows(category_rows()), "toxify": toxify_table(), "unplugged": unplugged_table()}
