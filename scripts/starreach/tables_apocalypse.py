from __future__ import annotations

from typing import Any

import renames
import report
import source
import tables_shortages
import tables_ships

TABLE = "apocalypse"
WEAPON_FILE = "common/component_templates/00_weapons_planet_killer.txt"
AURA_FILE = "common/component_templates/00_utilities_auras.txt"
PROJECT_FILE = "common/special_projects/00_projects_apocalypse.txt"
APOCALYPSE_MODIFIERS = "common/static_modifiers/06_static_modifiers_apocalypse.txt"
DOOMSDAY_MODIFIERS = "common/static_modifiers/11_static_modifiers_federations.txt"

TRUE = {"op": "const", "value": True}
FALSE = {"op": "const", "value": False}


def either(*predicates: dict[str, Any]) -> dict[str, Any]:
    return {"op": "or", "args": list(predicates)}


def all_of(*predicates: dict[str, Any]) -> dict[str, Any]:
    return {"op": "and", "args": list(predicates)}


def negated(predicate: dict[str, Any]) -> dict[str, Any]:
    return {"op": "not", "arg": predicate}


def ethic(*ids: str) -> dict[str, Any]:
    return either(*[{"op": "has-ethic", "value": item} for item in ids])


def civic(*ids: str) -> dict[str, Any]:
    return either(*[{"op": "has-valid-civic", "value": item} for item in ids])


PACIFIST = ethic("peaceful", "fanatic-peaceful")
SPIRITUALIST = ethic("devout", "fanatic-devout")
HOMICIDAL = civic("fanatic-purifiers", "machine-terminator", "hive-devouring-swarm")
MACHINE = {"op": "machine-empire", "value": True}
PSIONIC = {"op": "has-ascension-perk", "value": "mind-over-matter"}
ASSIMILATOR = civic("machine-assimilator")
FORGERS = civic("world-forgers", "hive-world-forgers", "machine-world-forgers", "corporate-world-forgers")
SMELTER_ORIGIN = {"op": "has-origin", "value": "red-giant"}
HYDROCENTRIC = {"op": "has-ascension-perk", "value": "hydrocentric"}
ARCHAEO_PK = {"op": "has-technology", "value": "archaeo-pk-devolving-beam"}
ARCHAEOENGINEERS = {"op": "has-ascension-perk", "value": "archaeoengineers"}

DEPOSIT_SETS = [["minerals-10", "minerals-6"], ["minerals-10", "minerals-2"], ["minerals-8"], ["minerals-4"]]
SHIELDED_DEPOSIT = "society-10"

WEAPONS: dict[str, dict[str, Any]] = {
    "cracker": {
        "key": "PLANET_KILLER_CRACKER", "tech": "tech_pk_cracker",
        "choice": negated(PACIFIST),
        "modifiers": [],
        "victimOpinion": ["cracked-my-world", "cracked-my-uninhabited-world"], "otherOpinion": ["cracked-a-world", "cracked-an-uninhabited-world"],
        "target": {"scope": "any", "own": "test", "needsPops": False, "classes": []},
        "effects": [
            {"op": "kill-pops", "who": "all"}, {"op": "destroy-colony"}, {"op": "set-class", "to": "shattered"}, {"op": "clear-deposits"},
            {"op": "add-deposit-set"},
        ],
    },
    "shielder": {
        "key": "PLANET_KILLER_SHIELDER", "tech": "tech_pk_shielder",
        "choice": PACIFIST,
        "modifiers": [{"factor": 8, "when": PACIFIST}],
        "victimOpinion": ["shielded-my-world"], "otherOpinion": ["shielded-a-world"],
        "target": {"scope": "habitable", "own": "none", "needsPops": False, "classes": []},
        "effects": [{"op": "set-class", "to": "shielded"}, {"op": "clear-deposits"}, {"op": "add-deposit", "id": SHIELDED_DEPOSIT}],
    },
    "neutron": {
        "key": "PLANET_KILLER_NEUTRON", "tech": "tech_pk_neutron",
        "choice": all_of(negated(PACIFIST), negated(all_of(SPIRITUALIST, PSIONIC))),
        "modifiers": [{"factor": 5, "when": negated(HOMICIDAL)}],
        "victimOpinion": ["swept-my-world"], "otherOpinion": ["swept-a-world"],
        "target": {"scope": "habitable", "own": "none", "needsPops": True, "classes": []},
        "effects": [{"op": "kill-pops", "who": "all"}, {"op": "destroy-colony"}, {"op": "body-modifier", "id": "neutron-bombarded", "days": 3600}],
    },
    "godray": {
        "key": "PLANET_KILLER_GODRAY", "tech": "tech_pk_godray",
        "choice": all_of(SPIRITUALIST, PSIONIC),
        "modifiers": [{"factor": 8, "when": SPIRITUALIST}],
        "victimOpinion": ["drenched-my-world"], "otherOpinion": ["drenched-a-world"],
        "target": {"scope": "habitable", "own": "any", "needsPops": False, "classes": []},
        "effects": [
            {"op": "kill-pops", "who": "without-ethic"}, {"op": "convert-ethic", "to": "devout"},
            {"op": "body-modifier", "id": "god-rayed", "days": 3600}, {"op": "own-modifier", "id": "uneasy-faith", "days": 3600},
        ],
    },
    "nanobots": {
        "key": "PLANET_KILLER_NANOBOTS", "tech": "tech_pk_nanobots",
        "choice": ASSIMILATOR,
        "modifiers": [{"factor": 10, "when": MACHINE}],
        "victimOpinion": ["assimilated-my-world"], "otherOpinion": ["assimilated-a-world"],
        "target": {"scope": "habitable", "own": "none", "needsPops": True, "classes": []},
        "effects": [{"op": "kill-pops", "who": "machine"}, {"op": "occupy"}],
    },
    "deluge": {
        "key": "PLANET_KILLER_DELUGE", "tech": "", "perk": "hydrocentric",
        "choice": HYDROCENTRIC,
        "modifiers": [],
        "victimOpinion": ["drenched-my-world"], "otherOpinion": ["drenched-a-world"],
        "target": {"scope": "colonizable", "own": "purge", "needsPops": False, "classes": []},
        "effects": [{"op": "kill-pops", "who": "all"}, {"op": "set-class", "to": "oceanic"}],
    },
    "toxifier": {
        "key": "PLANET_KILLER_TOXIFIER", "tech": "", "hull": "toxic-god",
        "choice": FALSE,
        "modifiers": [],
        "victimOpinion": ["toxified-my-world", "toxified-my-uninhabited-world"], "otherOpinion": ["toxified-a-world", "toxified-an-uninhabited-world"],
        "target": {"scope": "any", "own": "uninhabited", "needsPops": False, "classes": []},
        "effects": [{"op": "kill-pops", "who": "all"}, {"op": "destroy-colony"}, {"op": "set-class", "to": "toxic"}, {"op": "clear-deposits"}],
    },
    "devolution": {
        "key": "PLANET_KILLER_DEVOLUTION", "tech": "tech_archaeo_pk_devolving_beam",
        "choice": ARCHAEO_PK,
        "modifiers": [{"factor": 3, "when": negated(HOMICIDAL)}, {"factor": 3, "when": ARCHAEOENGINEERS}],
        "victimOpinion": ["devolved-my-world"], "otherOpinion": ["devolved-a-world"],
        "target": {"scope": "habitable", "own": "none", "needsPops": True, "classes": []},
        "effects": [{"op": "kill-pops", "who": "machine"}, {"op": "devolve-pops"}],
    },
    "smelter": {
        "key": "PLANET_KILLER_SMELTER", "tech": "tech_pk_smelter",
        "choice": either(SMELTER_ORIGIN, FORGERS),
        "modifiers": [{"factor": 2, "when": HOMICIDAL}],
        "victimOpinion": ["burned-my-world"], "otherOpinion": ["burned-a-world"],
        "target": {"scope": "any", "own": "purge", "needsPops": False, "classes": []},
        "effects": [
            {"op": "kill-pops", "who": "non-infernal"}, {"op": "set-class", "to": "volcanic"}, {"op": "clear-deposits"}, {"op": "occupy"},
        ],
    },
}

DEFERRED_WEAPONS = {
    "star-cracker": "needs the star_eater hull and the nemesis crisis chain (crisis.4550 in events/nemesis_crisis_events.txt:473), which belong to the crisis milestone",
}

AURAS = {
    "SHIP_AURA_SHIELD_DAMPENER": ("shield-dampener", "hostile_aura"),
    "SHIP_AURA_QUANTUM_DESTABILIZER": ("quantum-destabilizer", "hostile_aura"),
    "SHIP_AURA_SUBSPACE_SNARE": ("subspace-snare", "hostile_aura"),
    "SHIP_AURA_INSPIRING_PRESENCE": ("inspiring-presence", "friendly_aura"),
    "SHIP_AURA_TARGETING_GRID": ("targeting-grid", "friendly_aura"),
    "SHIP_AURA_NANOBOT_CLOUD": ("nanobot-cloud", "friendly_aura"),
}
DOOMSDAY_STAGES = {2: "doomsday_2", 3: "doomsday_3", 4: "doomsday_4", 5: "doomsday_5"}
BODY_MODIFIERS = ("neutron_bombarded", "god_rayed", "uneasy_faith", "colossus_victim")
UNPLUGGED_MODIFIERS = "common/static_modifiers/23_static_modifiers_unplugged.txt"  # M45b: planet modifiers the Unplugged origin and events 5002/5003 add to the home planet (unplugged_initializers.txt:79, unplugged_events.txt:4157, 4234)
EGALITARIAN_MODIFIER = "common/static_modifiers/02_static_modifiers.txt"
UNPLUGGED_BODY_MODIFIERS = ("unplugged_battlefield", "unplugged_widespread_riots", "unplugged_building_new_planetary_interface")

DOCUMENTED = {
    "victimDays": 10800,
    "doomsdayFirstDays": 5,
    "doomsdayStageDays": 3150,
    "doomsdayStageRandomDays": 900,
    "doomsdayFinalDays": 260,
    "doomsdayFinalRandomDays": 80,
    "projectProgressPoint": 0.5,
}


def csv_row(key: str) -> dict[str, float]:
    return tables_ships.weapon_stats()[key]


def weight_base(key: str) -> float:
    fields = tables_ships.keyed("common/component_templates", ("00_weapons_planet_killer.txt",))[key]
    weight = source.named(fields["ai_weight"]) if "ai_weight" in fields else {}
    return source.scalar(weight.get("factor", weight.get("weight")), 0)


def weapon_row(row_id: str, spec: dict[str, Any]) -> dict[str, Any]:
    stats = csv_row(spec["key"])
    return {
        "id": f"pk-{row_id}",
        "weapon": row_id,
        "tech": renames.generic(spec["tech"]) if spec["tech"] else "",
        "prerequisites": [renames.generic(spec["tech"])] if spec["tech"] else [],
        "perk": spec.get("perk", ""),
        "hull": spec.get("hull", "colossus"),
        "windup": stats["min_windup"],
        "cooldown": stats["cooldown"],
        "power": stats["power"],
        "weight": {"base": weight_base(spec["key"]), "modifiers": spec["modifiers"]},
        "choice": spec["choice"],
        "target": spec["target"],
        "effects": spec["effects"],
        "victimOpinion": spec["victimOpinion"],
        "otherOpinion": spec["otherOpinion"],
    }


def aura_rows() -> list[dict[str, Any]]:
    import modifiers

    templates = tables_ships.keyed("common/component_templates", ("00_utilities_auras.txt",))
    rows = []
    for key, (row_id, side) in AURAS.items():
        fields = templates[key]
        inner = source.named(fields[side])
        stack = source.named(inner["stack_info"])
        rows.append({
            "id": row_id,
            "side": side.removesuffix("_aura"),
            "stack": stack["id"],
            "priority": source.scalar(stack["priority"]),
            "radius": source.scalar(inner["radius"]),
            "weight": source.scalar(source.named(fields["ai_weight"])["weight"]),
            "modifiers": modifiers.map_modifiers(inner["modifier"], TABLE, row_id),
        })
    return rows


def static_row(name: str, file: str) -> dict[str, Any]:
    block = {key: value for key, value in source.parse(file) if isinstance(value, list)}[name]
    return {"id": name.replace("_", "-"), "modifiers": tables_shortages.mapped(tables_shortages.scalar_pairs(block), f"{TABLE}:{name}")}


def project_row() -> dict[str, Any]:
    fields = source.named(next(block for key, block in source.parse(PROJECT_FILE) if key == "special_project"))
    return {"id": "colossus-project", "cost": source.scalar(fields["cost"]), "department": "engineering", "perk": "colossus", "colossusTech": "colossus"}


def extract_apocalypse() -> dict[str, Any]:
    weapons = []
    for row_id, spec in WEAPONS.items():
        if spec["tech"] and spec["tech"] not in tables_ships.known_techs():
            report.exclude_row(TABLE, f"pk-{row_id}", f"unlock tech {renames.generic(spec['tech'])} is outside the tree (M29b archaeotech)")
            continue
        weapons.append(weapon_row(row_id, spec))
    for row_id, reason in DEFERRED_WEAPONS.items():
        report.exclude_row(TABLE, f"pk-{row_id}", reason)
    doomsday = [{"stage": stage, **static_row(name, DOOMSDAY_MODIFIERS)} for stage, name in DOOMSDAY_STAGES.items()]
    modifiers = [static_row(name, APOCALYPSE_MODIFIERS) for name in BODY_MODIFIERS] + [static_row(name, UNPLUGGED_MODIFIERS) for name in UNPLUGGED_BODY_MODIFIERS] + [static_row("planet_new_colony_egalitarian_attraction", EGALITARIAN_MODIFIER)]
    return {
        "weapons": weapons,
        "auras": aura_rows(),
        "doomsday": doomsday,
        "modifiers": modifiers,
        "project": [project_row()],
        "depositSets": [{"id": f"set-{index}", "deposits": deposits} for index, deposits in enumerate(DEPOSIT_SETS)],
        "constants": [DOCUMENTED],
    }
