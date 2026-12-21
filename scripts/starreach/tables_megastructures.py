from __future__ import annotations

import re
from typing import Any

import modifiers
import output
import renames
import report
import source
import tables_auras
import triggers
import weights

TABLE = "megastructures"
FILES = (
    "00_ring_world", "01_dyson_sphere", "02_spy_orb", "03_think_tank", "05_gateways", "06_matter_decompressor",
    "07_strategic_coordination_center", "08_mega_art_installation", "09_interstellar_assembly", "11_mega_shipyard",
    "18_dyson_swarm", "habitats", "13_quantum_catapult", "14_hyper_relay", "17_orbital_arc_furnace", "15_orbital_ring",  # M33
    "20_grand_archive",  # M39
    "19_deep_space_citadel", "31_dyson_gun",  # M47
    "22_galactic_crucible",  # M43c
    "22_shroud_seal",  # M46g
)
ARC_DEPOSITS = "common/deposits/13_machine_age_deposits.txt"
ARC_MODE = "arc_furnace_overclock_balanced"
ARC_MODE_PREFIX = "arc_furnace_overclock_"  # M47: common/scripted_triggers/02_scripted_triggers_machine_age.txt 175-213
OVERCLOCK_FILE = "common/megastructure_overclock_types/01_overclock_types.txt"  # M47
CITADEL_SIZES = "common/ship_sizes/00_space_citadel.txt"  # M47
NOT_BUILT = {  # M47: files left out with the reason, written to the report
    "23_galactic_halls": "galactic halls: Willpower (Force of Will) content; every ethic variant needs an ideology (23_galactic_halls.txt 44-52) and the modules need has_force_of_will_dlc (01_galactic_hall_modules.txt 8)",
    "21_behemoth_egg": "behemoth egg: owned by the behemoth crisis (M36)",
    "12_crisis_sphere": "crisis sphere: owned by the Contingency crisis",
    "16_cosmogenesis_needle": "cosmogenesis needle: owned by the cosmogenesis crisis (M41)",
    "16_cosmogenesis_world": "cosmogenesis world: owned by the cosmogenesis crisis (M41)",
}
# M46g: the family sorts at its largest ai_weight, the set = 1000 (22_shroud_seal.txt:151-165); the weight itself is per system (SHROUD_SEAL.aiWeight)
RELIC_PRODUCES = {"shroud_seal"}  # M46g: its produces block is gated on owner has_relic r_the_lost_patron (22_shroud_seal.txt:25-33); the output is in the auras constants (sealRelicUnity), read by SHROUD_SEAL
DEFAULT_OVERCLOCK_WEIGHT = 100  # M47: common/megastructure_overclock_types/99_README_OVERCLOCKS.txt ai_weight, "A mode with no ai_weight block ... weighs 100"
CITADEL_LEVELS = {  # M47: stage id -> starbase_deep_space_citadel_N ship size
    "deep-space-citadel-1": "starbase_deep_space_citadel_2",
    "deep-space-citadel-2": "starbase_deep_space_citadel_3",
}
FAMILY_KEYS = {
    "dyson_swarm": ("solar-shell", "swarm"),
    "dyson_sphere": ("solar-shell", "sphere"),
    "think_tank": ("research-nexus", ""),
    "spy_orb": ("watch-array", ""),
    "matter_decompressor": ("ore-decompressor", ""),
    "strategic_coordination_center": ("war-coordination-hub", ""),
    "mega_art_installation": ("grand-gallery", ""),
    "interstellar_assembly": ("stellar-assembly", ""),
    "mega_shipyard": ("orbital-dockyard", ""),
    "ring_world": ("ring-world", ""),
    "gateway": ("gate", ""),
    "habitat_central_complex": ("habitat", ""),
    "quantum_catapult": ("catapult", ""),
    "hyper_relay": ("hyper-relay", ""),
    "orbital_arc_furnace": ("arc-furnace", ""),
    "orbital_ring": ("orbital-ring", ""),  # M33
    "grand_archive": ("grand-archive", ""),  # M39
    "deep_space_citadel": ("deep-space-citadel", ""),  # M47
    "dyson_gun": ("dyson-gun", ""),  # M47
    "galactic_crucible": ("galactic-crucible", ""),  # M43c
    "shroud_seal": ("shroud-seal", ""),  # M46g
}
EXTRA_MODIFIERS = {"empire_size_mult": ("empire-size", 1)}
RUINED_STAGES = {"dyson_sphere_ruined", "think_tank_ruined", "spy_orb_ruined", "ring_world_ruined", "mega_shipyard_ruined", "galactic_crucible_ruined"}  # M24, M43f (22_galactic_crucible.txt:343)
RESTORED_STAGES = {"dyson_sphere_restored", "think_tank_restored", "spy_orb_restored", "ring_world_restored", "mega_shipyard_restored"}  # M24
TECH_OVERRIDES = {"habitat_central_complex": ["tech_habitat_1"], **{key: ["tech_mega_engineering"] for key in RESTORED_STAGES}, "grand_archive_0": []}  # M39: its potential (default country type, no archive yet) is the one-per-empire site rule  # M24: each restored stage's possible block requires it (01_dyson_sphere.txt 940, 03_think_tank.txt 488, 02_spy_orb.txt 469, 11_mega_shipyard.txt 430, 00_ring_world.txt 443)
SCRIPT_ONLY_STAGES = {"ring_world_2", "gateway_ruined"} | RUINED_STAGES
KEPT_REPAIRS = {"gateway_restored"} | RESTORED_STAGES
EVENT_ONLY = re.compile(r"ruined|restored|derelict|ness|disco")
ON_COMPLETE = {
    "ring_world_2_intermediate": "ring-sections",
    "ring_world_3_intermediate": "ring-segment",
    "habitat_central_complex": "habitat",
    "ring_world_restored": "ring-segment",  # M24
    "orbital_ring": "orbital-ring",  # M33
    "deep_space_citadel_0": "citadel",  # M47
    "shroud_seal": "shroud-seal",  # M46g
    **{f"galactic_crucible_{level}": "crucible" for level in range(6)},  # M43c: on_build_complete sets the Hyperthermia_Lv* flags (22_galactic_crucible.txt:58-78, 174-178, 212-216, 250-254, 289-293, 321-326)
}
ENDS_FAMILY = {
    "gateway_final": "gate-active",
    "gateway_restored": "gate-active",
    "hyper_relay": "relay-active",
    "quantum_catapult_1": "catapult-active",
    "quantum_catapult_2": "catapult-active",
    "quantum_catapult_3": "catapult-active",
    "dyson_gun_1": "dyson-gun-active",  # M47: 31_dyson_gun.txt 215-411 (scripted_action = dyson_shoot)
    "dyson_gun_2": "dyson-gun-active",
    "dyson_gun_3": "dyson-gun-active",
}
SITES = {
    "solar-shell": ("star", ["inside-border", "surveyed-system", "no-other-megastructure", "single-star", "no-exotic-star", "no-colonies", "swarm-limit", "stable-star", "star-station-deposit"]),  # M47, M43d (18_dyson_swarm.txt:165-170 requires_stable_star): 18_dyson_swarm.txt 120-137 (limit) and 160-175 (deposit on the star)
    "research-nexus": ("planet", ["inside-border", "surveyed-system", "no-other-megastructure", "planet-major", "planet-not-habitable", "one-per-empire"]),
    "watch-array": ("planet", ["inside-border", "surveyed-system", "no-other-megastructure", "planet-major", "planet-not-habitable", "one-per-empire"]),
    "ore-decompressor": ("star", ["inside-border", "surveyed-system", "no-other-megastructure", "black-hole", "no-colonizable-planets", "one-per-empire"]),
    "war-coordination-hub": ("planet", ["inside-border", "surveyed-system", "no-other-megastructure", "planet-major", "planet-not-habitable", "one-per-empire"]),
    "grand-gallery": ("planet", ["inside-border", "surveyed-system", "no-other-megastructure", "planet-major", "planet-not-habitable", "one-per-empire"]),
    "stellar-assembly": ("planet", ["inside-border", "surveyed-system", "no-other-megastructure", "planet-major", "planet-not-habitable", "capital-system", "one-per-empire"]),
    "orbital-dockyard": ("star", ["inside-border", "surveyed-system", "no-other-megastructure", "single-star", "no-exotic-star"]),
    "ring-world": ("star", ["inside-border", "surveyed-system", "no-other-megastructure", "single-star", "no-black-hole", "no-colonizable-planets", "has-planets"]),
    "gate": ("system", ["inside-border"]),
    "habitat": ("planet", ["inside-border", "surveyed-system", "planet-major", "no-habitat-in-system"]),
    "hyper-relay": ("system", ["inside-border", "surveyed-system", "no-relay-in-system"]),
    "catapult": ("star", ["inside-border", "surveyed-system", "no-other-megastructure", "neutron-or-pulsar"]),
    "arc-furnace": ("planet", ["inside-border", "surveyed-system", "no-solar-shell", "no-arc-furnace-in-system", "arc-furnace-limit", "molten-planet"]),
    "grand-archive": ("planet", ["inside-border", "surveyed-system", "no-other-megastructure", "planet-major", "planet-not-habitable", "one-per-empire", "system-pop-amount"]),  # M39: 20_grand_archive.txt 30-70
    "orbital-ring": ("planet", ["inside-border", "surveyed-system", "own-colony", "no-megastructure-on-planet", "no-ring-on-planet", "not-artificial"]),  # M33: 15_orbital_ring.txt 54-115
    "deep-space-citadel": ("system", ["inside-border", "surveyed-system", "citadel-limit"]),  # M47: 19_deep_space_citadel.txt 66-117
    "dyson-gun": ("star", ["inside-border", "surveyed-system", "no-other-megastructure", "neutron-or-pulsar"]),  # M47: 31_dyson_gun.txt 49-110
    "shroud-seal": ("system", ["inside-border", "surveyed-system", "no-seal-in-system"]),  # M46g: 22_shroud_seal.txt possible (system_ownership_or_waystation_check, system_surveyed_or_waystation_check, NOT has_megastructure = shroud_seal)
    "galactic-crucible": ("star", ["inside-border", "surveyed-system", "no-arc-furnace-in-system", "no-exotic-star", "single-star", "no-other-megastructure", "no-colonies"]),  # M43c: 22_galactic_crucible.txt 24-76 (possible) and 80-95 (placement on a star)
}


def family_of(key: str) -> tuple[str, str] | None:
    for prefix, found in FAMILY_KEYS.items():
        if key == prefix or key.startswith(prefix + "_"):
            return found
    return None


def stage_id(key: str) -> str | None:
    if key == "ring_world_2":
        return "ring-world-section"
    for prefix, (family, tag) in FAMILY_KEYS.items():
        if key == prefix or key.startswith(prefix + "_"):
            rest = key[len(prefix):].strip("_").replace("_intermediate", "").replace("_", "-")
            parts = [family, tag, rest] if prefix.startswith("dyson") else [family, rest]
            return "-".join(part for part in parts if part)
    return None


def arc_deposit_output(key: str, row: str) -> dict[str, float] | None:
    for deposit, block in source.parse(ARC_DEPOSITS):
        if deposit != "d_" + key.removeprefix("orbital_") or not isinstance(block, list):
            continue
        resources = source.named(block).get("resources", [])
        kept = []
        for found, value in source.pairs(resources):
            if found != "produces" or not isinstance(value, list):
                continue
            trigger = source.named(source.named(value).get("trigger", []))
            if not trigger or trigger.get(ARC_MODE) == "yes":
                kept.append(value)
        return amounts(kept, row)
    return {}


def cost_blocks(resources: Any) -> list[Any]:
    return [value for key, value in source.pairs(resources) if key == "cost" and isinstance(value, list)]


def bio_variant(block: Any) -> bool:
    trigger = source.named(source.named(block).get("trigger", []))
    return trigger.get("country_uses_bio_ships") == "yes"


def amounts(blocks: list[Any], row: str) -> dict[str, float] | None:
    total: dict[str, float] = {}
    for block in blocks:
        for key, raw in source.pairs(block):
            if key in ("trigger", "mult") or not isinstance(raw, str):
                continue
            resource = renames.resource(key)
            if resource is None:
                report.exclude_row(TABLE, row, f"cost or yield in unsupported resource {key}")
                return None
            total[resource] = total.get(resource, 0) + source.scalar(raw)
    return total


def flows(resources: Any, field: str, row: str) -> dict[str, float] | None:
    blocks = [value for key, value in source.pairs(resources) if key == field and isinstance(value, list)]
    return amounts(blocks, row)


def stage_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    row_id = stage_id(key)
    family = family_of(key)[0]
    potential = None
    extra_tech: list[str] = []
    if key in TECH_OVERRIDES:
        extra_tech = TECH_OVERRIDES[key]
    elif key not in SCRIPT_ONLY_STAGES and "potential" in fields:
        compiled = weights.compile_row_condition(triggers.without_absent_flags(fields["potential"]) if key.startswith("galactic_crucible") else fields["potential"], TABLE, row_id, "potential")  # M43c: the stage gates are crisis levels and Hyperthermia flags
        if compiled is None:
            return None
        compiled = triggers.simplify(compiled, {})
        if triggers.is_const(compiled, False):
            report.exclude_row(TABLE, row_id, "potential is false under the plan's DLC set")
            return None
        if compiled.get("op") == "has-technology":
            extra_tech = [compiled["value"]]
        elif not triggers.is_const(compiled, True):
            potential = compiled
    resources = fields.get("resources", [])
    kept_costs = [block for block in cost_blocks(resources) if not bio_variant(block)]
    cost = amounts(kept_costs, row_id)
    upkeep = flows(resources, "upkeep", row_id)
    produces = arc_deposit_output(key, row_id) if key.startswith("orbital_arc_furnace_") else {} if key in RELIC_PRODUCES else flows(resources, "produces", row_id)
    if cost is None or upkeep is None or produces is None:
        return None
    mapped = modifiers.map_modifiers(fields.get("country_modifier", []), TABLE, row_id, EXTRA_MODIFIERS)
    prerequisites = [renames.generic(tech) for tech in fields.get("prerequisites", []) if isinstance(tech, str)] + [renames.generic(tech) for tech in extra_tech]
    upgrade = [stage_id(source_key) for source_key in fields.get("upgrade_from", []) if isinstance(source_key, str)]
    row: dict[str, Any] = {
        "id": row_id,
        "family": family,
        "buildDays": source.scalar(fields.get("build_time"), 0),
        "cost": cost,
        "upkeep": upkeep,
        "produces": produces,
        "prerequisites": prerequisites,
        "upgradeFrom": [item for item in upgrade if item],
        "modifiers": mapped,
        "reach": source.scalar(source.named(fields.get("station_modifier", [])).get("catapult_range_base"), 0),
        "shipyardCapacity": source.scalar(source.named(fields.get("station_modifier", [])).get("starbase_shipyard_capacity_add"), 0),
        "onComplete": ON_COMPLETE.get(key, ENDS_FAMILY.get(key, "none")),
    }
    row["potential"] = potential if potential is not None else triggers.TRUE
    return row


def citadel_size_cost(block: Any) -> bool:  # M47
    trigger = source.named(source.named(block).get("trigger", []))
    if not trigger:
        return True
    if "NOT" in trigger:
        return True
    origin = source.named(trigger.get("from", []))
    return origin.get("country_uses_bio_ships") == "no"


def citadel_size(ship_size: str) -> dict[str, Any]:  # M47
    for key, block in source.parse(CITADEL_SIZES):
        if key == ship_size and isinstance(block, list):
            return source.named(block)
    return {}


def citadel_flows(ship_size: str, row: str) -> tuple[dict[str, float], dict[str, float], int]:  # M47
    fields = citadel_size(ship_size)
    resources = fields.get("resources", [])
    cost = amounts([block for block in cost_blocks(resources) if citadel_size_cost(block)], row)
    upkeep = flows(resources, "upkeep", row)
    return cost or {}, upkeep or {}, int(source.scalar(fields.get("base_buildtime"), 0))


def citadel_levels(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:  # M47
    first = next(row for row in rows if row["id"] == "deep-space-citadel-0")
    first["upkeep"] = citadel_flows("starbase_deep_space_citadel_1", first["id"])[1]
    levels = []
    previous = first["id"]
    for stage, ship_size in CITADEL_LEVELS.items():
        cost, upkeep, days = citadel_flows(ship_size, stage)
        levels.append({
            "id": stage, "family": "deep-space-citadel", "buildDays": days, "cost": cost, "upkeep": upkeep, "produces": {},
            "prerequisites": list(first["prerequisites"]), "upgradeFrom": [previous], "modifiers": [], "reach": 0, "onComplete": "citadel", "potential": triggers.TRUE,
        })
        previous = stage
    return levels


def arc_mode_outputs(key: str, row: str) -> dict[str, dict[str, float]]:  # M47
    outputs: dict[str, dict[str, float]] = {}
    for deposit, block in source.parse(ARC_DEPOSITS):
        if deposit != "d_" + key.removeprefix("orbital_") or not isinstance(block, list):
            continue
        for found, value in source.pairs(source.named(block).get("resources", [])):
            if found != "produces" or not isinstance(value, list):
                continue
            mode = next((name.removeprefix(ARC_MODE_PREFIX) for name, flag in source.named(source.named(value).get("trigger", [])).items() if name.startswith(ARC_MODE_PREFIX) and flag == "yes"), None)
            if mode is not None:
                outputs[mode] = amounts([value], row) or {}
    return outputs


CRUCIBLE_OVERCLOCK_STAGES = range(1, 6)  # M43c: overclock_types on galactic_crucible_1..5 (22_galactic_crucible.txt:180, 218, 256, 294, 328); galactic_crucible_0 lists none


def crucible_modes(key: str, block: Any) -> list[dict[str, Any]]:  # M43c
    fields = source.named(block)
    row_id = key.removeprefix("overclock_gc_").replace("_", "-")
    potential = weights.compile_row_condition(fields["potential"], TABLE, key, "potential")
    if potential is None:
        return []
    resources = fields.get("resources", [])
    produces = flows(resources, "produces", key) or {}
    upkeep = flows(resources, "upkeep", key) or {}
    mapped = modifiers.map_modifiers(fields.get("country_modifier", []), TABLE, key)
    return [{
        "id": f"galactic-crucible-{level}-{row_id}", "stage": f"galactic-crucible-{level}", "group": fields.get("overclock_group", key), "produces": produces,
        "energyUpkeepMult": 0, "switchCost": {}, "aiWeight": source.scalar(fields.get("ai_weight"), DEFAULT_OVERCLOCK_WEIGHT), "potential": potential,
        "upkeep": upkeep, "modifiers": mapped,
    } for level in CRUCIBLE_OVERCLOCK_STAGES]


def overclock_rows() -> list[dict[str, Any]]:  # M47
    rows: list[dict[str, Any]] = []
    for key, block in source.parse(OVERCLOCK_FILE):
        if not isinstance(block, list) or not key.startswith("overclock_arc_furnace_"):
            if isinstance(block, list) and key.startswith("overclock_gc_"):
                rows.extend(crucible_modes(key, block))  # M43c
            continue
        fields = source.named(block)
        tier, mode = key.removeprefix("overclock_arc_furnace_").split("_", 1)
        stage = f"arc-furnace-{tier}"
        outputs = arc_mode_outputs(f"orbital_arc_furnace_{tier}", key).get(mode)
        if outputs is None:
            report.exclude_row(TABLE, key, "no deposit output for this smelting mode")
            continue
        potential = triggers.TRUE
        if "potential" in fields:
            compiled = weights.compile_row_condition(fields["potential"], TABLE, key, "potential")
            if compiled is None:
                continue
            potential = compiled
        cost = flows(fields.get("resources", []), "cost", key) or {}
        modifier = source.named(fields.get("megastructure_modifier", []))
        weight = fields.get("ai_weight")
        rows.append({
            "id": f"{stage}-{mode.replace('_', '-')}",
            "stage": stage,
            "group": fields.get("overclock_group", key),
            "produces": outputs,
            "energyUpkeepMult": source.scalar(modifier.get("megastructures_energy_upkeep_mult"), 0),
            "switchCost": cost,
            "aiWeight": source.scalar(weight, DEFAULT_OVERCLOCK_WEIGHT),
            "potential": potential,
            "upkeep": {},
            "modifiers": [],
        })
    return rows


def reachable(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    kept = {row["id"]: row for row in rows if not row["upgradeFrom"]}
    changed = True
    while changed:
        changed = False
        for row in rows:
            if row["id"] not in kept and any(source_id in kept for source_id in row["upgradeFrom"]):
                kept[row["id"]] = row
                changed = True
    for row in rows:
        if row["id"] not in kept:
            report.exclude_row(TABLE, row["id"], "no kept stage leads to it")
    for row in kept.values():
        row["upgradeFrom"] = [source_id for source_id in row["upgradeFrom"] if source_id in kept]
    return [row for row in rows if row["id"] in kept]


def ai_factor(block: Any) -> float:
    weight = source.named(source.named(block).get("ai_weight", []))
    return source.scalar(weight.get("factor"), 0)


def extract_megastructures() -> dict[str, Any]:
    rows: list[dict[str, Any]] = []
    factors: dict[str, float] = {}
    for name in FILES:
        for key, block in source.parse(f"common/megastructures/{name}.txt"):
            if not isinstance(block, list) or family_of(key) is None:
                continue
            fields = source.named(block)
            if not (fields.get("build_time") or key in SCRIPT_ONLY_STAGES):
                report.exclude_row(TABLE, key, "ruined, derelict or event-only stage")
                continue
            if EVENT_ONLY.search(key) and key not in SCRIPT_ONLY_STAGES and key not in KEPT_REPAIRS:
                report.exclude_row(TABLE, key, "ruined, restored, derelict, event-only or Nemesis-only stage (ruins belong to DP33)")
                continue
            row = stage_row(key, block)
            if row is not None:
                rows.append(row)
                factor = ai_factor(block)
                if factor:
                    factors[row["family"]] = factor
    for name, reason in NOT_BUILT.items():
        for key, block in source.parse(f"common/megastructures/{name}.txt"):
            if isinstance(block, list) and not key.startswith("@"):
                report.exclude_row(TABLE, key, reason)
    rows = reachable(rows + citadel_levels(rows))
    overclocks = overclock_rows()
    families = []
    for family, (kind, rules) in SITES.items():
        stages = [row["id"] for row in rows if row["family"] == family]
        if stages:
            families.append({"id": family, "site": kind, "rules": rules, "aiWeight": tables_auras.seal_ai()["rush"] if family == "shroud-seal" else factors.get(family, 1)})
    constants = {
        "megastructureLimit": 1,
        "habitatBaseDistricts": 6,
        "habitatMajorShare": 0.25,
        "ringSections": 4,
        "arcFurnaceBaseLimit": 0,
        "relayCapitalWeight": 3,
        "relayColonyWeight": 1.5,
        "relayNeighborWeight": 1.5,
        "buildSpeedFloor": 0.1,
        "archiveMinPopAmount": 2500,  # M39: 20_grand_archive.txt 59-63 (pop_amount >= 2500)
        "overclockCooldown": source.variable("arc_furnace_overclock_cooldown"),  # M47: 07_scripted_variables_machine_age.txt 7, 17_orbital_arc_furnace.txt 509
        "gunCooldownDays": 20,  # M47: common/scripted_actions/04_dyson_gun.txt 148 (cooldown = 20)
        "gunTargetLockDays": 3600,  # M47: common/scripted_effects/nomads_effects.txt 1226-1229 (ai_dyson_gun_limit star flag)
        "gunMinEnergy": 10000,  # M47: scripted_actions/04_dyson_gun.txt 116-123 (the AI fires only at 10000 energy)
        "gunDevastationEnergy": 10000,  # M47: nomads_effects.txt 1286-1291 (charge >= 10000 devastates colonies)
        "gunDevastation": [10, 25, 50],  # nomads_effects.txt 1328, 1365, 1403 (AMOUNT on an unshielded colony, stages 1-3)
        "gunShieldedDevastation": [1, 2.5, 5],  # same lines (SHIELDED behind a planetary shield generator or ozone thickener, scripted_triggers/09_scripted_triggers_nomads.txt:1377)
        "gunDamageDivisors": [100, 50, 10],  # M47: nomads_effects.txt 1296-1425 (charge / 100, / 50, / 10 for stages 1-3)
        "gunCatapultJumps": 25,  # M47: 31_dyson_gun.txt 160-175 (no catapult within 25 jumps)
    }
    return {"megastructureStages": output.sorted_rows(rows), "families": output.sorted_rows(families), "overclocks": output.sorted_rows(overclocks), "constants": [constants]}
