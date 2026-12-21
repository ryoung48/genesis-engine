# Starreach government and resource audit

Baseline is the local Stellaris 4.6.2 (9281) English installation. This comparison covers Starreach’s playable tables. It checks extracted numeric values, not full engine behavior.

## Checked data

- Compared all 17 ethics, 7 authorities and 200 civic records to their country or civic modifier blocks, including mapped civic conditions. The table below lists direct modifiers without a mapping. A missing mapping does not rule out a separate scripted implementation.
- Checked 14 stockpile limits, 11 market entries and 71 orbital production records. The Distant Stars Nanites deposit yields 3. The checks do not cover every event, job, upkeep path or market transaction.
- Government titles use the installed authority, ethic and civic conditions and weights in file order. Special AI governments, Wilderness, advanced authority swaps and the unplugged assimilator flag are outside this selection.

## Corrections

Starreach displays the English names for the 17 ethics, 7 authorities, 200 civics and 20 resources. Government selection evaluates 70 title rules. Internal identifiers still identify the same resources and government choices.

The simulation now scopes Xenophobe growth to the founding species and Materialist upkeep to robots, and applies Spiritualist edict discounts. Other changes cover ruler experience, councilor skill, Hive Mind empire size penalties and Corporate nomad contract rewards.

### Monthly assembly

The source inputs are in `common/defines/00_defines.txt`, `common/governments/authorities` and `common/pop_jobs`. A full job uses 100 workforce.

| Source | Monthly assembly before speed modifiers |
| --- | ---: |
| Base | 0 |
| Machine Intelligence per colony | +1 |
| Replicator per full job | +1 |
| Roboticist per full job | +2 |

The machine path adds the authority bonus once. Both paths stop when housing demand reaches 115% of capacity and exceeds capacity by at least 5. Neither stops for unemployment alone. Starreach applies the monthly amount directly and keeps fractions. The installed scripts give no 15× conversion. Engine rounding and assembly target selection have not been verified. Clone Vats add their scripted growth amount separately to organic growth.

## Remaining differences

The direct modifier comparison excludes scripted effects, conditional swaps, council positions and indirect unlocks. The 8 conditional ethic blocks are separate from direct modifiers. Xenophobe and Militarist discounts on starbase, arkship and claim influence costs and nomad debris bonuses are not applied by this model. Machine Intelligence already receives its +1 assembly point through the gestalt assembly calculation. Colony development speed has no distinct construction phase here. The simulation uses a simplified edict fund and council. Numeric agreement with the extractor cannot establish agreement on targets or stacking.

| Category | Name | Unmapped source key | Value |
| --- | --- | --- | ---: |
| Authorities | Machine Intelligence | `planet_colony_development_speed_mult` | 0.25 |
| Authorities | Machine Intelligence | `planet_pop_assembly_add` | 1 |
| Civics | Aristocratic Elite | `pop_cat_ruler_bonus_workforce_mult` | 0.1 |
| Civics | Ascensionists | `planetary_ascension_effect_mult` | 0.25 |
| Civics | Ascensionists | `planetary_ascension_cost_mult` | -0.1 |
| Civics | Beastmasters | `starbase_shipyard_artificial_build_cost_mult` | 2.0 |
| Civics | Beastmasters | `ship_military_artificial_upkeep_mult` | 2.0 |
| Civics | Beastmasters | `space_fauna_ship_cost_mult` | -0.15 |
| Civics | Beastmasters | `space_fauna_ship_upkeep_mult` | -0.10 |
| Civics | Byzantine Bureaucracy | `planet_bureaucrats_stability_produces_add` | 1 |
| Civics | Caravan Masters | `megastructures_waystations_cost_mult` | -0.2 |
| Civics | Caravan Masters | `starbase_waystations_cost_mult` | -0.2 |
| Civics | Dynamic Logistics | `megastructures_waystations_cost_mult` | -0.2 |
| Civics | Dynamic Logistics | `starbase_waystations_cost_mult` | -0.2 |
| Civics | Chosen | `psionic_aura_intensity_add` | 10 |
| Civics | Gigacorp | `planetary_ascension_effect_mult` | 0.25 |
| Civics | Gigacorp | `planetary_ascension_cost_mult` | -0.1 |
| Civics | Space Ranchers | `starbase_shipyard_artificial_build_cost_mult` | 2.0 |
| Civics | Space Ranchers | `ship_military_artificial_upkeep_mult` | 2.0 |
| Civics | Space Ranchers | `space_fauna_ship_cost_mult` | -0.15 |
| Civics | Space Ranchers | `space_fauna_ship_upkeep_mult` | -0.10 |
| Civics | Chosen Executives | `psionic_aura_intensity_add` | 10 |
| Civics | Antiquarian Expertise | `megastructures_grand_archive_cost_mult` | -0.25 |
| Civics | Biometallic Cartel | `planet_building_refund_mult` | 0.75 |
| Civics | Refurbishment Division | `planet_building_refund_mult` | 0.10 |
| Civics | Refurbishment Division | `megastructure_dismantle_refund_mult` | 0.10 |
| Civics | Corvée System | `pop_resettlement_cost_mult` | -0.1 |
| Civics | Eager Explorers | `category_voidcraft_draw_chance_mult` | 0.5 |
| Civics | Fanatic Purifiers | `planet_purge_jobs_unity_produces_add` | 1 |
| Civics | Feudal Society | `country_naval_capacity_contribution_from_subjects_mult` | 0.05 |
| Civics | Feudal Society | `divided_patrongage_max_subjects` | 1 |
| Civics | Feudal Society | `country_subject_acceptance_add` | 25 |
| Civics | Flight Schools | `weapon_type_strike_craft_speed_mult` | 0.1 |
| Civics | Franchising | `divided_patrongage_max_subjects` | 1 |
| Civics | Galactic Curators | `megastructures_grand_archive_cost_mult` | -0.25 |
| Civics | Galvanic Synthesis | `planet_building_refund_mult` | 0.75 |
| Civics | Elevational Contemplations | `planetary_ascension_effect_mult` | 0.25 |
| Civics | Elevational Contemplations | `planetary_ascension_cost_mult` | -0.1 |
| Civics | Wild Swarm | `starbase_shipyard_artificial_build_cost_mult` | 2.0 |
| Civics | Wild Swarm | `ship_military_artificial_upkeep_mult` | 2.0 |
| Civics | Wild Swarm | `space_fauna_ship_cost_mult` | -0.15 |
| Civics | Wild Swarm | `space_fauna_ship_upkeep_mult` | -0.10 |
| Civics | Bodysnatcher | `operation_smuggle_pops_difficulty_add` | -2 |
| Civics | Chosen Many | `psionic_aura_intensity_add` | 10 |
| Civics | Cordyceptic Drones | `attached_space_fauna_component_damage_mult` | 0.5 |
| Civics | Cordyceptic Drones | `attached_space_fauna_component_fire_rate_mult` | 0.5 |
| Civics | Cordyceptic Drones | `space_fauna_ship_damage_mult` | 0.1 |
| Civics | Devouring Swarm | `country_starbase_influence_cost_mult` | -0.5 |
| Civics | Devouring Swarm | `category_biology_research_speed_mult` | 0.20 |
| Civics | Devouring Swarm | `planet_purge_jobs_society_research_produces_add` | 1 |
| Civics | Familiar Face | `espionage_operation_difficulty_add` | -2 |
| Civics | Caretaker Network | `megastructures_grand_archive_cost_mult` | -0.25 |
| Civics | Galvanic Symbiosis | `planet_building_refund_mult` | 0.75 |
| Civics | Pyromanic Instinct | `category_materials_research_speed_mult` | 0.5 |
| Civics | Stargazers | `ship_sensor_range_add` | 1 |
| Civics | Stargazers | `ship_hyperlane_range_add` | 2 |
| Civics | Stargazers | `country_starbase_influence_cost_distance_mult` | -0.2 |
| Civics | Strength of Legions | `army_starting_experience_add` | 100 |
| Civics | Subsumed Will | `pop_resettlement_cost_mult` | -0.50 |
| Civics | Idealistic Foundation | `pop_citizen_happiness` | 0.10 |
| Civics | Indentured Assets | `pop_slave_bonus_workforce_mult` | 0.15 |
| Civics | Static Research Analysis | `councilor_research_exp_gain` | 0.10 |
| Civics | Inward Perfection | `pop_citizen_happiness` | 0.05 |
| Civics | Elevational Hypotheses | `planetary_ascension_effect_mult` | 0.25 |
| Civics | Elevational Hypotheses | `planetary_ascension_cost_mult` | -0.1 |
| Civics | Biodrones | `artificial_ship_naval_cap_usage_mult` | 2.0 |
| Civics | Biodrones | `space_fauna_ship_cost_mult` | -0.15 |
| Civics | Biodrones | `space_fauna_ship_upkeep_mult` | -0.10 |
| Civics | Apostle Network | `psionic_aura_intensity_add` | 10 |
| Civics | Exploration Protocols | `first_contact_speed_mult` | 0.2 |
| Civics | Exploration Protocols | `station_observers_unity_produces_add` | 3 |
| Civics | Caretaker Network | `megastructures_grand_archive_cost_mult` | -0.25 |
| Civics | Galvanic Retrofitting | `planet_building_refund_mult` | 0.75 |
| Civics | Maintenance Protocols | `planet_maintenance_drones_unity_produces_add` | 1 |
| Civics | Obsessional Directive | `pop_artisan_drone_bonus_workforce_mult` | 0.15 |
| Civics | Obsessional Directive | `country_resource_max_consumer_goods_add` | 15000 |
| Civics | Stalwart Network | `defensive_stations_tracking_add` | 10 |
| Civics | Stalwart Network | `ship_home_territory_fire_rate_mult` | 0.10 |
| Civics | Tactical Algorithms | `add_base_country_intel` | 20 |
| Civics | Determined Exterminator | `country_starbase_influence_cost_mult` | -0.3 |
| Civics | Media Conglomerate | `faction_demands_met_mult` | 0.25 |
| Civics | Media Conglomerate | `faction_demands_unmet_mult` | 0.50 |
| Civics | Nationalistic Zeal | `country_claim_influence_cost_mult` | -0.15 |
| Civics | Nationalistic Zeal | `diplo_weight_rivals_mult` | 0.05 |
| Civics | Parliamentary System | `faction_demands_unmet_mult` | 0.50 |
| Civics | Pompous Purists | `diplo_weight_opposing_mult` | 0.15 |
| Civics | Private Military Companies | `army_starting_experience_add` | 100 |
| Civics | Fire Cult | `low_habitability_bureaucrat_bonus_workforce_mult` | 0.25 |
| Civics | Scavengers | `planet_building_refund_mult` | 0.10 |
| Civics | Scavengers | `megastructure_dismantle_refund_mult` | 0.10 |
| Civics | Scorched World Heralds | `category_materials_research_speed_mult` | 0.5 |
| Civics | Secret Societies | `proxy_war_cost_mult` | -0.25 |
| Civics | Secret Societies | `operations_cost_mult` | -0.5 |
| Civics | Influential Cartel | `proxy_war_cost_mult` | -0.25 |
| Civics | Influential Cartel | `operations_cost_mult` | -0.5 |
| Civics | Shadow Council | `election_term_variance_add` | 5 |
| Civics | Shadow Council | `country_election_cost_mult` | -0.75 |
| Civics | Slaver Guilds | `pop_slave_bonus_workforce_mult` | 0.15 |
| Civics | Tankbound | `planet_automated_jobs_upkeep_mult` | -0.25 |
| Civics | Corporate Thinktank | `planet_automated_jobs_upkeep_mult` | -0.25 |
| Civics | Trading Posts | `starbase_buildings_trade_produces_add` | 2 |
| Civics | Experimental Sentencing | `crime_experiment_engineer_bonus_workforce_mult` | 0.1 |
| Civics | Judicial R&D | `crime_experiment_engineer_bonus_workforce_mult` | 0.1 |
| Civics | Corrective Consciousness | `crime_experiment_engineer_bonus_workforce_mult` | 0.1 |
| Civics | Worker Cooperative | `election_term_years_mult` | -0.50 |
