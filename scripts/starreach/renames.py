from __future__ import annotations

PLANET_CLASSES = {
    "pc_desert": "dune",
    "pc_arid": "scrub",
    "pc_savannah": "grassland",
    "pc_tropical": "jungle",
    "pc_continental": "temperate",
    "pc_ocean": "oceanic",
    "pc_tundra": "taiga",
    "pc_arctic": "glacial",
    "pc_alpine": "highland",
    "pc_volcanic": "volcanic",
    "pc_nuked": "tomb",
    "pc_gaia": "garden",
    "pc_hive": "hive",
    "pc_machine": "machine",
    "pc_city": "ecumenopolis",
    "pc_habitat": "habitat",
    "pc_ark": "ark",  # M37
    "pc_ringworld_habitable": "ring-segment",
    "pc_gas_giant": "gas-giant",
    "pc_molten": "molten",
    "pc_barren": "barren",
    "pc_barren_cold": "barren-cold",
    "pc_toxic": "toxic",
    "pc_frozen": "frozen",
    "pc_asteroid": "asteroid",
    "pc_ice_asteroid": "ice-asteroid",
    "pc_rare_crystal_asteroid": "crystal-asteroid",
    "pc_a_star": "star-a",
    "pc_b_star": "star-b",
    "pc_f_star": "star-f",
    "pc_g_star": "star-g",
    "pc_k_star": "star-k",
    "pc_m_star": "star-m",
    "pc_m_giant_star": "star-red-giant",
    "pc_t_star": "star-brown-dwarf",
    "pc_black_hole": "black-hole",
    "pc_neutron_star": "neutron-star",
    "pc_pulsar": "pulsar",
    # M24 special-system classes (none spawns at random: spawn_odds 0, placed by templates only)
    "pc_broken": "broken",
    "pc_shattered": "shattered",
    "pc_shattered_2": "shattered-2",
    "pc_machine_broken": "machine-broken",
    "pc_ai": "ai-world",
    "pc_relic": "relic",
    "pc_crystal_asteroid": "hive-asteroid",
    "pc_shrouded": "shrouded",
    "pc_ringworld_tech": "ring-tech",
    "pc_ringworld_tech_damaged": "ring-tech-damaged",
    "pc_ringworld_seam": "ring-seam",
    "pc_ringworld_seam_damaged": "ring-seam-damaged",
    "pc_shattered_ring_habitable": "ring-shattered-habitable",
    "pc_gray_goo": "gray-goo",  # M25
    "pc_shielded": "shielded",  # M32
    "pc_nanotech": "nanotech",  # M40
}

HABITABLE_CLASSES = [
    "pc_desert", "pc_arid", "pc_savannah",
    "pc_tropical", "pc_continental", "pc_ocean",
    "pc_tundra", "pc_arctic", "pc_alpine",
]

STAR_CLASSES = {
    "sc_a": "a",
    "sc_b": "b",
    "sc_f": "f",
    "sc_g": "g",
    "sc_k": "k",
    "sc_m": "m",
    "sc_m_giant": "red-giant",
    "sc_t": "brown-dwarf",
    "sc_black_hole": "black-hole",
    "sc_neutron_star": "neutron-star",
    "sc_pulsar": "pulsar",
    **{f"sc_binary_{n}": f"binary-{n}" for n in range(1, 11)},
    **{f"sc_trinary_{n}": f"trinary-{n}" for n in range(1, 5)},
    "sc_quaternary_1": "quaternary-1",  # M24 stewarts_resolve_system
}

STAR_RANDOMIZERS = {
    "rl_standard_stars": "standard",
    "rl_starting_stars": "starting",
    "rl_binary_stars": "binary",
    "rl_trinary_stars": "trinary",
    "rl_binary_starting_stars": "binary-starting",
    "rl_red_stars": "red",
    "rl_special_stars": "special",
    "rl_dwarf_stars": "dwarf",
    "rl_all_stars": "all",
}

RESOURCES = {
    "energy": "energy",
    "minerals": "minerals",
    "food": "food",
    "alloys": "alloys",
    "consumer_goods": "consumer-goods",
    "unity": "unity",
    "influence": "influence",
    "trade": "trade",
    "physics_research": "physics",
    "society_research": "society",
    "engineering_research": "engineering",
    "exotic_gases": "nebular-gas",
    "rare_crystals": "lattice-crystals",
    "volatile_motes": "volatile-particulates",
    "sr_zro": "void-ore",
    "zro": "void-ore",
    "sr_dark_matter": "dark-flux",
    "dark_matter": "dark-flux",
    "sr_living_metal": "living-metal",
    "living_metal": "living-metal",
    "sr_nanites": "nanites",
    "nanites": "nanites",
    "advanced_logic": "advanced-logic",  # M41
    "entropy_crystals": "entropy-crystals",  # M43c: strategic_resources/00_strategic_resources.txt:543
}

ASTEROID_BELTS = {
    "rocky_asteroid_belt": "rocky",
    "icy_asteroid_belt": "icy",
}

ETHICS = {
    "ethic_authoritarian": "order",
    "ethic_egalitarian": "equality",
    "ethic_xenophobe": "insular",
    "ethic_xenophile": "open",
    "ethic_militarist": "martial",
    "ethic_pacifist": "peaceful",
    "ethic_spiritualist": "devout",
    "ethic_materialist": "rational",
    "ethic_gestalt_consciousness": "collective",
}

ETHIC_AXES = {
    "auth": "power",
    "egal": "power",
    "xeno": "outlook",
    "xeno_phil": "outlook",
    "mil": "force",
    "pac": "force",
    "spirit": "belief",
    "mat": "belief",
    "gestalt": "gestalt",
}

AUTHORITIES = {
    "auth_democratic": "elected",
    "auth_oligarchic": "council",
    "auth_dictatorial": "autocrat",
    "auth_imperial": "dynastic",
    "auth_hive_mind": "hive",
    "auth_machine_intelligence": "machine-mind",
    "auth_corporate": "corporate",
}

ARCHETYPES = {
    "BIOLOGICAL": "biological",
    "LITHOID": "lithoid",
    "MACHINE": "machine",
    "ROBOT": "robot",
}

# M20d species portrait classes
SPECIES_CLASSES = {
    "HUM": "humanoid",
    "MAM": "mammalian",
    "REP": "reptilian",
    "AVI": "avian",
    "ART": "arthropoid",
    "MOL": "molluscoid",
    "FUN": "fungoid",
    "PLANT": "plantoid",
    "LITHOID": "lithoid",
    "NECROID": "necroid",
    "AQUATIC": "aquatic",
    "TOX": "toxoid",
    # BIOGENESIS_01 names a shipset. BioGenesis portraits use existing classes in common/portrait_sets.
    "INF": "infernal",
    "MACHINE": "machine",
    "ROBOT": "robot",
}

BLOCKERS = {
    "d_mountain_range": "ridge",
    "d_active_volcano": "fire-vent",
    "d_dangerous_wildlife_blocker": "predator-range",
    "d_dense_jungle": "thicket",
    "d_toxic_kelp": "toxic-bloom",
    "d_deep_sinkhole": "chasm",
    "d_quicksand_basin": "sink-sand",
    "d_noxious_swamp": "miasma-fen",
    "d_massive_glacier": "ice-sheet",
}

FEATURES = {
    "pm_hazardous_weather": "hazardous-weather",
    "pm_dangerous_wildlife": "dangerous-wildlife",
    "pm_weak_magnetic_field": "weak-magnetosphere",
    "pm_strong_magnetic_field": "strong-magnetosphere",
    "pm_abundant_geothermal_activity": "geothermal-abundance",
    "pm_unstable_tectonics": "unstable-tectonics",
    "pm_tidal_locked": "tidal-lock",
    "pm_chthonian_planet": "stripped-giant-core",
    "pm_asteroid_impacts": "impact-rain",
    "pm_extensive_moon_system": "many-moons",
    "pm_carbon_world": "carbon-world",
    "pm_wild_storms": "wild-storms",
    "pm_low_gravity": "low-gravity",
    "pm_high_gravity": "high-gravity",
    "pm_mineral_rich": "ore-rich",
    "pm_ultra_rich": "ore-ultra-rich",
    "pm_mineral_poor": "ore-poor",
    "pm_titanic_life": "titanic-life",
    "pm_asteroid_belt": "debris-belt",
    "pm_subterranean_wildlife": "deep-wildlife",
    "pm_natural_beauty": "natural-beauty",
    "pm_atmospheric_aphrodisiac": "euphoric-air",
    "pm_atmospheric_hallucinogen": "dreaming-air",
    "pm_lush": "lush",
    "pm_bleak": "bleak",
    "pm_rich_mircoflora": "rich-microflora",
    "pm_stratovents": "stratovents",
    "pm_hyper_ecosystem": "hyper-ecosystem",
    "pm_docile_fauna": "docile-fauna",
    "pm_obsidian_lakes": "obsidian-lakes",
    "pm_obsidian_lakes_volcanic": "obsidian-lakes-volcanic",
    "pm_volcanic_critters": "ember-critters",
    "pm_volcanic_mineral_rich": "volcanic-ore-rich",
    "pm_volcanic_ultra_rich": "volcanic-ore-ultra-rich",
    "pm_volcanic_mineral_poor": "volcanic-ore-poor",
    "pm_volcanic_subterranean": "volcanic-deep-wildlife",
    "pm_volcanic_asteroid_impacts": "volcanic-impact-rain",
    "pm_volcanic_asteroid_belt": "volcanic-debris-belt",
    "pm_volcanic_crystal_lake": "crystal-lake",
    "pm_volcanic_hollow_planet": "hollow-world",
    "pm_volcanic_lavafall": "lavafall",
    # M50: features no random roll gives (spawn_chance empty in 00_planet_modifiers.txt: anomaly, origin, megastructure, event or nomad ship)
    "pm_ancient_automation": "ancient-automation",
    "pm_ancient_factory": "ancient-factory",
    "pm_ancient_forgeworld": "ancient-forgeworld",
    "pm_ancient_weapon": "ancient-weapon",
    "pm_robot_workers": "robot-workers",
    "pm_payback_debris_field": "payback-debris-field",
    "pm_dyson_swarm_1": "dyson-swarm-1",
    "pm_dyson_swarm_2": "dyson-swarm-2",
    "pm_dyson_swarm_3": "dyson-swarm-3",
    "pm_arc_furnace_1": "arc-furnace-1",
    "pm_arc_furnace_2": "arc-furnace-2",
    "pm_arc_furnace_3": "arc-furnace-3",
    "pm_arc_furnace_4": "arc-furnace-4",
    "pm_obsessional_directive": "obsessional-directive",
    "pm_unplugged_battlefield": "unplugged-battlefield",
    "pm_geothermic_metallurgy": "geothermic-metallurgy",
    "pm_favorable_trine": "favorable-trine",
    "pm_radiant_luminary": "radiant-luminary",
    "pm_hypertransmissible_virus": "hypertransmissible-virus",
    "pm_hypertransmissible_virus_gestalt": "hypertransmissible-virus-gestalt",
    "pm_calamitous_quartile": "calamitous-quartile",
    "pm_waning_luminary": "waning-luminary",
    "pm_shroudfall": "shroudfall",
    "pm_shroud_portal": "shroud-portal",
    "pm_shroud_portal_gestalt": "shroud-portal-gestalt",
    "pm_mobile": "mobile",
    "pm_stationary": "stationary",
    "pm_harvested_resources_mining": "harvested-resources-mining",
    "pm_unaligned_shields": "unaligned-shields",
}

CANDIDATE_MODIFIERS = {  # M50: static_modifiers/00_static_modifiers.txt:995-1013, marker modifiers read by terraform links
    "terraforming_candidate": "terraforming-candidate",
    "frozen_terraforming_candidate": "frozen-terraforming-candidate",
    "toxic_terraforming_candidate": "toxic-terraforming-candidate",
}
FEATURES.update({f"pm_{key}": value for key, value in CANDIDATE_MODIFIERS.items()})

DISTRICT_TYPES = {
    "district_city": "city",
    "district_generator": "generator",
    "district_mining": "mining",
    "district_farming": "farming",
}

SET_DISTRICT_TYPES = {
    "district_geothermal": "generator",
    "district_melting": "mining",
}

KNOWN_DISTRICTS = set(DISTRICT_TYPES) | set(SET_DISTRICT_TYPES) | {"district_polytechnic"}

ARTIFICIAL_CLASSES = ("habitat", "ring-segment", "ark")  # M37

DESIGNATIONS = {
    "col_capital": "capital-world",
    "col_city": "urban-hub",
    "col_mining": "ore-world",
    "col_farming": "farm-world",
    "col_generator": "power-world",
    "col_hive": "nest-hub",
    "col_nexus": "node-hub",
    "col_industrial": "industry-world",
    "col_foundry": "smelter-world",
    "col_factory": "workshop-world",
    "col_bureau": "admin-seat",
    "col_bureau_spiritualist": "devotion-seat",
    "col_bureau_hive": "chorus-seat",
    "col_bureau_machine": "logic-seat",
    "col_trade_machine": "exchange-node",
    "col_research": "lab-world",
    "col_penal": "penal-world",
    "col_resort": "resort-world",
    "col_slave": "thrall-world",
    "col_capital_foundry": "capital-smelter",  # M50: the capital and special colony designations the AI could not reach
    "col_capital_factory": "capital-workshop",
    "col_capital_trade": "capital-exchange",
    "col_capital_extraction": "capital-quarry",
    "col_capital_hive": "capital-nest",
    "col_capital_machine": "capital-core",
    "col_fortress": "bastion-world",
    "col_pleasure": "pleasure-world",
    "col_trophy_machine": "sanctuary-world",
}

DECISIONS = {
    "decision_toxify_world": "toxify-world",  # M45
    "decision_arcology_project": "arcology-project",
    "decision_planet_luxuries_boost": "luxury-drive",
    "decision_discourage_growth": "slow-growth",
    "decision_end_discourage_growth": "end-slow-growth",
    "decision_launch_anticrime_campaign": "launch-anticrime-campaign",
    "decision_end_anticrime_campaign": "end-anticrime-campaign",
    "decision_penal_colony": "penal-colony",
    "decision_abolish_penal_colony": "abolish-penal-colony",
    "decision_slave_colony": "slave-colony",
    "decision_abolish_slave_colony": "abolish-slave-colony",
    "decision_resort_colony": "resort-colony",
    "decision_abolish_resort_colony": "abolish-resort-colony",
    "decision_tissue_growth_stimulants": "tissue-growth-stimulants",  # M29b: 05_ancient_relics_decisions.txt
    "decision_explosive_fungifoam_housing": "explosive-fungifoam-housing",
    "decision_museum_exhibits": "museum-exhibits",
    "decision_manager_awards": "manager-awards",
    "decision_sanctuary_exhibits": "sanctuary-exhibits",
    "decision_artifact_relays_hivemind": "artifact-relays-hivemind",
    "decision_artifact_relays_machine": "artifact-relays-machine",
    "decision_machine_oracle": "machine-oracle",
    "decision_yuht_cleanseplanet": "yuht-cleanse-planet",
    "decision_negotiate_with_crime_lords": "negotiate-with-crime-lords",  # M50
    "decision_end_crime_lord_deal": "end-crime-lord-deal",
    "decision_enact_population_control": "enact-population-control",
    "decision_end_population_control": "end-population-control",
    "decision_enact_population_control_gestalt": "enact-population-control-gestalt",
    "decision_end_population_control_gestalt": "end-population-control-gestalt",
}

DECISION_MODIFIERS = {
    "planet_luxuries_boost": "luxury-surge",
    "planet_growth_discouraged": "slowed-growth",
    "crime_lord_deal": "crime-lord-deal",  # M50
    "crime_lord_deal_broken": "crime-lord-deal-broken",
    "planet_population_control": "population-control",
    "planet_population_control_gestalt": "population-control-gestalt",
    "criminal_underworld": "criminal-underworld",
    "drone_deviancy": "drone-deviancy",
    "drone_corruption": "drone-corruption",
    "gang_wars": "gang-wars",
    "center_of_drug_trade": "drug-trade-center",
    "mob_rule": "mob-rule",
    "bribed_officials": "bribed-officials",
    "substance_abuse": "substance-abuse",
    "smuggler_activity": "smuggler-activity",
    "crime_wave": "crime-wave",
    "crime_boss_arrested": "crime-boss-arrested",
    "deviant_interference": "deviant-interference",
    "ringleader_killed": "ringleader-killed",
    "drone_signal_interference": "drone-signal-interference",
    "corrupt_network_terminated": "corrupt-network-terminated",
    "anticrime_campaign": "anticrime-campaign",
    "penal_colony": "penal-colony",
    "penal_colony_other_planets": "penal-colony-other-planets",
    "slave_colony": "slave-colony",
    "resort_colony": "resort-colony",
    "tissue_growth_stimulants": "tissue-growth-stimulants",  # M29b
    "explosive_fungifoam_housing": "explosive-fungifoam-housing",
    "planet_museum_exhibits": "museum-exhibits",
    "planet_manager_awards": "manager-awards",
    "planet_sanctuary_exhibits": "sanctuary-exhibits",
    "planet_artifact_relays_hivemind": "artifact-relays-hivemind",
    "planet_artifact_relays_machine": "artifact-relays-machine",
    "oracle_software_integration": "oracle-software-integration",
    "pm_yuht_cleansing": "yuht-cleansing",
}

DISTRICT_SETS = {
    "city_world": "ecumenopolis",
    "ring_world": "ring-segment",
    "habitat": "habitat",
    "nomad": "ark",  # M37 ark_city/generator/basic/military/forever_cruise districts map onto city, generator, farming and mining
    "machine_world": "machine-world",
    "volcanic_world": "volcanic-world",
    "hive_world": "hive-world",
    "cosmogenesis_world": "shaped-world",
}

ZONES = {"default", "urban", "trade", "fortress", "industrial", "foundry", "factory", "research-unity", "research", "research-physics", "research-society", "research-engineering", "unity", "minerals", "energy", "food"}

SPECIES_CLIMATES = {"dry": "dry", "wet": "wet", "cold": "cold"}

PREFIXES = (
    "trait_", "civic_", "origin_", "tech_", "d_", "pm_", "auth_", "ethic_", "pc_",
    "sc_", "building_", "district_", "zone_", "tradition_", "tr_", "ap_", "edict_", "leader_trait_",
)


def generic(key: str) -> str:
    for prefix in PREFIXES:
        if key.startswith(prefix):
            key = key[len(prefix):]
            break
    return key.replace("_", "-")


def resolution_id(key: str) -> str:
    return generic(key.removeprefix("resolution_"))


def ethic_id(key: str) -> str | None:
    if key in ETHICS:
        return ETHICS[key]
    if key.startswith("ethic_fanatic_"):
        base = ETHICS.get("ethic_" + key[len("ethic_fanatic_"):])
        return f"fanatic-{base}" if base else None
    return None


def planet_class(key: str) -> str | None:
    return PLANET_CLASSES.get(key)


def resource(key: str) -> str | None:
    return RESOURCES.get(key)
