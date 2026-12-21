from __future__ import annotations

from typing import Any

import renames
import source
import tables_ship_preferences

TABLE = "ships"
HULL_FILE = "common/ship_sizes/00_biogenesis.txt"
SECTION_FILES = (
    "common/section_templates/biogenesis_mauler.txt",
    "common/section_templates/biogenesis_weaver.txt",
    "common/section_templates/biogenesis_harbinger.txt",
    "common/section_templates/biogenesis_stinger.txt",
    "common/section_templates/bio_titan.txt",
)
BIO_HULLS = {
    "mauler-1": "mauler_stage_1", "mauler-2": "mauler_stage_2", "mauler-3": "mauler_stage_3",
    "weaver-1": "weaver_stage_1", "weaver-2": "weaver_stage_2", "weaver-3": "weaver_stage_3",
    "harbinger-1": "harbinger_stage_1", "harbinger-2": "harbinger_stage_2", "harbinger-3": "harbinger_stage_3",
    "stinger-1": "stinger_stage_1", "stinger-2": "stinger_stage_2", "stinger-3": "stinger_stage_3",
    "bio-titan": "bio_titan",
}
REACTOR_CLASS = {"mauler": "corvette", "weaver": "destroyer", "harbinger": "cruiser", "stinger": "battleship", "bio-titan": "titan"}
BIO_SLOTS = {
    "invisible_missile_turret": "launcher",
    "invisible_small_turret": "small",
    "invisible_medium_turret": "medium",
    "invisible_large_turret": "large",
    "invisible_point_defence_turret": "point-defense",
    "point_defence_turret": "point-defense",
    "invisible_extra_large_fixed": "extra-large",
    "invisible_titanic_fixed": "titanic",
    "large_strike_craft": "hangar",
    "large_turret": "large",
}
GROWTH_FAMILIES = (("mauler", "MAULER", (1, 2), ((1, 2), (2, 1))), ("weaver", "WEAVER", (1, 2), ((1, 2), (2, 1))),
                   ("harbinger", "HARBINGER", (1, 2), ((1, 2), (2, 1))), ("stinger", "STINGER", (1, 2), ((1, 2), (2, 1))))
# 00_biogenesis_special_utilities.txt: stage 1 hulls carry GROWTH_1 and GROWTH_2, stage 2 hulls only GROWTH_1
GROWTH_MANIFEST: list[tuple[str, str, str, int, str, str]] = [
    ("growth", "fixed", f"{family}-{stage}", tier, f"growth-{family}-{stage}-{tier}", f"{key}_STAGE_{stage}_GROWTH_{tier}")
    for family, key, _, stages in GROWTH_FAMILIES
    for stage, tiers in stages
    for tier in range(1, tiers + 1)
]

# Documented engine/file rules (everything else comes from the files):
# shipSetWeights: graphical_culture/00_graphical_culture.txt humanoid_01 (lines 6-52) and the other phenotype cultures set ship_selection_weight = 10 for the
#   empire's own culture; biogenesis_02 (line 1434, weight base 1 at 1447) and biogenesis_01 (line 1501, base 1) each have base 1, so a non-excluded empire
#   uses bio ships with probability (1 + 1) / (10 + 1 + 1) = 1/6; the `set = 0` modifier (lines 1448-1472 / 1515-1539) removes both for the listed civics and origins.
# bioHullStage: country_uses_bio_ships (scripted_triggers/07_scripted_triggers_ships.txt line 33) is `uses_ship_category = bio_ship`, i.e. the ship set.
SHIP_SET = {
    "phenotypeWeight": 10,
    "bioCultureWeight": 1,
    "bioCultures": 2,
}
EXCLUDED_CIVICS = (
    "civic_eager_explorers", "civic_hive_stargazers", "civic_machine_exploration_protocol", "civic_privatized_exploration", "civic_world_forgers",
    "civic_hive_world_forgers", "civic_machine_world_forgers", "civic_corporate_world_forgers",
)
EXCLUDED_ORIGINS = (
    "origin_starlit_citadel", "origin_fear_of_the_dark", "origin_lithoid", "origin_unplugged", "origin_red_giant", "origin_cosmic_dawn",
    "origin_default_nomads", "origin_sacred_path", "origin_heirs_of_the_khan", "origin_forever_cruise",
)


def family_of(hull: str) -> str:
    return "bio-titan" if hull == "bio-titan" else hull.rsplit("-", 1)[0]


def hull_rows() -> list[dict[str, Any]]:
    import tables_ships

    keys = tuple(BIO_HULLS.values())
    blocks = tables_ships.parsed_sizes(keys, HULL_FILE)
    ids = {key: hull for hull, key in BIO_HULLS.items()}
    rows = []
    for key in keys:
        hull = ids[key]
        fields = source.named(blocks[key])
        modifier = source.named(fields["modifier"])
        ship_modifier = source.named(fields.get("ship_modifier", []))
        upkeep = source.named(source.named(fields["resources"])["upkeep"])
        techs = tables_ships.prerequisite_techs(fields)
        if tables_ships.missing_techs(techs):
            raise SystemExit(f"{key} needs techs outside the tree: {tables_ships.missing_techs(techs)}")
        upgrade = fields.get("upgrades_to")
        rows.append({
            "id": hull,
            "hp": source.scalar(fields["max_hitpoints"]),
            "evasion": source.scalar(modifier["ship_evasion_add"]) / tables_ships.PERCENT,
            "speed": source.scalar(fields["max_speed"]),
            "navalSize": source.scalar(fields["size_multiplier"]) * (1 + source.scalar(ship_modifier.get("mod_ship_naval_cap_usage_mult"), 0)),
            "disengage": source.scalar(fields.get("combat_disengage_chance"), 0),
            "buildDays": source.scalar(fields["base_buildtime"]),
            "upkeepEnergy": 0,
            "upkeepAlloys": source.scalar(upkeep["alloys"]),
            "shipyardCapacity": source.scalar(modifier.get("starbase_shipyard_capacity_add"), 0),
            "cost": {},
            "prerequisites": [tables_ships.tech_id(tech) for tech in techs],
            "roles": tables_ships.hull_roles(hull, fields),
            "family": "bio",
            "reactorClass": REACTOR_CLASS[family_of(hull)],
            "upkeepFood": source.scalar(upkeep["food"]),
            "reactorMult": source.scalar(modifier.get("ship_reactor_power_mult"), 0),
            "growthRequired": source.scalar(fields.get("bioship_growth_progress_required"), 0),
            "grownInto": ids[upgrade] if upgrade else "",
            "upgradeAlloys": source.scalar(source.named(fields.get("min_upgrade_cost", [])).get("alloys"), 0),
            "aiFraction": tables_ship_preferences.fraction(fields),
            **tables_ships.OPEN_HULL_FIELDS,
        })
    return rows


def section_rows() -> list[dict[str, Any]]:
    import tables_ships

    ids = {key: hull for hull, key in BIO_HULLS.items()}
    rows = []
    for relative in SECTION_FILES:
        for _, block in source.parse(relative):
            fields = source.named(block) if isinstance(block, list) else {}
            hull = ids.get(fields.get("ship_size"))
            if hull is None:
                continue
            variant = hull if hull == "bio-titan" else fields["key"].split("_", 3)[3]
            row_id = f"{hull}-{fields['fits_on_slot']}" if hull == "bio-titan" else f"{hull}-{fields['fits_on_slot']}-{variant}"
            slots = [source.named(value)["template"] for key, value in block if key == "component_slot"]
            cost = tables_ships.cost_of(fields, row_id)
            if cost is None:
                raise SystemExit(f"{row_id} cost outside the kept resources")
            rows.append({
                "id": row_id,
                "hull": hull,
                "position": fields["fits_on_slot"],
                "weapons": [BIO_SLOTS[slot] for slot in slots],
                "utility": {size: source.scalar(fields.get(f"{size}_utility_slots"), 0) for size in ("small", "medium", "large", "aux")},
                "cost": cost,
                "prerequisites": [],
                "roles": tables_ships.role_tags(fields),
            })
    return rows


OFFSPRING_FILE = "common/ship_sizes/21_overlord.txt"  # M36 progenitor hive: every offspring hull (:5, :114, :187, :276, :465-:1747) carries the same size modifier block and doubles the upkeep (resources.upkeep mult = 2)
OFFSPRING_HULLS = {
    "corvette": "offspring_corvette", "destroyer": "offspring_destroyer", "cruiser": "offspring_cruiser", "battleship": "offspring_battleship",
    **{hull: f"offspring_{key}" for hull, key in BIO_HULLS.items() if hull != "bio-titan"},
}
REANIMATED_DESIGN = "NAME_Reanimated_Small_Space_Organism"  # common/global_ship_designs/reanimated_designs.txt:641 on ship size reanimated_space_amoeba (24_reanimated_leviathans.txt:230)


def offspring_rows() -> list[dict[str, Any]]:
    import tables_ships

    blocks = tables_ships.parsed_sizes(tuple(OFFSPRING_HULLS.values()), OFFSPRING_FILE)
    rows = []
    for hull, key in OFFSPRING_HULLS.items():
        fields = source.named(blocks[key])
        modifier = source.named(fields["modifier"])
        upkeep = source.named(source.named(fields["resources"])["upkeep"])
        rows.append({
            "hull": hull,
            "hullMult": source.scalar(modifier["ship_hull_mult"]),
            "armorMult": source.scalar(modifier["ship_armor_mult"]),
            "shieldMult": source.scalar(modifier["ship_shield_mult"]),
            "rangeMult": source.scalar(modifier["ship_weapon_range_mult"]),
            "upkeepMult": source.scalar(upkeep["mult"]),
        })
    return rows


def reanimated_rows() -> list[dict[str, Any]]:
    import tables_actors
    import tables_fauna

    design = tables_fauna.design_id(REANIMATED_DESIGN)
    row = tables_fauna.class_rows([design])[0]
    size = source.named(tables_actors.all_blocks(tables_actors.SHIP_SIZE_DIR)[tables_actors.design_ship_sizes()[design]])
    upkeep = source.named(source.named(size["resources"])["upkeep"])
    return [{**row, "upkeepFood": source.scalar(upkeep["food"])}]


MODULE_FILE = "common/starbase_modules/00_starbase_modules.txt"
GRAND_ARCHIVE_VARIABLES = "common/scripted_variables/07_scripted_variables_grand_archive.txt"
# Documented rules (not in the files as numbers):
# aiSnareIntervalDays: events/grand_archive_events.txt lines 57-62 set the country flag gravity_snare_is_in_cooldown_ai for 360 days after an AI snare,
#   and can_fleet_be_captured_by_snares / the AI trigger is_science_fleet_gravity_snare_on_cooldown (scripted_triggers) refuse a snare while it is up.
# tanksPerEmpire: deviation, the model's starbase AI does not build the vivarium_tank module (starbase_modules/00_starbase_modules.txt line 533), so every empire that
#   knows tech_gravity_wells counts one tank (country_vivarium_max_capacity_add 50, line 569).
# critterAgeMonths: CRITTER_MAX_AGE (defines line 1632) carries no unit; the model reads it as months so a captured critter outlives ~16 years.
# capturableCountries: scripted_triggers/00_scripted_triggers.txt line 3760 is_capturable_space_critter_country_type = tiyanki (3720), amoeba (3711), crystal (3727), voidworms and
#   cutholoids; the model's fauna countries are the tiyanki, amoeba and crystal ones including garrisons, plus the M39b voidworms and cutholoids (cloud and drone are not capturable).
CRITTER_DOCUMENTED = {"aiSnareIntervalDays": 360, "tanksPerEmpire": 1, "critterAgeMonths": 1, "capturableCountries": ["tiyanki", "tiyanki_garrison", "amoeba", "amoeba_borderless", "amoeba_garrison", "crystal", "voidworms", "cutholoids"]}  # M39b adds the Grand Archive critters
RARITIES = ("common", "rare", "epic", "exceptional")
TECHS = {"gravity": "gravity-wells", "cloning": "alien-cloning", "capacity": ["gravity-snare-capacity-1", "gravity-snare-capacity-2", "gravity-snare-capacity-3"]}


def tank_capacity() -> float:
    for key, block in source.parse(MODULE_FILE):
        if key == "vivarium_tank":
            return source.scalar(source.named(source.named(block)["country_modifier"])["country_vivarium_max_capacity_add"])
    raise SystemExit("vivarium_tank not found")


def extract_bioships() -> dict[str, Any]:
    import tables_bioparts

    return {
        **tables_bioparts.extract_parts(),  # M36
        "offspring": offspring_rows(),  # M36 events/game_start.txt:1526-1600
        "reanimated": reanimated_rows(),
        "constants": [{
            "alloyToFood": source.variable("alloy_to_food_cost_ratio"),
            "monthlyProgress": source.define("BIOSHIP_MONTHLY_PROGRESS"),
            "phenotypeWeight": SHIP_SET["phenotypeWeight"],
            "bioCultureWeight": SHIP_SET["bioCultureWeight"],
            "bioCultures": SHIP_SET["bioCultures"],
            "excludedCivics": [renames.generic(key) for key in EXCLUDED_CIVICS],
            "excludedOrigins": [renames.generic(key) for key in EXCLUDED_ORIGINS],
            "armorRegenThreshold": source.variable("bio_ship_armor_regen_threshold"),  # M36 02_scripted_variables_component_cost.txt:720
        }],
        "critters": [{
            "rarities": list(RARITIES),
            "rarityWeights": source.define("WILD_CRITTERS_RARITY_TABLE"),
            "containmentRarityWeights": source.define("CONTAINMENT_PROTOCOLS_WILD_CRITTERS_RARITY_TABLE"),
            "maxAge": source.define("CRITTER_MAX_AGE"),
            "maxCapacity": source.define("MAX_VIVARIUM_CAPACITY"),
            "captureDays": source.define("GRAVITY_SNARE_CAPTURE_TIME"),
            "capturedShips": source.define("GRAVITY_SNARE_CAPTURED_SHIPS_COUNT"),
            "chancePerScientistLevel": source.define("GRAVITY_SNARE_CAPTURE_CHANCE_PER_SCIENTIST_LEVEL"),
            "cooldownDays": source.variable("gravity_snare_cooldown_per_fleet_in_days"),
            "aiSnareIntervalDays": CRITTER_DOCUMENTED["aiSnareIntervalDays"],
            "tankCapacity": tank_capacity(),
            "tanksPerEmpire": CRITTER_DOCUMENTED["tanksPerEmpire"],
            "critterAgeMonths": CRITTER_DOCUMENTED["critterAgeMonths"],
            "capturableCountries": CRITTER_DOCUMENTED["capturableCountries"],
            "containmentFlag": "containment-protocols",
            "gravityTech": TECHS["gravity"],
            "cloningTech": TECHS["cloning"],
            "capacityTechs": TECHS["capacity"],
        }],
    }
