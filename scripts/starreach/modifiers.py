from __future__ import annotations

import re
from typing import Any

import renames
import report
import source

JOB_BONUS_SUFFIX = "_jobs_bonus_workforce_mult"
JOB_RENAMES = {"foundry": "metallurgist", "influential": "influential"}
RESEARCH_AREAS = {"physicist": "physics", "engineer": "engineering", "biologist": "society"}
RESEARCH_CATEGORY_AREAS = {
    "computing": "physics", "field_manipulation": "physics", "particles": "physics",
    "biology": "society", "military_theory": "society", "new_worlds": "society", "statecraft": "society",
    "archaeostudies": "society", "psionics": "society", "industry": "engineering", "materials": "engineering", "propulsion": "engineering", "voidcraft": "engineering",
}  # common/technology/category/*.txt (13 categories)
CATEGORY_EFFECT_KEY = re.compile(r"^category_(?P<category>\w+)_(?P<kind>research_speed|draw_chance)_mult$")

SOCIETY_MODIFIERS = {
    "planet_pop_assembly_add": ("assembly-points", 1),
    "starbase_waystations_cost_mult": ("waystation-upgrade-cost", 1),
    "megastructures_grand_archive_cost_mult": ("megastructure-cost:grand-archive", 1),
    "pop_resettlement_cost_mult": ("resettlement-cost", 1),
    "country_starbase_influence_cost_mult": ("outpost-influence", 1),
    "country_starbase_influence_cost_distance_mult": ("outpost-distance", 1),
    "first_contact_speed_mult": ("first-contact-speed", 1),
    "country_resource_max_consumer_goods_add": ("stockpile-cap:consumer-goods", 1),
    "operations_cost_mult": ("operation-cost", 1),
    "election_term_variance_add": ("election-variance", 1),
    "election_term_years_mult": ("election-term", 1),
    "ship_repair_hull_mult": ("hull-repair", 1),
    "ship_repair_armor_mult": ("armor-repair", 1),
    "owned_ship_evasion_mult": ("ship-evasion-mult", 1),
    "owned_ship_accuracy_mult": ("ship-accuracy-mult", 1),
    "mining_district_housing_add": ("district-housing:mining", 1),
    "planet_non_artificial_max_districts_add": ("natural-district-cap", 1),
    "ship_colonizer_food_cost_add": ("colony-ship-food", 1),
    "ship_colonizer_alloys_cost_mult": ("colony-ship-alloys", 1),
    "ship_colonizer_cost_mult": ("ship-cost:colony", 1),  # earlyinc: governor traits (traits/00_governor_traits.txt:20, 630, 669) and static_modifiers/05_static_modifiers_utopia.txt:20
    "planet_districts_hab_cost_mult": ("habitat-district-cost", 1),
    "pop_slave_happiness": ("slave-happiness", 1),
    "influential_jobs_bonus_workforce_mult": ("influential-workforce", 1),
}

MODIFIER_MAP: dict[str, tuple[str, float]] = {
    "pop_cat_worker_bonus_workforce_mult": ("job-output:worker", 1),
    "worker_and_simple_drone_cat_bonus_workforce_mult": ("job-output:worker", 1),
    "planet_jobs_worker_produces_mult": ("job-output:worker", 1),
    "pop_cat_simple_drone_bonus_workforce_mult": ("job-output:worker", 1),  # M50: simple drones are the gestalt worker category
    "planet_maintenance_drones_trade_produces_add": ("job-output:maintenance-drone", 1),  # M50: base output is 1 trade (gestalt.json maintenance-drone), so +1 doubles it
    "pop_amenities_usage_no_happiness_mult": ("amenities-use", 1),  # M50: gestalt pops are all no-happiness pops
    "pop_cat_specialist_bonus_workforce_mult": ("job-output:specialist", 1),
    "specialist_and_complex_drone_cat_bonus_workforce_mult": ("job-output:specialist", 1),
    "planet_jobs_specialist_produces_mult": ("job-output:specialist", 1),
    "pop_bonus_workforce_mult": ("job-output:all", 1),
    "planet_jobs_produces_mult": ("job-output:all", 1),
    "trader_jobs_bonus_workforce_mult": ("job-output:trade", 1),
    "planet_jobs_trade_produces_mult": ("trade-output", 1),
    "planet_miners_minerals_produces_mult": ("job-output:miner", 1),
    "planet_technician_energy_produces_mult": ("job-output:technician", 1),
    "planet_artisans_produces_mult": ("job-output:artisan", 1),
    "planet_metallurgists_produces_mult": ("job-output:metallurgist", 1),
    "planet_farmers_food_produces_mult": ("job-output:farmer", 1),
    "logistic_growth_mult": ("pop-growth", 1),
    "bonus_pop_growth_mult": ("pop-growth", 1),
    "founder_species_growth_mult": ("founder-growth", 1),
    "nomadic_contract_value_mult": ("contract-value", 1),
    "pop_environment_tolerance": ("habitability", 1),
    "habitability_ceil_add": ("habitability-ceil", 1),  # M43: the clamp of the habitability of an existing colony (generation/habitability bounds)
    "habitability_floor_add": ("habitability-floor", 1),
    "pop_housing_usage_mult": ("housing-use", 1),
    "pop_category_rulers_consumer_goods_upkeep_add": ("pop-consumer-goods:ruler", 1),
    "pop_category_specialists_consumer_goods_upkeep_add": ("pop-consumer-goods:specialist", 1),
    "pop_category_workers_consumer_goods_upkeep_add": ("pop-consumer-goods:worker", 1),
    "pop_category_civilians_consumer_goods_upkeep_add": ("pop-consumer-goods:civilian", 1),
    "planet_pops_consumer_goods_upkeep_mult": ("consumer-goods-upkeep", 1),
    "planet_pops_enslaved_consumer_goods_upkeep_mult": ("consumer-goods-upkeep", 1),
    "species_empire_size_mult": ("empire-size", 1),
    "empire_size_pops_mult": ("empire-size:pops", 1),
    "leader_lifespan_add": ("leader-lifespan", 1),
    "species_leader_exp_gain": ("leader-xp", 1),
    "leaders_upkeep_mult": ("leader-upkeep", 1),
    "country_leader_pool_size": ("leader-pool", 1),
    "ruler_skill_add": ("ruler-level", 1),
    "country_scientist_cap_add": ("leader-cap:scientist", 1),
    "country_official_cap_add": ("leader-cap:official", 1),
    "country_commander_cap_add": ("leader-cap:commander", 1),
    "army_damage_mult": ("army-damage", 1),
    "army_collateral_damage_mult": ("army-collateral", 1),  # devastation
    "army_defense_damage_mult": ("army-damage:defense", 1),
    "army_health": ("army-health", 1),
    "armies_upkeep_mult": ("army-cost", 1),
    "planet_defense_armies_add": ("defense-armies", 1),
    "pop_cat_worker_happiness": ("happiness:worker", 1),
    # M20e: per-category happiness
    "pop_cat_ruler_happiness": ("happiness:ruler", 1),
    "pop_cat_specialist_happiness": ("happiness:specialist", 1),
    "pop_cat_civilian_happiness": ("happiness:civilian", 1),
    "pop_happiness": ("happiness", 1),
    "pop_purge_speed": ("purge-speed", 1),
    "pop_cat_ruler_political_power": ("political-power:ruler", 1),
    "pop_cat_specialist_political_power": ("political-power:specialist", 1),
    "pop_cat_worker_political_power": ("political-power:worker", 1),
    "pop_cat_civilian_political_power": ("political-power:civilian", 1),
    "pop_political_power": ("political-power", 1),
    "planet_stability_add": ("stability", 1),
    "planet_crime_add": ("crime", 1),
    "planet_crime_mult": ("crime-mult", 1),
    "planet_crime_no_happiness_add": ("deviancy", 1),
    "planet_crime_no_happiness_mult": ("deviancy-mult", 1),
    "job_criminal_add": ("job-slots:criminal", 1),
    "job_deviant_drone_add": ("job-slots:deviant-drone", 1),
    "job_corrupt_drone_add": ("job-slots:corrupt-drone", 1),
    "job_criminal_per_crime": ("job-per-crime:criminal", 1),
    "job_deviant_drone_per_crime": ("job-per-crime:deviant-drone", 1),
    "job_corrupt_drone_per_crime": ("job-per-crime:corrupt-drone", 1),
    "country_unity_produces_mult": ("unity-output", 1),
    "country_ethic_influence_produces_add": ("influence-income", 1),
    "ship_fire_rate_mult": ("ship-fire-rate", 1),
    "ship_speed_mult": ("ship-speed", 1),
    "ship_weapon_damage": ("weapon-damage", 1),
    "ship_armor_mult": ("ship-armor", 1),
    "ship_hull_mult": ("ship-hull", 1),
    "starbases_upkeep_mult": ("starbase-upkeep", 1),
    "num_tech_alternatives_add": ("tech-alternatives", 1),
    "all_technology_research_speed": ("research-speed:all", 1),
    "country_physics_tech_research_speed": ("research-speed:physics", 1),
    "country_society_tech_research_speed": ("research-speed:society", 1),
    "country_engineering_tech_research_speed": ("research-speed:engineering", 1),
    "planet_structures_cost_mult": ("building-cost", 1),
    "planet_buildings_cost_mult": ("building-cost", 1),
    "command_limit_add": ("command-limit", 1),
    "country_naval_cap_add": ("naval-cap", 1),
    "ship_shield_mult": ("ship-shield", 1),
    "weapon_type_kinetic_weapon_damage_mult": ("weapon-damage:kinetic", 1),
    "weapon_type_kinetic_weapon_fire_rate_mult": ("weapon-fire-rate:kinetic", 1),
    "weapon_type_energy_weapon_damage_mult": ("weapon-damage:energy", 1),
    "weapon_type_energy_weapon_fire_rate_mult": ("weapon-fire-rate:energy", 1),
    "weapon_type_explosive_weapon_damage_mult": ("weapon-damage:explosive", 1),
    "weapon_type_explosive_weapon_fire_rate_mult": ("weapon-fire-rate:explosive", 1),
    "weapon_type_strike_craft_weapon_damage_mult": ("weapon-damage:strike-craft", 1),
    "weapon_type_strike_craft_weapon_fire_rate_mult": ("weapon-fire-rate:strike-craft", 1),
    "station_researchers_produces_mult": ("station-output:research", 1),
    "station_gatherers_produces_mult": ("station-output:mining", 1),
    "shipclass_military_station_hull_mult": ("station-hull", 1),
    "shipclass_military_station_damage_mult": ("station-damage", 1),
    "shipsize_military_station_small_hull_mult": ("platform-hull", 1),
    "starbase_upgrade_cost_mult": ("starbase-upgrade-cost", 1),
    "starbase_upgrade_speed_mult": ("starbase-upgrade-speed", 1),
    "starbase_buildings_cost_mult": ("starbase-building-cost", 1),
    "starbase_modules_cost_mult": ("starbase-module-cost", 1),
    "army_attack_damage_mult": ("army-damage:attack", 1),
    "army_attack_morale_mult": ("army-morale-damage", 1),
    # M46d: the five boon keys of common/scripted_effects/shroud_shadows_scripted_effects.txt 766-825 (bestow_modifier_and_flag modifiers in 24_static_modifiers_shroud.txt)
    "ship_evasion_mult": ("ship-evasion-mult", 1),
    "army_morale": ("army-morale", 1),
    # M46f: Intensity Gain of psionic auras (shroud_l_english.yml:2474-2475), consumed by shroud/auras increase()
    "psionic_aura_intensity_add": ("aura-intensity-add", 1),
    "psionic_aura_intensity_mult": ("aura-intensity-mult", 1),
    "psionic_aura_hyperlane_range_add": ("aura-hyperlane-range", 1),  # script_values/07_script_values_shroud.txt:207
    # M46g: the distortion accord (static_modifiers/24_static_modifiers_shroud.txt:214) and the psionic jump drive (00_utilities_drives.txt:262), read by ftl range()
    "ship_ftl_jumpdrive_range_mult": ("jumpdrive-range", 1),
    "country_influence_produces_mult": ("influence-mult", 1),
    "ship_sensor_range_add": ("ship-sensor-range", 1),
    "ship_hyperlane_range_add": ("ship-hyperlane-range", 1),
    "ship_archaeological_site_excavation_speed_mult": ("excavation-speed", 1),
    "ship_archaeological_site_clues_add": ("excavation-skill", 1),
    "find_arc_site_on_survey_chance_mult": ("discovery-site-chance", 1),
    "science_ship_survey_speed": ("survey-speed", 1),
    # movement audit 2026-12-19
    "ship_windup_mult": ("ship-windup", 1),
    "ship_interstellar_speed_mult": ("ship-interstellar-speed", 1),
    "ship_science_speed_mult": ("ship-speed:science", 1),
    "ship_military_speed_mult": ("ship-speed:military", 1),
    "ship_anomaly_generation_chance_mult": ("anomaly-chance", 1),
    "ship_anomaly_research_speed_mult": ("anomaly-research-speed", 1),
    "terraform_speed_mult": ("terraform-speed", 1),
    "habitat_max_districts_add": ("habitat-district-cap", 1),
    "robotic_pop_bonus_workforce_mult": ("robot-output", 1),
    "cyborg_pop_bonus_workforce_mult": ("cyborg-output", 1),
    "shroud_delve_cooldown": ("shroud-delve-cooldown", 1),
    "council_agenda_progress_speed": ("agenda-progress", 1),
    "planet_building_build_speed_mult": ("building-speed", 1),
    "country_war_exhaustion_mult": ("war-exhaustion", 1),
    "envoys_add": ("envoys", 1),
    "diplo_weight_mult": ("diplomatic-weight", 1),
    # M38e situation_nomad_economy
    "diplo_weight_economy_mult": ("diplomatic-weight:economy", 1),
    "planet_jobs_upkeep_mult": ("job-upkeep:all", 1),
    "intel_encryption_add": ("intel-encryption", 1),
    "intel_decryption_add": ("intel-decryption", 1),
    "country_naval_cap_mult": ("naval-cap", 1),
    "country_starbase_capacity_add": ("starbase-capacity", 1),
    "planet_resettlement_unemployed_mult": ("migration", 1),
    "planet_resettlement_unemployed_destination_mult": ("migration-pull", 1),
    "planet_amenities_add": ("amenities-flat", 1),
    "planet_amenities_mult": ("amenities", 1),
    "planet_housing_add": ("housing", 1),
    "colony_start_urban_districts_add": ("colony-start-city-districts", 1),
    "pop_amenities_usage_mult": ("amenities-use", 1),
    "planet_pop_assembly_mult": ("assembly-speed", 1),
    "refugee_attraction": ("refugee-attraction", 1),
    "spy_network_daily_value_mult": ("spy-network-daily", 1),
    "country_edict_fund_add": ("edict-capacity", 1),
    "country_edict_fund_mult": ("edict-fund-mult", 1),  # M57
    "command_limit_mult": ("command-limit", 1),
    "country_civic_points_add": ("civic-points", 1),
    "country_government_civic_points_add": ("civic-points", 1),
    "starbase_shipyard_build_cost_mult": ("ship-cost", 1),
    "megastructure_limit_add": ("megastructure-limit", 1),
    "country_megastructure_build_cap_add": ("megastructure-limit", 1),
    "BIOLOGICAL_species_trait_points_add": ("trait-points", 1),
    "ROBOT_species_trait_points_add": ("trait-points:robot", 1),
    "MACHINE_species_trait_points_add": ("trait-points:machine", 1),
    "BIOLOGICAL_species_trait_picks_add": ("trait-picks", 1),
    "ROBOT_species_trait_picks_add": ("trait-picks:robot", 1),
    "MACHINE_species_trait_picks_add": ("trait-picks:machine", 1),
    "modify_species_cost_mult": ("modify-species-cost", 1),
    "planet_orbital_bombardment_damage": ("bombard-damage", 1),
    "planet_max_districts_mult": ("district-cap-mult", 1),
    "planet_max_districts_add": ("district-cap", 1),
    "district_generator_max_add": ("district-cap:generator", 1),
    "district_mining_max_add": ("district-cap:mining", 1),
    "district_farming_max_add": ("district-cap:farming", 1),
    "ascension_perks_add": ("ascension-slots", 1),
    "planetary_ascension_effect_mult": ("ascension-effect", 1),
    "planetary_ascension_cost_mult": ("ascension-cost", 1),
    "tradition_cost_mult": ("tradition-cost", 1),
    "faction_approval": ("faction-approval", 1),
    "pop_factions_produces_mult": ("faction-output", 1),
    "country_trade_fee": ("trade-fee", 1),
    # M20a civic, origin and species-trait coverage (DP61.1)
    "empire_size_colonies_mult": ("empire-size:colonies", 1),
    "empire_size_systems_mult": ("empire-size:systems", 1),
    "empire_size_districts_mult": ("empire-size:districts", 1),
    "tradition_cost_empire_size_mult": ("tradition-cost:empire-size", 1),
    "leader_lifespan_mult": ("leader-lifespan-mult", 1),
    "leader_trait_selection_options_add": ("leader-trait-options", 1),
    "leader_initial_skill": ("leader-initial-skill", 1),
    "commander_initial_skill": ("leader-initial-skill:commander", 1),
    "official_initial_skill": ("leader-initial-skill:official", 1),
    "leader_commanders_upkeep_mult": ("leader-upkeep:commander", 1),
    "ship_weapon_range_mult": ("weapon-range", 1),
    "ships_upkeep_mult": ("ship-upkeep", 1),
    "ships_alloys_upkeep_mult": ("ship-upkeep:alloys", 1),
    "starbase_shipyard_build_speed_mult": ("ship-build-speed", 1),
    "ship_base_speed_mult": ("ship-speed", 1),
    "ship_military_speed_mult": ("ship-speed", 1),
    "owned_ship_fire_rate_mult": ("ship-fire-rate", 1),
    "planet_clear_blocker_speed_mult": ("blocker-speed", 1),
    "envoy_improve_relations_mult": ("envoy-improve", 1),
    # M56 rivalries and border friction
    "max_rivalries": ("max-rivalries", 1),
    "country_border_friction_mult": ("border-friction", 1),
    "country_trust_cap_add": ("trust-cap", 1),
    "country_starbase_capacity_mult": ("starbase-capacity-mult", 1),
    "starbase_building_build_speed_mult": ("starbase-building-speed", 1),
    "starbase_module_build_speed_mult": ("starbase-module-speed", 1),
    "pop_amenities_usage_add": ("amenities-use", 1),
    "pop_government_ethic_attraction": ("government-ethic-attraction", 1),
    "pop_soldier_bonus_workforce_mult": ("job-output:soldier", 1),
    "planet_pops_robotics_upkeep_mult": ("robot-upkeep", 1),
    "edicts_cost_mult": ("edict-cost", 1),
    "edicts_upkeep_mult": ("edict-upkeep", 1),
    "councilor_skill_add": ("councilor-skill", 1),
    "councilor_ruler_dictatorial_exp_gain": ("ruler-xp", 1),
    "empire_size_penalty_mult": ("empire-size-penalty", 1),
    "ship_military_energy_upkeep_mult": ("ship-upkeep:energy", 1),
    "ship_military_alloys_cost_mult": ("ship-cost:military", 1),
    # M35 gravity snares and the vivarium (techs and the domestication tradition)
    "country_capture_chance_add": ("capture-chance", 1),
    "country_capture_amount_add": ("capture-amount", 1),
    "country_vivarium_max_capacity_mult": ("vivarium-capacity-mult", 1),
    # M39 Grand Archive: vivarium capacity, creature designer slots, specimen output
    "country_vivarium_max_capacity_add": ("vivarium-capacity-add", 1),
    # M39b voidworm plague approaches (situations/11_grand_archive_situations.txt) and the sabotage mitigation
    "damage_vs_country_type_voidworms_crisis_mult": ("damage-vs-voidworms", 1),
    "damage_vs_country_type_voidworms_mult": ("damage-vs-voidworms", 1),
    "voidworms_planet_orbital_bombardment_damage": ("voidworms-bombard-damage", 1),
    "country_consumer_goods_produces_mult": ("job-output:artisan", 1),
    "country_minerals_produces_mult": ("job-output:miner", 1),
    "country_alloys_produces_mult": ("job-output:metallurgist", 1),
    "mutation_slots_add": ("mutation-slots", 1),
    # M40b assimilation counter (scripted_effects/00_scripted_effects.txt:3948-3960)
    "auto_mod_monthly_add": ("auto-mod-monthly-add", 1),
    "auto_mod_monthly_mult": ("auto-mod-monthly-mult", 1),
    "specimens_produces_mult": ("specimens-mult", 1),
    "aesthetic_wonder_specimens_produces_mult": ("specimens-mult:aesthetic-wonder", 1),
    "historical_item_specimens_produces_mult": ("specimens-mult:historical-item", 1),
    "xeno_geology_specimens_produces_mult": ("specimens-mult:xeno-geology", 1),
    "country_exhibit_unlocking_cost_mult": ("exhibit-unlock-cost", 1),
    "country_specimen_selling_cost_mult": ("specimen-selling", 1),
    # M17 ship disengage and energy upkeep
    "ship_disengage_chance_mult": ("ship-disengage-chance", 1),
    "ship_disengage_opportunities_add": ("ship-disengage-opportunities", 1),
    "ship_disengage_chance_reduction": ("ship-disengage", -1),
    "ships_energy_upkeep_mult": ("ship-upkeep:energy", 1),
    "starbases_energy_upkeep_mult": ("starbase-upkeep", 1),
    # M32 titan aura fleet modifiers
    "ship_tracking_add": ("ship-tracking", 0.01),
    "ship_hull_regen_add_perc": ("ship-hull-regen", 1),
    "ship_armor_regen_add_perc": ("ship-armor-regen", 1),
    # M18 megastructures and terraforming
    "megastructure_build_speed_mult": ("megastructure-build-speed", 1),
    "megastructures_cost_mult": ("megastructure-cost", 1),
    "megastructures_unity_cost_mult": ("megastructure-cost:unity", 1),
    "megastructures_habitat_cost_mult": ("megastructure-cost:habitat", 1),
    "megastructures_gateways_cost_mult": ("megastructure-cost:gate", 1),
    "megastructures_upkeep_mult": ("megastructure-upkeep", 1),
    "megastructures_energy_upkeep_mult": ("megastructure-upkeep:energy", 1),
    "megastructures_hyper_relay_rare_crystals_upkeep_add": ("relay-upkeep:lattice-crystals", 1),
    "megastructures_hyper_relay_exotic_gases_upkeep_add": ("relay-upkeep:nebular-gas", 1),
    "megastructures_hyper_relay_volatile_motes_upkeep_add": ("relay-upkeep:volatile-particulates", 1),
    "arc_furnace_limit_add": ("arc-furnace-limit", 1),
    "dyson_swarm_limit_add": ("swarm-limit", 1),  # M47
    "deep_space_citadel_limit_add": ("citadel-limit", 1),  # M47
    "country_resource_max_energy_add": ("stockpile-cap:energy", 1),  # M47
    # M43c Hyperthermia crisis (menace_perks/00_menace_perks.txt:1530-1730, megastructure_overclock_types/01_overclock_types.txt:1-70)
    "conduit_spawnrate_add": ("conduit-spawnrate", 1),
    "conduit_spawnrate_switch": ("conduit-spawnrate-switch", 1),
    # M43g Hyperthermia crisis empire (menace_perks/00_menace_perks.txt:1631, :1694-1695; inline_scripts/jobs/academia_recruiter_naval_cap_add.txt)
    "ship_orbital_bombardment_mult": ("bombard-damage", 1),
    "job_researcher_naval_cap_add": ("job-naval-cap:researcher", 1),
    "job_metallurgist_naval_cap_add": ("job-naval-cap:metallurgist", 1),
    "ship_home_territory_fire_rate_mult": ("home-territory-fire-rate", 1),
    "terraforming_cost_mult": ("terraform-cost", 1),
    # M59 ascension perks and colony development (common/ascension_perks/00_ascension_perks.txt:835-2290; defines COLONY_MONTHLY_GROWTH)
    "planet_colony_development_speed_mult": ("colony-development-speed", 1),
    "megastructures_waystations_cost_mult": ("waystation-cost", 1),
    "megastructures_waystations_influence_cost_mult": ("waystation-influence-cost", 1),
    "starbase_stockpile_capacity_mult": ("waystation-stockpile-capacity", 1),
    "pop_citizen_happiness": ("citizen-happiness", 1),
    "country_claim_influence_cost_mult": ("claim-cost", 1),
    "starbase_outpost_cost_mult": ("outpost-cost", 1),
    "rare_tech_draw_chance_mult": ("rare-tech-draw-chance", 1),
    "pop_cat_ruler_bonus_workforce_mult": ("job-output:ruler", 1),
    "planet_artificial_max_districts_add": ("artificial-district-cap", 1),
    # M20d species traits
    "planet_pops_upkeep_mult": ("pop-upkeep", 1),
    # M21 starbase buildings, detection and cloaking
    "country_resource_max_add": ("stockpile-cap", 1),
    "external_leader_pool_add": ("external-leader-pool", 1),
    "ship_cloaking_detection_add": ("detection-strength", 1),
    "ship_cloaking_strength_add": ("cloaking-strength", 1),
    # M30 gestalt node leaders
    "country_base_influence_produces_add": ("influence-income", 1),
    "country_custodian_influence_produces_add": ("influence-income", 1),  # M51: gal_custodian (13_static_modifiers_nemesis.txt:357)
    "country_concessions_energy_produces_add": ("energy-income", 1),  # M51d: imp_concession_ports_N (13_static_modifiers_nemesis.txt:106)
    "country_civics_influence_produces_add": ("influence-income", 1),  # M51d: civic_galactic_sovereign (01_special_civics.txt:626)
    "councilor_exp_gain": ("councilor-xp", 1),
    "councilor_gestalt_growth_exp_gain": ("councilor-xp:gestalt-growth", 1),
    "councilor_gestalt_cognitive_exp_gain": ("councilor-xp:gestalt-cognitive", 1),
    "councilor_gestalt_regulatory_exp_gain": ("councilor-xp:gestalt-regulatory", 1),
    "councilor_gestalt_legion_exp_gain": ("councilor-xp:gestalt-legion", 1),
    "restored_node_bonus_skill": ("restored-node-skill", 1),
    # M49 leader traits
    "leader_skill_add": ("leader-skill-add", 1),
    "scientist_exp_gain": ("leader-xp:scientist", 1),
    "negative_traits_leader": ("leader-negative-traits", 1),
    "negative_traits_country": ("leader-negative-traits", 1),
    "negative_leader_traits_species": ("leader-negative-traits", 1),
    "leaders_cost_mult": ("leader-cost", 1),
    "armies_cost_mult": ("army-cost", 1),
    "intel_gain_speed": ("intel-gain-speed", 1),
    "diplo_weight_naval_mult": ("diplomatic-weight:fleet", 1),
    "diplo_weight_technology_mult": ("diplomatic-weight:technology", 1),
    "planet_researchers_produces_mult": ("job-output:researcher", 1),
    "planet_metallurgists_alloys_produces_mult": ("job-output:metallurgist", 1),
    "planet_artisans_consumer_goods_produces_mult": ("job-output:artisan", 1),
    "planet_miners_produces_mult": ("job-output:miner", 1),
    # M29b: museum and manager-award decisions (10_static_modifiers_ancient_relics.txt:93-102)
    "planet_bureaucrats_produces_mult": ("job-output:bureaucrat", 1),
    "planet_politicians_produces_mult": ("job-output:politician", 1),
    # M26 situations pack I: drone jobs ride the worker and specialist groups, country resource multipliers ride the matching job
    "planet_jobs_simple_drone_produces_mult": ("job-output:worker", 1),
    "planet_jobs_complex_drone_produces_mult": ("job-output:specialist", 1),
    "country_energy_produces_mult": ("job-output:technician", 1),
    "country_physics_research_produces_mult": ("job-output:researcher:physics", 1),
    "country_society_research_produces_mult": ("job-output:researcher:society", 1),
    "country_engineering_research_produces_mult": ("job-output:researcher:engineering", 1),
    # M31 branch offices: value, influence cost, empire size and holding crime multipliers, crime floor
    "branch_office_value_mult": ("branch-office-value", 1),
    "country_branch_office_influence_cost_mult": ("branch-office-cost", 1),
    "planet_branch_offices_cost_mult": ("branch-office-cost", 1),
    "empire_size_branch_office_mult": ("branch-office-empire-size", 1),
    "branch_office_holding_crime_mult": ("branch-office-holding-crime", 1),
    "planet_crime_floor_add": ("crime-floor", 1),
    "job_capital_trader_add": ("job-slots:capital-trader", 1),
    # M27 automation buildings: the drone variants repeat the plain job key, so they add nothing
    "job_technician_automated_workforce_mult": ("job-automation:technician", 1),
    "job_miner_automated_workforce_mult": ("job-automation:miner", 1),
    "job_farmer_automated_workforce_mult": ("job-automation:farmer", 1),
    "job_technician_drone_automated_workforce_mult": ("job-automation:technician", 0),
    "job_mining_drone_automated_workforce_mult": ("job-automation:miner", 0),
    "job_agri_drone_automated_workforce_mult": ("job-automation:farmer", 0),
}

RESOURCE_JOBS = {
    "food": "job-output:farmer",
    "minerals": "job-output:miner",
    "energy": "job-output:technician",
    "alloys": "job-output:metallurgist",
    "consumer_goods": "job-output:artisan",
    "physics_research": "job-output:researcher:physics",
    "society_research": "job-output:researcher:society",
    "engineering_research": "job-output:researcher:engineering",
    "trade": "trade-output",
    "unity": "unity-output",
}
NON_JOB_UPKEEP = {"pops", "automated_jobs", "organics", "robotics"}



SHIP_CLASSES = ("corvette", "frigate", "destroyer", "cruiser", "battleship", "titan")
SHIP_CLASS_KEY = re.compile(rf"^(?:shipsize_(?P<size>{'|'.join(SHIP_CLASSES)})_(?P<size_kind>hull|build_speed)_mult|ship_(?P<cost>{'|'.join(SHIP_CLASSES)})_cost_mult)$")


BIO_BUILD_SPEED_KEY = re.compile(r"^shipsize_(?P<family>mauler|weaver|harbinger|stinger)_stage_(?P<stage>[123])_build_speed_mult$")  # M35


EMBER_SIZE_KEY = re.compile(r"^shipsize_(?P<size>ember_cruiser|ember_battleship)_(?P<kind>speed_mult|weapon_damage)$")  # M43g menace_perks/00_menace_perks.txt:1664-1665, :1741-1742


def ship_class_key(stellaris_key: str) -> str | None:
    ember = EMBER_SIZE_KEY.match(stellaris_key)  # M43g
    if ember:
        return f"{'ship-speed' if ember.group('kind') == 'speed_mult' else 'ship-weapon-damage'}:{ember.group('size').replace('_', '-')}"
    bio = BIO_BUILD_SPEED_KEY.match(stellaris_key)  # M35
    if bio:
        return f"ship-build-speed:{bio.group('family')}-{bio.group('stage')}"
    match = SHIP_CLASS_KEY.match(stellaris_key)
    if not match:
        return None
    if match.group("cost"):
        return f"ship-cost:{match.group('cost')}"
    return f"ship-{match.group('size_kind').replace('_', '-')}:{match.group('size')}"


CLASS_DISTRICTS_KEY = re.compile(r"^(?P<class>pc_\w+?)_max_districts_add$")


def class_districts_key(stellaris_key: str) -> str | None:
    match = CLASS_DISTRICTS_KEY.match(stellaris_key)
    mapped = renames.planet_class(match.group("class")) if match else None
    return f"district-cap-class:{mapped}" if mapped else None


CLASS_HABITABILITY_KEY = re.compile(r"^(?P<class>pc_\w+)_habitability$")


def class_habitability_key(stellaris_key: str) -> str | None:
    match = CLASS_HABITABILITY_KEY.match(stellaris_key)
    mapped = renames.planet_class(match.group("class")) if match else None
    return f"habitability:{mapped}" if mapped else None


def category_effect_key(stellaris_key: str) -> str | None:  # M59 research policy options and the technology categories' draw chance
    match = CATEGORY_EFFECT_KEY.match(stellaris_key)
    if not match or match.group("category") not in RESEARCH_CATEGORY_AREAS:
        return None
    return f"{'research-category' if match.group('kind') == 'research_speed' else 'draw-chance'}:{match.group('category')}"


def job_output_key(stellaris_key: str) -> str | None:
    if not stellaris_key.endswith(JOB_BONUS_SUFFIX):
        return None
    job = stellaris_key[: -len(JOB_BONUS_SUFFIX)]
    if job in RESEARCH_AREAS:
        return f"job-output:researcher:{RESEARCH_AREAS[job]}"
    if job in ("influential", "crime_experiment_engineer", "livestock"):
        return None
    return f"job-output:{JOB_RENAMES.get(job, job)}"


PATRON_IDS = {"the_eater_of_worlds": "eater", "the_cradle_of_souls": "cradle", "the_instrument_of_desire": "instrument", "the_composer_of_strands": "composer"}  # M46


def attunement_key(stellaris_key: str) -> str | None:  # M46
    if stellaris_key.startswith("add_attunement_"):
        patron = PATRON_IDS.get(stellaris_key[len("add_attunement_"):])
        return f"attunement:{patron}" if patron else None
    if stellaris_key.endswith("_attunement_mult"):
        patron = PATRON_IDS.get(stellaris_key[: -len("_attunement_mult")])
        return f"attunement-mult:{patron}" if patron else None
    return None


def ethic_attraction_key(stellaris_key: str) -> str | None:
    if stellaris_key.startswith("pop_ethic_") and stellaris_key.endswith("_attraction_mult"):
        ours = renames.ethic_id("ethic_" + stellaris_key[len("pop_ethic_"): -len("_attraction_mult")])
        return f"ethic-attraction:{ours}" if ours else None
    return None


def resource_job_key(stellaris_key: str) -> str | None:
    match = re.fullmatch(r"planet_jobs_(\w+?)_produces_mult", stellaris_key)
    return RESOURCE_JOBS.get(match.group(1)) if match else None


def job_upkeep_key(stellaris_key: str) -> str | None:
    match = re.fullmatch(r"planet_(\w+?)s_upkeep_mult", stellaris_key)
    if not match or match.group(1) in NON_JOB_UPKEEP or "_" in match.group(1):
        return None
    return f"job-upkeep:{match.group(1)}"


JOB_BASES: dict[str, dict[str, Any]] = {}


def job_add_entry(stellaris_key: str) -> tuple[str, float] | None:
    if not stellaris_key.endswith("_produces_add"):
        return None
    import tables_buildings
    import tables_economy

    if not JOB_BASES:
        JOB_BASES.update(tables_economy.job_bases())
    return tables_buildings.job_output_modifier(stellaris_key, 1, JOB_BASES, tables_economy.JOB_NAMES)


LEADER_RESOURCE_KEY = re.compile(r"^leader_(?:commanders|officials|scientists)_(?P<resource>\w+?)_(?P<kind>upkeep|produces)_add$")


def leader_resource_entry(stellaris_key: str) -> tuple[str, float] | None:
    match = LEADER_RESOURCE_KEY.match(stellaris_key)
    resource = renames.resource(match.group("resource")) if match else None
    if resource is None:
        return None
    return f"leader-resource:{resource}", 1 if match.group("kind") == "upkeep" else -1


def lookup(stellaris_key: str) -> tuple[str, float] | None:
    if stellaris_key in MODIFIER_MAP:
        return MODIFIER_MAP[stellaris_key]
    added = job_add_entry(stellaris_key)
    if added is not None:
        return added
    leader_resource = leader_resource_entry(stellaris_key)
    if leader_resource is not None:
        return leader_resource
    dynamic = (
        job_output_key(stellaris_key)
        or ship_class_key(stellaris_key)
        or class_habitability_key(stellaris_key)
        or class_districts_key(stellaris_key)
        or resource_job_key(stellaris_key)
        or job_upkeep_key(stellaris_key)
        or ethic_attraction_key(stellaris_key)
        or attunement_key(stellaris_key)
        or category_effect_key(stellaris_key)
    )
    return (dynamic, 1) if dynamic else None


def is_noise(stellaris_key: str) -> bool:
    return stellaris_key.startswith(("custom_tooltip", "show_only_custom_tooltip", "description"))


def map_modifiers(block: Any, table: str, row: str, extra: dict[str, tuple[str, float]] | None = None) -> list[dict[str, Any]]:
    mapped: dict[str, float] = {}
    if table in {"authorities", "civics", "origins", "species-traits"}:
        extra = SOCIETY_MODIFIERS | (extra or {})
    for key, raw in source.pairs(block):
        if not isinstance(raw, str) or is_noise(key):
            continue
        entry = (extra or {}).get(key) or lookup(key)
        value = source.scalar(raw)
        if entry is None or not isinstance(value, (int, float)) or isinstance(value, bool):
            report.unmapped_modifier(table, row, key)
            continue
        ours, scale = entry
        mapped[ours] = round(mapped.get(ours, 0) + value * scale, 6)
    return [{"key": key, "value": value} for key, value in mapped.items()]
