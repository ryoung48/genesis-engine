from __future__ import annotations

from typing import Any

import inline
import modifiers
import renames
import report
import source
import tables_economy
import tables_galaxy
import tables_government
import tables_sectors
import tables_special
import tables_worlds
import triggers
import weights

ORIGIN_FILE = "common/governments/civics/00_origins.txt"
ACTOR_ORIGIN_FILE = "common/governments/civics/01_origins_non_playable.txt"
ACTOR_ORIGINS = {"origin_fallen_empire"}  # every fallen_empire country of the 4.6.2 observer saves carries it; playable = { always = no } keeps it out of the roll
INITIALIZER_FILES = {
    "ocean_paradise_start": "aquatics_initializers",
    "mindwarden_system_init": "shroud_initializers",
    "fear_of_the_dark_system": "first_contact_initializers",
    "cosmic_dawn_start": "infernals_system_initializers",
    "toxic_knights_start": "toxoid_initializers",
    "red_giant_start": "infernals_system_initializers",
    "void_dweller_system": "federations_initializers",
    "shattered_ring_start": "federations_initializers",
    "origin_unplugged_starting_system_init": "unplugged_initializers",
}
INITIALIZER_IDS = {
    "ocean_paradise_start": "origin-ocean-paradise",
    "mindwarden_system_init": "origin-mindwarden",
    "fear_of_the_dark_system": "origin-fear-of-the-dark",
    "cosmic_dawn_start": "origin-cosmic-dawn",
    "toxic_knights_start": "origin-toxic-knights",
    "red_giant_start": "origin-red-giant",
    "void_dweller_system": "origin-void-dweller",
    "shattered_ring_start": "origin-shattered-ring",
    "origin_unplugged_starting_system_init": "origin-unplugged",
}
ORIGIN_TEMPLATE_GROUP = "origin"
IGNORED_FLAGS = {"custom_start_screen", "requires_ideologies"}
BASELINE_RURAL = {"generator": 2, "mining": 2, "farming": 3}
DISTRICT_VARIABLES = {"energy_districts": "generator", "mining_districts": "mining", "farming_districts": "farming"}
SCRIPT_NAMES = {"origin_mechanists": "origin_mechanist", "origin_mindwardens": "origin_mindwarden"}
CONDITION_REWRITES: dict[str, tuple[str, Any]] = {
    "country_uses_food_game_start": ("species_archetype", "BIOLOGICAL"),
    "is_lithoid": ("species_archetype", "LITHOID"),
    "is_infernal_empire": ("always", "no"),
}
CAPITAL_MODIFIERS = {
    "prosp_uni_mod": "origin-prosperous-unification",
    "prosp_uni_mod_gestalt": "origin-prosperous-unification-gestalt",
    "colonial_spirit_mod": "origin-colonial-spirit",
    "colonial_spirit_gestalt_mod": "origin-colonial-spirit-gestalt",
    "payback_unified_purpose": "origin-payback-unified-purpose",
    "payback_debris_field": "origin-payback-debris-field",
    "free_at_last_broken_shackles": "origin-free-at-last",
    "culture_shock_broken_shackles": "origin-culture-shock",
    "genetic_soup": "origin-genetic-soup",  # M36: static_modifiers/23_static_modifiers_biogenesis.txt:20, added to the capital by bio.1000 (biogenesis_origin_events.txt:11-35)
}
TRUE: dict[str, Any] = {"op": "const", "value": True}

HOLD_BACK = {
    "origin_broken_shackles": {"districts", "pops", "capital-modifier"},
    "origin_toxic_knights": {"districts", "pops"},
}
PLANET_SCOPE_TRIGGERS = {"is_planet_class", "has_carrier_flag", "has_planet_flag"}
OUT_OF_SCOPE = {
    "origin_scion": "start event origin.5 makes the empire a scion subject of a fallen empire (preset_scion); the subject table has no scion preset and no origin NPC patron (subject presets M34)",
    "origin_imperial_vassal": "start effect imperial_origin_start_effect creates an imperial NPC overlord and a vassal bond at game start; origin NPC empires are not built (M34 subject presets)",
    "origin_common_ground": "start event origin.55 spawns two NPC federation-member home systems and a federation at game start (federation_origin_planet_setup); origin NPC empires are not built (M34)",
    "origin_hegemon": "start event origin.55 spawns two NPC federation-member home systems and a federation at game start (federation_origin_planet_setup); origin NPC empires are not built (M34)",
    "origin_lost_colony": "start effect lost_colony_generate_parent_effect creates the parent empire as an NPC at game start; origin NPC empires are not built (M34)",
    "origin_here_be_dragons": "start event aquatics.100 creates the origin_dragon country and its fleet; origin NPC countries are not built (M34)",
    "origin_wilderness": "wilderness empires (biomass, virtual jobs, no districts) are not built (M36)",
    "origin_legendary_leader_death": "successor row swapped in by event paragon.5000 for the Paragons legendary ruler; the ruler traits come with M42",
    "origin_legendary_leader_imperial": "successor row swapped in by event paragon.5000 for the Paragons legendary ruler; the ruler traits come with M42",
    "origin_legendary_leader_dictatorial": "successor row swapped in by event paragon.5000 for the Paragons legendary ruler; the ruler traits come with M42",
}

DEFERRED: dict[str, list[tuple[str, str]]] = {
    "origin_default": [("nomad ark districts (nomadic empires not built)", "M37")],
    "origin_arc_welders": [("ruined arc furnace in the home system and the arc-furnace restoration", "M47")],
    "origin_broken_shackles": [("crashed-slaver-ship district and the low-tech capital buildings", "M23"), ("three pre-FTL systems and the low-tech research options", "M23"), ("clear_blockers and random blocker deposits", "M23")],
    "origin_cybernetic_creed": [("creed chain flavour events machine_age.2201-2230 (timed capital modifiers) and the ritualistic implants founder trait", "unscheduled")],  # M40: the four creed buildings and the creed choice (machine_age.1010) are built
    "origin_clone_army": [("clone vat buildings and event chain clones.10", "M48")],
    "origin_endbringers": [("closest planet becomes a shrouded planet, paranoia modifier and chain shroud.8010", "M46")],
    "origin_evolutionary_predators": [("the situation, its choices and the biosphere harvest are the evolutionary-predators module, not origin start ops (bio.1000 start_situation)", "M36")],
    "origin_fear_of_the_dark": [("reactive fotd events origin.6030-6099 (separatist reactions to player actions) and the pre-FTL haven natives (the haven is an ordinary dune moon with a pop counter)", "ORIGINS24")],
    "origin_fruitful": [("tiyanki partner country, feeder starbase building, tiyanki fleets and the fruitful partnership chain (origin.7000)", "M36")],
    "origin_galactic_doorstep": [("gateway swarm and shroud branches that need a hostile fleet spawn with the original scripted AI", "ORIGINS24")],
    "origin_legendary_leader": [("the leader_trait_legendary_leader ruler trait (it is not in the leader trait table) and the +3 ruler skill", "M42b")],
    "origin_life_seeded": [("planet-wide terraforming deposit and the gaia home world features", "M18")],
    "origin_lithoid": [("crater and four buried-lithoid deposits on the capital", "M48")],
    "origin_machine": [("prototype and ongoing-construction blocker deposits, d_energy_10 on the star and the broken home system", "unscheduled")],  # M40: blockers placed on the home world need the home district recount the origin district ops fix, which the deposit start op does not do
    "origin_mindwardens": [("ancient ward building and the exiled mindwarden country (shroud.6000); the origin weight multiplies by 0 for AI empires (00_origins.txt:489-549, lines 59-60) and the port is AI-only", "unscheduled")],
    "origin_necrophage": [("elevation chamber and the prepatent-pop feeding rules", "M48")],
    "origin_ocean_machines": [("uncapped farming flag on the capital", "unscheduled")],
    "origin_ocean_paradise": [("uncapped farming flag on the capital", "unscheduled")],
    "origin_payback": [("six ship-debris blocker deposits (d_ship_debris_payback_blocker has potential = no and a max-district effect the deposit table does not model)", "unscheduled")],  # M29b: the payback dig site and enlightenment zone buildings are built
    "origin_primal_calling": [("hunting building chosen by job and the space-fauna modifiers", "M39")],
    "origin_progenitor_hive": [("progenitor deposit on the capital", "M34")],
    "origin_red_giant": [("home system red_giant_start (pc_shattered and pc_broken planets) and unstable-star events", "M43")],
    "origin_remnants": [("six ruined-arcology blockers and size 22 on the relic capital (01_start_of_game_effects.txt:1381-1400), colonial-remains colonies (origin.3101) and the colony.9280 manufactorium chain", "unscheduled")],  # M29b: pc_relic home, archaeostudies tech and faculty are built
    "origin_shattered_ring": [("the uncapped-colony start flag and the advanced-start ring districts", "ORIGINS24")],
    "origin_shoulders_of_giants": [("extra home-system planets when fewer than six exist (origin.1199 tail) and the origin_shoulders_closure flag weights", "unscheduled")],  # M29b: site-ex-gravitas and its home-system follow-ups are built (archaeology.json originSites)
    "origin_shroud_forged": [("nexus zone, foundry, shroud rift deposits and the forged situation; the origin weight is 0 (00_origins.txt origin_shroud_forged random_weight base 0) so no AI empire starts with it", "unscheduled")],
    "origin_shroudwalker_apprentice": [("shroudwalker enclave country and seven shrouded planets (origin.5600)", "M34")],
    "origin_star_slingshot": [("pulsar system with the ruined quantum catapult (origin.3500)", "M47")],
    "origin_starlit_citadel": [("deep-space citadel in the home system (game_start.1)", "M47")],
    "origin_subterranean": [("subterranean urban zone on the extra mining district", "unscheduled")],
    "origin_subterranean_machines": [("subterranean urban zone on the extra mining district", "unscheduled")],
    "origin_synthetic_fertility": [("abandoned gene clinic (a tooltip-only building, 20_machine_age_buildings.txt:1421), the two abandoned-city blockers and the surrogate chain flavour events machine_age.3115-3326", "unscheduled")],  # M40: the identity repository, pathogenic genes, digitization situation and the robotic-workers surrogate pops are built
    "origin_toxic_knights": [("order keep, toxic-god deposits, knights and the habitat colony", "M48")],
    "origin_treasure_hunters": [("treasure hunt chain (Story1, Story5)", "M39")],
    "origin_tree_of_life": [("tree-of-life deposit on the capital", "M48")],
    "origin_unplugged": [("cyberization storyline and the starting system origin_unplugged_starting_system_init", "M45")],
    "origin_void_dwellers": [("habitat home districts, three owned habitats and the neighbour research and resource systems (void_dweller_home_planet_setup)", "M18")],
    "origin_void_machines": [("habitat home districts, three owned habitats and the neighbour research and resource systems (void_dweller_home_planet_setup)", "M18")],
}


def multiplied(block: Any) -> Any:
    if not isinstance(block, list):
        return block
    return [(("factor" if key == "multiply" else key), multiplied(value)) for key, value in block]


def op(kind: str, when: dict[str, Any] | None = None, **fields: Any) -> dict[str, Any]:
    return {"kind": kind, "when": when or TRUE, **fields}


def pairs_of(block: Any) -> list[tuple[str, Any]]:
    return list(source.pairs(block))


def without_origin(entries: Any, origin_key: str) -> Any:
    kept = []
    for item in entries if isinstance(entries, list) else []:
        key, value = item
        if key == "has_origin" and value == origin_key:
            continue
        kept.append((key, without_origin(value, origin_key) if isinstance(value, list) else value))
    return kept


def rewritten(entries: Any) -> Any:
    result = []
    for item in entries if isinstance(entries, list) else []:
        key, value = item
        if key in CONDITION_REWRITES:
            target, replacement = CONDITION_REWRITES[key]
            truthy = value == "yes"
            if target == "always":
                result.append(("always", "no" if truthy else "yes"))
            elif truthy:
                result.append((target, [("value", replacement)]))
            else:
                result.append(("NOT", [(target, [("value", replacement)])]))
            continue
        result.append((key, rewritten(value) if isinstance(value, list) else value))
    return result


def names_planet_scope(entries: Any) -> bool:
    return any(key in PLANET_SCOPE_TRIGGERS or (isinstance(value, list) and names_planet_scope(value)) for key, value in (entries if isinstance(entries, list) else []))


def compiled_limit(limit: Any, origin_key: str, row_id: str) -> dict[str, Any] | None:
    if names_planet_scope(limit):
        return None
    entries = rewritten(without_origin(limit, origin_key))
    with triggers.government_dlcs():
        predicate, unknown = triggers.compile_condition(entries)
    if predicate is None:
        report.exclude_row("origin-start", row_id, f"start script branch needs unknown trigger `{unknown}`")
    return predicate


def building_id(value: Any) -> str | None:
    raw = value if isinstance(value, str) else source.named(value).get("BUILDING") or source.named(value).get("building")
    return renames.generic(str(raw).removeprefix("building_")) if isinstance(raw, str) else None


def walk(context: dict[str, Any], entries: Any, when: list[dict[str, Any]], current: dict[str, int]) -> None:
    chain: list[dict[str, Any]] = []
    ops = context["ops"]
    for key, value in pairs_of(entries):
        predicate = triggers.conjunction(when)
        if key == "inline_script":
            call = inline.inline_call(value)
            if call is not None:
                walk(context, inline.expand(*call), when, current)
        elif key in ("if", "else_if", "else"):
            if key == "if":
                chain = []
            limit = source.named(value).get("limit", []) if key != "else" else []
            compiled = compiled_limit(limit, context["origin_key"], context["row_id"]) if key != "else" else TRUE
            if compiled is None:
                chain.append(TRUE)
                continue
            branch = when + [triggers.negation(prior) for prior in chain] + [compiled]
            chain.append(compiled)
            walk(context, value, branch, dict(current))
        elif key == "owner":
            walk(context, value, when, current)
        elif key == "while":
            count = source.scalar(source.named(value).get("count"))
            if isinstance(count, int):
                for _ in range(count):
                    walk(context, value, when, current)
        elif key in tables_economy.START_BUILDING_EFFECTS:
            building = building_id(value)
            if building is not None:
                ops.append(op("building", predicate, id=building, slot=tables_economy.START_BUILDING_EFFECTS[key], onlyIfAbsent=key == "add_building_if_not_present"))
        elif key in ("add_deposit", "set_deposit") and isinstance(value, str) and value.startswith("d_"):
            ops.append(op("deposit", predicate, id=renames.generic(value)))
        elif key == "add_variable":
            fields = source.named(value)
            district = DISTRICT_VARIABLES.get(fields.get("which"))
            source_district = DISTRICT_VARIABLES.get(fields.get("value"))
            if district is not None and source_district is not None and current[source_district]:
                amount = current[source_district]
                current[district] += amount
                ops.append(op("districts", predicate, district=district, delta=amount))
        elif key == "add_district_and_planet_size_if_needed_effect_amount":
            fields = source.named(value)
            district = {"district_mining": "mining", "district_farming": "farming", "district_generator": "generator"}.get(fields.get("district"))
            if district is not None:
                ops.append(op("districts", predicate, district=district, delta=int(source.scalar(fields.get("amount"), 1))))
        elif key in ("set_variable", "change_variable"):
            fields = source.named(value)
            district = DISTRICT_VARIABLES.get(fields.get("which"))
            amount = source.scalar(fields.get("value"))
            if district is not None and isinstance(amount, (int, float)):
                delta = amount - current[district] if key == "set_variable" else amount
                current[district] += delta
                if delta:
                    ops.append(op("districts", predicate, district=district, delta=int(delta)))
        elif key == "remove_district" and value == "district_city":
            ops.append(op("districts", predicate, district="city", delta=-1))
        elif key == "set_planet_size" and isinstance(source.scalar(value), (int, float)):
            ops.append(op("home-size", predicate, size=int(source.scalar(value))))
        elif key == "give_technology":
            tech = source.named(value).get("tech")
            if isinstance(tech, str):
                ops.append(op("tech", predicate, id=renames.generic(tech)))
        elif key == "add_modifier":
            fields = source.named(value)
            static = fields.get("modifier")
            if static in CAPITAL_MODIFIERS:
                ops.append(op("capital-modifier", predicate, id=CAPITAL_MODIFIERS[static], days=int(source.scalar(fields.get("days"), -1))))


def script_ops(origin_key: str, row_id: str) -> list[dict[str, Any]]:
    name = SCRIPT_NAMES.get(origin_key, origin_key)
    try:
        entries = inline.expand(f"game_start/{name}", {})
    except FileNotFoundError:
        return []
    context: dict[str, Any] = {"origin_key": origin_key, "row_id": row_id, "ops": []}
    walk(context, entries, [], dict(BASELINE_RURAL))
    return [entry for entry in context["ops"] if not triggers.is_const(entry["when"], False)]


def field_ops(fields: dict[str, Any]) -> list[dict[str, Any]]:
    ops: list[dict[str, Any]] = []
    starting = fields.get("starting_colony")
    if isinstance(starting, str) and renames.planet_class(starting):
        preference = fields.get("habitability_preference") == starting
        ops.append(op("home-class", **{"class": renames.planet_class(starting), "preference": preference}))
    for block, soft in (("traits", False), ("soft_traits", True)):
        for name, value in pairs_of(fields.get(block, [])):
            if name == "trait" and isinstance(value, str):
                ops.append(op("founder-trait", trait=renames.generic(value), soft=soft))
    for flag in fields.get("flags", []) if isinstance(fields.get("flags"), list) else []:
        if isinstance(flag, str) and flag not in IGNORED_FLAGS:
            ops.append(op("flag", id=renames.generic(flag)))
    initializers = [name for name in fields.get("initializers", []) if isinstance(name, str)] if isinstance(fields.get("initializers"), list) else []
    for name in initializers:
        if name in INITIALIZER_FILES:
            ops.append(op("home-template", template=template_id(name)))
    return ops


def template_id(initializer: str) -> str:
    return INITIALIZER_IDS[initializer]


CURATED: dict[str, list[dict[str, Any]]] = {
    "origin_default": [
        op("pops", delta=400),
        op("capital-modifier", {"op": "gestalt", "value": False}, id=CAPITAL_MODIFIERS["prosp_uni_mod"], days=7200),
        op("capital-modifier", {"op": "gestalt", "value": True}, id=CAPITAL_MODIFIERS["prosp_uni_mod_gestalt"], days=7200),
    ],
    "origin_mechanists": [op("secondary-species", archetype="robot", name="Servitors", pops=800, stratum="default", traits=[])],
    "origin_necrophage": [
        op("secondary-species", {"op": "or", "args": [{"op": "has-civic", "value": "fanatic-purifiers"}, {"op": "gestalt", "value": True}]}, archetype="same", name="Prepatent", pops=1200, stratum="residence", traits=[]),
        op("secondary-species", {"op": "not", "arg": {"op": "or", "args": [{"op": "has-civic", "value": "fanatic-purifiers"}, {"op": "gestalt", "value": True}]}}, archetype="same", name="Prepatent", pops=2400, stratum="residence", traits=[]),
    ],
    "origin_syncretic_evolution": [op("secondary-species", archetype="same", name="Syncretic Proles", pops=2400, stratum="slave", traits=["syncretic-proles"])],
    "origin_broken_shackles": [op("pops", delta=-4200)],
    "origin_payback": [op("pops", delta=-1000), op("devastation", amount=33)],  # common/inline_scripts/game_start/origin_payback.txt:69 add_planet_devastation = 33; concept_payback_debris_field_desc "Starting Devastation: 33%"
    "origin_fear_of_the_dark": [op("pops", delta=-800)],
    "origin_cosmic_dawn": [op("pops", delta=-2600), op("home-size", size=14)],
    "origin_synthetic_fertility": [op("pops", delta=900)],
    "origin_toxic_knights": [op("pops", delta=-1100)],
    "origin_shroud_forged": [op("stockpile", resource="consumer-goods", amount=200)],
    "origin_evolutionary_predators": [op("capital-modifier", id=CAPITAL_MODIFIERS["genetic_soup"], days=-1)],  # M36: bio.1000 puts genetic_soup on the capital (no days: permanent)
}


def static_rows() -> list[dict[str, Any]]:
    static = tables_worlds.static_modifiers()
    return [{"id": ours, "modifiers": modifiers.map_modifiers(static.get(key, []), "decisions", ours)} for key, ours in CAPITAL_MODIFIERS.items()]


def extract_decisions() -> dict[str, Any]:
    data = tables_sectors.extract_decisions()
    data["modifiers"] = data["modifiers"] + static_rows()
    return data


def names_unknown_class(sequence: Any) -> bool:
    return any(entry.get("kind") in ("planet", "moon") and (entry.get("class") is None or names_unknown_class(entry.get("satellites", []))) for entry in sequence)


def origin_templates() -> list[dict[str, Any]]:
    rows = []
    for initializer, stem in INITIALIZER_FILES.items():
        if initializer in tables_special.ORIGIN_STARTS:  # ORIGINS24
            continue
        path = f"common/solar_system_initializers/{stem}.txt"
        for key, block in source.parse(path):
            if key == initializer and isinstance(block, list):
                row = tables_galaxy.template_row(key, block, ORIGIN_TEMPLATE_GROUP)
                row["id"] = template_id(initializer)
                if names_unknown_class(row["sequence"]):
                    report.exclude_row("origin-start", row["id"], "home system template names a planet class this game has not (the origin keeps the engine's home shape)")
                    continue
                rows.append(tables_galaxy.renamed_template(row))
    return rows


def extract_system_templates() -> dict[str, Any]:
    data = tables_galaxy.extract_system_templates()
    data["templates"] = data["templates"] + origin_templates()
    return data


def origin_row(key: str, block: Any) -> dict[str, Any] | None:
    fields = source.named(block)
    if fields.get("is_origin") != "yes":
        return None
    row_id = renames.generic(key)
    condition = tables_government.gate(fields, "origins", row_id)
    if condition is None:
        return None
    if key in OUT_OF_SCOPE:
        report.exclude_row("origins", row_id, OUT_OF_SCOPE[key])
        return None
    mapped = modifiers.map_modifiers(fields.get("modifier", []), "origins", row_id)
    held = HOLD_BACK.get(key, set())
    ops = [entry for entry in field_ops(fields) + script_ops(key, row_id) + CURATED.get(key, []) if entry["kind"] not in held]
    return {
        "id": row_id,
        "possible": condition,
        "weight": weights.compile_weight(multiplied(fields.get("random_weight", "0")), "origins"),
        "maxOnce": fields.get("max_once_global") == "yes",
        "blocksMachine": fields.get("blocks_random_machine_empire_generation") == "yes",
        "modifiers": mapped,
        "start": ops,
    }


def actor_origin_row(key: str, block: Any) -> dict[str, Any]:
    row_id = renames.generic(key)
    return {
        "id": row_id,
        "possible": {"op": "const", "value": True},
        "weight": {"base": 0, "modifiers": []},
        "maxOnce": False,
        "blocksMachine": False,
        "modifiers": modifiers.map_modifiers(source.named(block).get("modifier", []), "origins", row_id),
        "start": [],
    }


def extract_origins() -> dict[str, Any]:
    rows = [row for key, block in source.parse(ORIGIN_FILE) if isinstance(block, list) and (row := origin_row(key, block))]
    rows += [actor_origin_row(key, block) for key, block in source.parse(ACTOR_ORIGIN_FILE) if key in ACTOR_ORIGINS]
    return {"origins": sorted(rows, key=lambda row: row["id"])}


def known(tables: dict[str, dict[str, Any]]) -> dict[str, set[str]]:
    return {
        "building": {row["id"] for row in tables["economy.json"]["buildings"]},
        "deposit": {row["id"] for row in tables["deposits.json"]["deposits"]},
        "trait": {row["id"] for row in tables["species-traits.json"]["traits"]},
        "tech": {row["id"] for row in tables["technology.json"]["techs"]},
        "template": {row["id"] for row in tables["system-templates.json"]["templates"] + tables["special-systems.json"]["templates"]},
        "modifier": {row["id"] for row in tables["decisions.json"]["modifiers"]},
        "ideal": {row["id"] for row in tables["planet-classes.json"]["classes"]},
    }


REFERENCES = {
    "building": ("id", "building"),
    "deposit": ("id", "deposit"),
    "founder-trait": ("trait", "trait"),
    "tech": ("id", "tech"),
    "home-template": ("template", "template"),
    "capital-modifier": ("id", "modifier"),
    "home-class": ("class", "ideal"),
}


def available(entry: dict[str, Any], sets: dict[str, set[str]]) -> bool:
    spec = REFERENCES.get(entry["kind"])
    if spec is None:
        return True
    field, table = spec
    return entry[field] in sets[table]


def mentioned(entry: dict[str, Any]) -> str:
    for field in ("id", "trait", "template", "class"):
        if field in entry:
            return f"{entry['kind']} {entry[field]}"
    return entry["kind"]


STARTED_BY_PARAGONS = {"legendary-leader"}  # M42b: src/model/starreach/paragons/starts fires paragon.5000 (events/origin_events_paragon.txt) at the empire start


def functional(row: dict[str, Any]) -> bool:
    return bool(row["modifiers"]) or any(entry["kind"] != "flag" and not entry.get("soft", False) for entry in row["start"])


def finalize(tables: dict[str, dict[str, Any]]) -> dict[str, Any]:
    sets = known(tables)
    rows = []
    for row in tables["origins.json"]["origins"]:
        kept = []
        for entry in row["start"]:
            if available(entry, sets):
                kept.append(entry)
            else:
                report.exclude_row("origin-start", row["id"], f"{mentioned(entry)} is not in its table")
        kept = [{**entry, "traits": [trait for trait in entry["traits"] if trait in sets["trait"]]} if entry["kind"] == "secondary-species" else entry for entry in kept]
        row = {**row, "start": kept}
        if not functional(row) and row["id"] not in STARTED_BY_PARAGONS:  # M42b
            report.exclude_row("origin-start", row["id"], "no applicable start op or modifier yet: AI weight set to 0 until its content exists")
            row["weight"] = {"base": 0, "modifiers": []}
        rows.append(row)
    return {"origins": rows}


def report_deferred() -> None:
    for key, pieces in sorted(DEFERRED.items()):
        for piece, milestone in pieces:
            report.exclude_row("origin-start-deferred", renames.generic(key), f"{piece} ({milestone})")
