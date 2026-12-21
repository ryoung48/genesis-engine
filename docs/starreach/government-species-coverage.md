# Starreach government and species coverage

## Implementation update

Starreach now imports all 46 government modifiers in the original easy list, both Decadent slave happiness penalties and all ten previously excluded traits listed there. The generated catalog now contains 159 species traits, 211 civics, seven authorities and 49 origins. The unsupported government tooltip data still contains 103 entries across 66 options, including conditional entries. The inventory below preserves the original audit for comparison.

The empire panel shows a free climate preference with base habitability by world. The species tooltip shows the base monthly cost per 100 pops, before living standards and other modifiers. It uses the same upkeep data as the economy.

Implementation boundaries

- The source values come from the installed Stellaris definitions. Starreach uses one growth channel for both Lithoid growth penalties and applies the common −25% once.
- Shadow Council supplies five years of term variation. Starreach draws a uniform whole-year offset from −5 through +5. The game files establish the range parameter, not the probability distribution.
- Paid resettlement is a simulation command. Automatic migration remains free. Outpost orders can target surveyed systems beyond the border, while AI expansion still selects neighboring systems.
- Influential workforce applies to modeled ruler, entertainer, maintenance, culture worker and bio-trophy roles. Unmodeled jobs and special event conditions remain outside this pass.

## Original audit

Compared the installed Stellaris files under `common/ethics`, `common/governments/authorities` and `common/governments/civics` with the Starreach tables. English labels come from local game localization. IDs disambiguate variants. The count includes NPC, legacy and special definitions. A missing catalog entry does not necessarily represent a playable choice.

The 276 imported government options omit 146 direct numeric entries across 84 options. Another 129 definitions have no catalog row. This checks data import, including civic swaps. It does not verify every event, decision, scripted effect or runtime interaction.

| Category | Imported | Missing | Options missing effects | Unmapped effects |
|---|---:|---:|---:|---:|
| Ethics | 17 | 8 | 0 | 0 |
| Authorities | 7 | 1 | 1 | 2 |
| Civics | 203 | 89 | 70 | 110 |
| Origins | 49 | 31 | 13 | 34 |

## Effort guide

[Easy fixes](#easy-fixes) · [Hard fixes](#hard-fixes) · [Missing government definitions](#missing-government-definitions)

These are engineering estimates for implementing gameplay, including tests. The installed files establish what is missing. They do not specify development effort. The estimates assume the current Starreach systems and DLC selection.

| Work item | Easy | Hard |
|---|---:|---:|
| Ethic definitions | 0 | 8 |
| Authority definitions | 0 | 1 |
| Civic definitions | 0 | 89 |
| Origin definitions | 0 | 31 |
| Authority modifiers | 2 | 0 |
| Civic modifiers | 26 | 84 |
| Origin modifiers | 18 | 16 |
| Static species trait modifiers | 2 | 29 |
| Traits with skipped conditional blocks | 0 | 28 |
| Excluded trait definitions | 10 | 137 |

The rows count different units. A single definition can have several missing effects. NPC, legacy and event rows should be reviewed for relevance before scheduling work.

## Easy fixes

Completed. The following rows record the original gaps and source values.

### Government modifiers

These base entries affect research speed or draw weights, a price, a capacity, a timer, a ship statistic or a population calculation. Each row retains its raw Stellaris value. A multiplier of +0.1 means +10%. A dash indicates the base definition.

| Category | Name | Starreach ID | Source modifier | Value | Variant |
|---|---|---|---|---:|---|
| Authority | Machine Intelligence | `machine-mind` | `planet_colony_development_speed_mult` | +0.25 | — |
| Authority | Machine Intelligence | `machine-mind` | `planet_pop_assembly_add` | +1 | — |
| Civic | Caravan Masters | `caravan-masters` | `megastructures_waystations_cost_mult` | -0.2 | — |
| Civic | Caravan Masters | `caravan-masters` | `starbase_waystations_cost_mult` | -0.2 | — |
| Civic | Dynamic Logistics | `caravan-masters-corporate` | `megastructures_waystations_cost_mult` | -0.2 | — |
| Civic | Dynamic Logistics | `caravan-masters-corporate` | `starbase_waystations_cost_mult` | -0.2 | — |
| Civic | Antiquarian Expertise | `corporate-galactic-curators` | `megastructures_grand_archive_cost_mult` | -0.25 | — |
| Civic | Corvée System | `corvee-system` | `pop_resettlement_cost_mult` | -0.1 | — |
| Civic | Eager Explorers | `eager-explorers` | `category_voidcraft_draw_chance_mult` | +0.5 | — |
| Civic | Galactic Curators | `galactic-curators` | `megastructures_grand_archive_cost_mult` | -0.25 | — |
| Civic | Devouring Swarm | `hive-devouring-swarm` | `country_starbase_influence_cost_mult` | -0.5 | — |
| Civic | Devouring Swarm | `hive-devouring-swarm` | `category_biology_research_speed_mult` | +0.2 | — |
| Civic | Caretaker Network | `hive-galactic-curators` | `megastructures_grand_archive_cost_mult` | -0.25 | — |
| Civic | Pyromanic Instinct | `hive-scorched-earth` | `category_materials_research_speed_mult` | +0.5 | — |
| Civic | Stargazers | `hive-stargazers` | `country_starbase_influence_cost_distance_mult` | -0.2 | — |
| Civic | Subsumed Will | `hive-subsumed-will` | `pop_resettlement_cost_mult` | -0.5 | — |
| Civic | Idealistic Foundation | `idealistic-foundation` | `pop_citizen_happiness` | +0.1 | — |
| Civic | Inward Perfection | `inwards-perfection` | `pop_citizen_happiness` | +0.05 | — |
| Civic | Exploration Protocols | `machine-exploration-protocol` | `first_contact_speed_mult` | +0.2 | — |
| Civic | Caretaker Network | `machine-galactic-curators` | `megastructures_grand_archive_cost_mult` | -0.25 | — |
| Civic | Obsessional Directive | `machine-obsessional-directive` | `country_resource_max_consumer_goods_add` | +15000 | — |
| Civic | Determined Exterminator | `machine-terminator` | `country_starbase_influence_cost_mult` | -0.3 | — |
| Civic | Nationalistic Zeal | `nationalistic-zeal` | `country_claim_influence_cost_mult` | -0.15 | — |
| Civic | Scorched World Heralds | `scorched-earth` | `category_materials_research_speed_mult` | +0.5 | — |
| Civic | Secret Societies | `secret-societies` | `operations_cost_mult` | -0.5 | — |
| Civic | Influential Cartel | `secret-societies-corporate` | `operations_cost_mult` | -0.5 | — |
| Civic | Shadow Council | `shadow-council` | `election_term_variance_add` | +5 | — |
| Civic | Worker Cooperative | `worker-coop` | `election_term_years_mult` | -0.5 | — |
| Origin | Broken Shackles | `broken-shackles` | `first_contact_speed_mult` | +0.2 | — |
| Origin | Voidfarers | `default-nomads` | `category_voidcraft_draw_chance_mult` | +0.2 | — |
| Origin | Voidfarers | `default-nomads` | `category_voidcraft_research_speed_mult` | +0.2 | — |
| Origin | Voidfarers | `default-nomads` | `ship_repair_hull_mult` | +0.5 | — |
| Origin | Voidfarers | `default-nomads` | `ship_repair_armor_mult` | +0.5 | — |
| Origin | Progenitor Hive | `progenitor-hive` | `owned_ship_evasion_mult` | -0.5 | — |
| Origin | Progenitor Hive | `progenitor-hive` | `owned_ship_accuracy_mult` | -0.5 | — |
| Origin | Slingshot to the Stars | `star-slingshot` | `country_starbase_influence_cost_distance_mult` | -0.75 | — |
| Origin | Slingshot to the Stars | `star-slingshot` | `starbase_outpost_cost_mult` | -0.15 | — |
| Origin | Subterranean | `subterranean` | `mining_district_housing_add` | +200 | — |
| Origin | Subterranean | `subterranean` | `planet_non_artificial_max_districts_add` | +2 | — |
| Origin | Subterranean Machines | `subterranean-machines` | `mining_district_housing_add` | +200 | — |
| Origin | Subterranean Machines | `subterranean-machines` | `planet_non_artificial_max_districts_add` | +2 | — |
| Origin | Synthetic Fertility | `synthetic-fertility` | `category_computing_research_speed_mult` | +0.15 | — |
| Origin | Tree of Life | `tree-of-life` | `ship_colonizer_food_cost_add` | +500 | — |
| Origin | Tree of Life | `tree-of-life` | `ship_colonizer_alloys_cost_mult` | -0.5 | — |
| Origin | Void Dwellers | `void-dwellers` | `planet_districts_hab_cost_mult` | -0.25 | — |
| Origin | Voidforged | `void-machines` | `planet_districts_hab_cost_mult` | -0.25 | — |

### Imported trait effects

These penalties now apply to enslaved groups. The separate worker penalty remains in place.

| Name | Trait ID | Implemented static effects | Conditional blocks skipped |
|---|---|---|---|
| Decadent | `decadent` | `pop_slave_happiness` -0.1 | — |
| Decadent | `robot-decadent` | `pop_slave_happiness` -0.1 | — |

### Newly imported traits

These traits now affect influential jobs, manual resettlement costs or monthly strategic resource production per 100 pops.

| Trait ID | Former exclusion |
|---|---|
| `charismatic` | no mapped modifier |
| `cyborg-stainless-steel-smile` | no mapped modifier |
| `lithoid-gaseous-byproducts` | no mapped modifier |
| `lithoid-scintillating` | no mapped modifier |
| `lithoid-volatile-excretions` | no mapped modifier |
| `nomadic` | no mapped modifier |
| `repugnant` | no mapped modifier |
| `robot-emotion-emulators` | no mapped modifier |
| `robot-uncanny` | no mapped modifier |
| `sedentary` | no mapped modifier |

## Hard fixes

These need a conditional rule, additional state, a new gameplay interaction or a content dependency. Entries with uncertain scope are placed here conservatively.

### Government modifiers

Swaps require checking which version applies before combining effects. Other cases include target-specific combat, subject agreements, jobs, DLC systems and interactions between them. Values use the same units as the easy list.

| Category | Name | Starreach ID | Source modifier | Value | Variant |
|---|---|---|---|---:|---|
| Civic | Aristocratic Elite | `aristocratic-elite` | `pop_cat_ruler_bonus_workforce_mult` | +0.1 | — |
| Civic | Barbaric Despoilers | `barbaric-despoilers` | `country_enclave_capacity_add` | +1 | Overlord |
| Civic | Beacon of Liberty | `beacon-of-liberty` | `operation_smuggle_pops_difficulty_add` | -1 | Biogenesis |
| Civic | Beastmasters | `beastmasters` | `starbase_shipyard_artificial_build_cost_mult` | +2 | — |
| Civic | Beastmasters | `beastmasters` | `ship_military_artificial_upkeep_mult` | +2 | — |
| Civic | Beastmasters | `beastmasters` | `space_fauna_ship_cost_mult` | -0.15 | — |
| Civic | Beastmasters | `beastmasters` | `space_fauna_ship_upkeep_mult` | -0.1 | — |
| Civic | Byzantine Bureaucracy | `byzantine-bureaucracy` | `planet_bureaucrats_stability_produces_add` | +1 | — |
| Civic | Space Ranchers | `corporate-beastmasters` | `starbase_shipyard_artificial_build_cost_mult` | +2 | — |
| Civic | Space Ranchers | `corporate-beastmasters` | `ship_military_artificial_upkeep_mult` | +2 | — |
| Civic | Space Ranchers | `corporate-beastmasters` | `space_fauna_ship_cost_mult` | -0.15 | — |
| Civic | Space Ranchers | `corporate-beastmasters` | `space_fauna_ship_upkeep_mult` | -0.1 | — |
| Civic | Biometallic Cartel | `corporate-galvanic-symbiosis` | `planet_building_refund_mult` | +0.75 | — |
| Civic | Refurbishment Division | `corporate-scavengers` | `planet_building_refund_mult` | +0.1 | — |
| Civic | Refurbishment Division | `corporate-scavengers` | `megastructure_dismantle_refund_mult` | +0.1 | — |
| Civic | Letters of Marque | `crusader-spirit-corporate` | `country_enclave_capacity_add` | +1 | Overlord |
| Civic | Oppressive Autocracy | `dystopian-society` | `civic_dystopian_society_ideological_reach` | +15 | Force Of Will |
| Civic | Eager Explorers | `eager-explorers` | `country_astral_rift_speed_mult` | +0.05 | Astral Planes |
| Civic | Fanatic Purifiers | `fanatic-purifiers` | `planet_purge_jobs_unity_produces_add` | +1 | — |
| Civic | Feudal Society | `feudal-realm` | `country_naval_capacity_contribution_from_subjects_mult` | +0.05 | — |
| Civic | Feudal Society | `feudal-realm` | `divided_patrongage_max_subjects` | +1 | — |
| Civic | Feudal Society | `feudal-realm` | `country_subject_acceptance_add` | +25 | — |
| Civic | Flight Schools | `flight-schools` | `weapon_type_strike_craft_speed_mult` | +0.1 | — |
| Civic | Franchising | `franchising` | `divided_patrongage_max_subjects` | +1 | — |
| Civic | Franchising | `franchising` | `subject_holding_owner_max_buildings_add` | +1 | Overlord |
| Civic | Franchising | `franchising` | `specialist_subject_conversion_time_mult` | -0.33 | Overlord |
| Civic | Galvanic Synthesis | `galvanic-symbiosis` | `planet_building_refund_mult` | +0.75 | — |
| Civic | Wild Swarm | `hive-beastmasters` | `starbase_shipyard_artificial_build_cost_mult` | +2 | — |
| Civic | Wild Swarm | `hive-beastmasters` | `ship_military_artificial_upkeep_mult` | +2 | — |
| Civic | Wild Swarm | `hive-beastmasters` | `space_fauna_ship_cost_mult` | -0.15 | — |
| Civic | Wild Swarm | `hive-beastmasters` | `space_fauna_ship_upkeep_mult` | -0.1 | — |
| Civic | Bodysnatcher | `hive-bodysnatcher` | `operation_smuggle_pops_difficulty_add` | -2 | — |
| Civic | Cordyceptic Drones | `hive-cordyceptic-drones` | `attached_space_fauna_component_damage_mult` | +0.5 | — |
| Civic | Cordyceptic Drones | `hive-cordyceptic-drones` | `attached_space_fauna_component_fire_rate_mult` | +0.5 | — |
| Civic | Cordyceptic Drones | `hive-cordyceptic-drones` | `space_fauna_ship_damage_mult` | +0.1 | — |
| Civic | Devouring Swarm | `hive-devouring-swarm` | `planet_purge_jobs_society_research_produces_add` | +1 | — |
| Civic | Familiar Face | `hive-familiar-face` | `espionage_operation_difficulty_add` | -2 | — |
| Civic | Galvanic Symbiosis | `hive-galvanic-symbiosis` | `planet_building_refund_mult` | +0.75 | — |
| Civic | Innate Design | `hive-natural-design` | `planet_pop_assemblers_society_research_produces_add` | +0.5 | Non-wilderness empire |
| Civic | Innate Design | `hive-natural-design` | `planet_pop_assemblers_society_research_produces_add` | +0.75 | wilderness empire |
| Civic | Natural Neural Network | `hive-natural-neural-network` | `planet_maintenance_drones_physics_research_produces_add` | +0.1 | Non-wilderness empire |
| Civic | Natural Neural Network | `hive-natural-neural-network` | `planet_maintenance_drones_society_research_produces_add` | +0.1 | Non-wilderness empire |
| Civic | Natural Neural Network | `hive-natural-neural-network` | `planet_maintenance_drones_engineering_research_produces_add` | +0.1 | Non-wilderness empire |
| Civic | Natural Neural Network | `hive-natural-neural-network` | `planet_maintenance_drones_unity_produces_add` | +0.1 | Non-wilderness empire |
| Civic | Natural Neural Network | `hive-natural-neural-network` | `planet_maintenance_drones_minerals_upkeep_add` | +0.2 | Non-wilderness empire |
| Civic | Strength of Legions | `hive-strength-of-legions` | `army_starting_experience_add` | +100 | — |
| Civic | Indentured Assets | `indentured-assets` | `pop_slave_bonus_workforce_mult` | +0.15 | — |
| Civic | Static Research Analysis | `individual-machine-predictive-analysis` | `councilor_research_exp_gain` | +0.1 | — |
| Civic | Astro-Mining Drones | `machine-astromining-drones` | `stations_cost_mult` | -0.5 | Non-nomadic |
| Civic | Astro-Mining Drones | `machine-astromining-drones` | `starbase_collected_system_resources_mult` | +0.5 | nomadic |
| Civic | Astro-Mining Drones | `machine-astromining-drones` | `megastructure_waystation_megastructure_build_speed_mult` | +0.5 | nomadic |
| Civic | Biodrones | `machine-beastmasters` | `artificial_ship_naval_cap_usage_mult` | +2 | — |
| Civic | Biodrones | `machine-beastmasters` | `space_fauna_ship_cost_mult` | -0.15 | — |
| Civic | Biodrones | `machine-beastmasters` | `space_fauna_ship_upkeep_mult` | -0.1 | — |
| Civic | Exploration Protocols | `machine-exploration-protocol` | `station_observers_unity_produces_add` | +3 | — |
| Civic | Galvanic Retrofitting | `machine-galvanic-symbiosis` | `planet_building_refund_mult` | +0.75 | — |
| Civic | Maintenance Protocols | `machine-maintenance-protocols` | `planet_maintenance_drones_unity_produces_add` | +1 | — |
| Civic | Obsessional Directive | `machine-obsessional-directive` | `pop_artisan_drone_bonus_workforce_mult` | +0.15 | — |
| Civic | Stalwart Network | `machine-stalwart-network` | `defensive_stations_tracking_add` | +10 | — |
| Civic | Tactical Algorithms | `machine-tactical-algorithms` | `add_base_country_intel` | +20 | — |
| Civic | Tactical Algorithms | `machine-tactical-algorithms` | `country_enclave_capacity_add` | +1 | Overlord |
| Civic | Media Conglomerate | `media-conglomerate` | `faction_demands_met_mult` | +0.25 | — |
| Civic | Media Conglomerate | `media-conglomerate` | `faction_demands_unmet_mult` | +0.5 | — |
| Civic | Nationalistic Zeal | `nationalistic-zeal` | `diplo_weight_rivals_mult` | +0.05 | — |
| Civic | Naval Contractors | `naval-contractors` | `country_enclave_capacity_add` | +2 | Overlord |
| Civic | Parliamentary System | `parliamentary-system` | `faction_demands_unmet_mult` | +0.5 | — |
| Civic | Pompous Purists | `pompous-purists` | `diplo_weight_opposing_mult` | +0.15 | — |
| Civic | Private Military Companies | `private-military-companies` | `army_starting_experience_add` | +100 | — |
| Civic | Private Military Companies | `private-military-companies` | `country_enclave_capacity_add` | +1 | Overlord |
| Civic | Fire Cult | `pyrolatry` | `low_habitability_bureaucrat_bonus_workforce_mult` | +0.25 | — |
| Civic | Scavengers | `scavengers` | `planet_building_refund_mult` | +0.1 | — |
| Civic | Scavengers | `scavengers` | `megastructure_dismantle_refund_mult` | +0.1 | — |
| Civic | Secret Societies | `secret-societies` | `proxy_war_cost_mult` | -0.25 | — |
| Civic | Influential Cartel | `secret-societies-corporate` | `proxy_war_cost_mult` | -0.25 | — |
| Civic | Shadow Council | `shadow-council` | `country_election_cost_mult` | -0.75 | — |
| Civic | Shared Burdens | `shared-burden` | `civic_shared_burden_ideological_reach` | +8 | Force Of Will |
| Civic | Slaver Guilds | `slaver-guilds` | `pop_slave_bonus_workforce_mult` | +0.15 | — |
| Civic | Tankbound | `tankbound` | `planet_automated_jobs_upkeep_mult` | -0.25 | — |
| Civic | Corporate Thinktank | `tankbound-corporate` | `planet_automated_jobs_upkeep_mult` | -0.25 | — |
| Civic | Trading Posts | `trading-posts` | `starbase_buildings_trade_produces_add` | +2 | — |
| Civic | Experimental Sentencing | `twisted-experimenters` | `crime_experiment_engineer_bonus_workforce_mult` | +0.1 | — |
| Civic | Judicial R&D | `twisted-experimenters-corporate` | `crime_experiment_engineer_bonus_workforce_mult` | +0.1 | — |
| Civic | Corrective Consciousness | `twisted-experimenters-hive-mind` | `crime_experiment_engineer_bonus_workforce_mult` | +0.1 | — |
| Civic | Warrior Culture | `warrior-culture` | `country_enclave_capacity_add` | +1 | Overlord |
| Origin | Voidfarers | `default-nomads` | `arkship_action_speed` | +0.2 | — |
| Origin | Voidfarers | `default-nomads` | `megastructure_waystation_megastructure_build_speed_mult` | +0.2 | — |
| Origin | Mindwardens | `mindwardens` | `damage_vs_psionic_empires_mult` | +0.25 | — |
| Origin | Mindwardens | `mindwardens` | `evasion_vs_psionic_empires_mult` | +0.25 | — |
| Origin | Payback | `payback` | `damage_vs_superior_empires_mult` | +0.15 | — |
| Origin | Primal Calling | `primal-calling` | `ship_damage_against_space_fauna_mult` | +0.15 | — |
| Origin | Primal Calling | `primal-calling` | `space_fauna_ship_armor_mult` | +0.15 | — |
| Origin | Primal Calling | `primal-calling` | `space_fauna_ship_speed_mult` | +0.1 | — |
| Origin | Primal Calling | `primal-calling` | `gravity_snare_cooldown_mult` | -0.25 | — |
| Origin | Slingshot to the Stars | `star-slingshot` | `catapult_spread_mult` | +0.5 | — |
| Origin | Subterranean | `subterranean` | `planet_storm_devastation_mult` | -0.25 | — |
| Origin | Subterranean Machines | `subterranean-machines` | `planet_storm_devastation_mult` | -0.25 | — |
| Origin | Void Dwellers | `void-dwellers` | `habitat_districts_minor_add` | +0.25 | — |
| Origin | Void Dwellers | `void-dwellers` | `habitat_district_jobs_mult` | +0.5 | — |
| Origin | Voidforged | `void-machines` | `habitat_districts_minor_add` | +0.25 | — |
| Origin | Voidforged | `void-machines` | `habitat_district_jobs_mult` | +0.5 | — |

### Imported trait effects

Leader selection weight needs species-aware recruitment. Other entries depend on conditional triggers, occupational groups, army damage or upkeep. A row marked Yes also has skipped conditional blocks. Across both lists there are 31 static entries and 28 traits with skipped blocks. The importer also drops one `from` and two `has_trait` weight conditions.

| Name | Trait ID | Unmapped static effects | Conditional blocks skipped |
|---|---|---|---|
| Aquatic | `aquatic` | — | Yes |
| Augmented Intelligence | `artificial-intelligence` | — | Yes |
| Commercial Genius | `commercial-genius` | — | Yes |
| Dedicated Miner | `crack-miner` | — | Yes |
| Crafted Smiles | `crafted-smiles` | — | Yes |
| Enhanced Memory | `cyborg-enhanced-memory` | `leader_species_weight_mult` +0.15 | — |
| Learning Algorithms | `cyborg-learning-algorithms` | `leader_species_weight_mult` +0.2 | — |
| Limited Memory | `cyborg-limited-memory` | `leader_species_weight_mult` -0.2 | — |
| Neural Limiters | `cyborg-neural-limiters` | `leader_species_weight_mult` -0.2 | — |
| Elevated Synapses | `elevated-synapses` | `leader_species_weight_mult` +0.05 | Yes |
| Enduring | `enduring` | `leader_species_weight_mult` +0.05 | — |
| Erudite | `erudite` | `leader_species_weight_mult` +0.25 | — |
| Excessive Endurance | `excessive-endurance` | — | Yes |
| Exotic Metabolism | `exotic-metabolism` | `leader_species_weight_mult` +0.1 | Yes |
| Expressed Tradition | `expressed-tradition` | — | Yes |
| Farm Appendages | `farm-hands` | — | Yes |
| Fleeting | `fleeting` | `leader_species_weight_mult` -0.05 | — |
| Fleeting | `fleeting-lithoid` | `leader_species_weight_mult` -0.05 | — |
| Gene Mentorship | `gene-mentorship` | `leader_species_weight_mult` +0.2 | Yes |
| Jinxed | `humanoid-jinxed` | `leader_species_weight_mult` -0.15 | — |
| Juiced Power | `juiced-power` | — | Yes |
| Lithoid | `lithoid` | — | Yes |
| Low Maintenance | `low-maintenance` | — | Yes |
| Nerve Stapled | `nerve-stapled` | `civilian_and_maintenance_drone_cat_bonus_workforce_mult` -0.9 | — |
| Noxious | `noxious` | — | Yes |
| Photoadaptive | `photoadaptive` | `leader_species_weight_mult` +0.05 | Yes |
| Radiotrophic | `plantoid-radiotrophic` | — | Yes |
| Pre-Planned Growth | `preplanned-growth` | `planet_pops_organics_food_upkeep_mult` +0.15, `planet_pops_organics_minerals_upkeep_mult` +0.15, `planet_pops_organics_alloys_upkeep_mult` +0.15 | Yes |
| Psionic | `psionic` | `leader_species_weight_mult` +0.25 | Yes |
| Quick Learners | `quick-learners` | `leader_species_weight_mult` +0.1 | — |
| Waterproof | `robot-aquatic` | — | Yes |
| Enhanced Memory | `robot-enhanced-memory` | `leader_species_weight_mult` +0.15 | — |
| Learning Algorithms | `robot-learning-algorithms` | `leader_species_weight_mult` +0.1 | — |
| Repurposed Hardware | `robot-repurposed-hardware` | `leader_species_weight_mult` -0.1 | — |
| Robust | `robust` | `leader_species_weight_mult` +0.1 | — |
| Seasonal Dormancy | `seasonal-dormancy` | — | Yes |
| Slow Learners | `slow-learners` | `leader_species_weight_mult` -0.1 | — |
| Solar Celled | `solar-cells` | — | Yes |
| Spatial Mastery | `spatial-mastery` | `leader_species_weight_mult` +0.15, `army_damage_taken_mult` -0.5 | — |
| Spliced Adaptability | `spliced-adaptability` | — | Yes |
| Talented | `talented` | `leader_species_weight_mult` +0.15 | — |
| Technical Talent | `technical-skill` | — | Yes |
| Disconnected | `unplugged-cybernetic-negatives-2` | — | Yes |
| Unplugged | `unplugged-cybernetic-negatives-3` | `leader_species_weight_mult` -0.05 | Yes |
| Cyber Commandos | `unplugged-cybernetic-positives-3` | — | Yes |
| Vat-Grown | `vat-grown` | — | Yes |
| Venerable | `venerable` | `leader_species_weight_mult` +0.1 | — |

### Excluded traits

These include event grants, specialized archetypes, conditional trait changes and traits whose effects rely on other mechanics. Some are markers handled separately. Both lists cover the 147 exclusions recorded by the extractor in its selected files.

| Trait ID | Exclusion |
|---|---|
| `acidic-vascularity` | no mapped modifier |
| `adaptive-amenities` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `adaptive-energy` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `adaptive-food` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `adaptive-forge` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `adaptive-minerals` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `adaptive-mutations` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `adaptive-research` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `adaptive-trade` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `adaptive-unity` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `auto-mod-biological` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `auto-mod-cyborg` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `auto-mod-robotic` | no mapped modifier |
| `bioadaptability` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `blindness` | not allowed for biological, lithoid, machine or robot |
| `cave-dweller` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cetanas-prisoner` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `clone-soldier-fertile` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `clone-soldier-infertile` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `clone-soldier-infertile-full-potential` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cranial-hypertrophy` | species class PSIONIC is not a species class a random empire gets |
| `cranial-megatrophy` | species class PSIONIC is not a species class a random empire gets |
| `cybernetic` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-ancient-dreadnought` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-apathy-loops` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-bionic-physicists` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-bionic-sociologists` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-bulky` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-climate-adjustment-cold` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-climate-adjustment-dry` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-climate-adjustment-volcanic` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-climate-adjustment-wet` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-creed-of-construction` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-creed-of-labor` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-creed-of-research` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-creed-of-war` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-delicate-frames` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-double-jointed` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-efficient-processors` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-enigmatic-fortress` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-infinity-sphere` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-power-intensive` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-ritualistic-implants` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-scarcity-algorithms` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-scavenger-bot` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `cyborg-welded-countenance` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `defence-drones` | home planet class pc_ark pc_habitat is not a climate preference a species can have (ark worlds belong to nomadic empires (not built)) |
| `delicious` | no mapped modifier |
| `drake-scaled` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `ductile` | no mapped modifier |
| `egg-laying` | no mapped modifier |
| `enigmatic-intelligence` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `enigmatic-intelligence-failed` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `enigmatic-intelligence-poor` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `familial` | no mapped modifier |
| `felsic` | no mapped modifier |
| `flight` | no mapped modifier |
| `genetic-memory` | no mapped modifier |
| `haunting-visions` | species class PSIONIC is not a species class a random empire gets |
| `hive-mind` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `hollow-bones` | no mapped modifier |
| `humanoid-existential-iteroparity` | no mapped modifier |
| `humanoid-psychological-infertility` | no mapped modifier |
| `incubator` | no mapped modifier |
| `infernal` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `interconnected` | home planet class pc_ark is not a climate preference a species can have (ark worlds belong to nomadic empires (not built)) |
| `invasive` | no mapped modifier |
| `limited-regeneration` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `lithoid-budding` | no mapped modifier |
| `machine-unit` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `malleable-ameneties` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `malleable-energy` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `malleable-food` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `malleable-forge` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `malleable-genes` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `malleable-minerals` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `malleable-research` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `malleable-trade` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `malleable-unity` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `marked` | not allowed for biological, lithoid, machine or robot |
| `mechanical` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `nascent-stage` | no mapped modifier |
| `necrophage` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `organic` | no mapped modifier |
| `perfected-genes` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `permeable-skin` | no mapped modifier |
| `plantoid-bloomed` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `plantoid-budding` | no mapped modifier |
| `plantoid-phototrophic` | no mapped modifier |
| `recursive-learners` | home planet class pc_ark is not a climate preference a species can have (ark worlds belong to nomadic empires (not built)) |
| `robot-ancient-dreadnought` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-biomimetic-assembly` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-cave-dweller` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-ceaseless-symmetric-annihilation-engine` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-digital-1` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-digital-2` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-domestic-protocols` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-enigmatic-fortress` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-exotic-fuel-consumption` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-ferro-viscosity-augmentation` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-history-artbot` | no mapped modifier |
| `robot-immortality` | no mapped modifier |
| `robot-infinity-sphere` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-inquisitative-axioms` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-latent-psionic` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-matrix-trading` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-monoform` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-mote-powered-tools` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-psionic` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-rare-crystal-exterior` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-scavenger-bot` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-shielded-components` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-suppressed` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-survivor` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-synthetic-dawn` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `robot-volatile-mote-reactor` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `rooted` | no mapped modifier |
| `self-modified` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `shroud-forged` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `social-pheromones` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `spare-organs` | no mapped modifier |
| `structural-awareness` | home planet class pc_ark is not a climate preference a species can have (ark worlds belong to nomadic empires (not built)) |
| `survivor` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `syncretic-proles` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `tankbound` | not allowed for biological, lithoid, machine or robot |
| `terraphobic` | home planet class pc_ark pc_habitat is not a climate preference a species can have (ark worlds belong to nomadic empires (not built)) |
| `tiyanki` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `uncanny-intuition` | species class PSIONIC is not a species class a random empire gets |
| `unplugged-neurocalmed` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `unplugged-neurosavant` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `unplugged-regenoptimized` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `uplifted` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `void-dweller-1` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `void-dweller-2` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `voidling` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `wilderness` | initial = no and neither an advanced genetic trait nor a psionic trait |
| `zombie` | initial = no and neither an advanced genetic trait nor a psionic trait |

### Additional selection rules

The extractor skips a Fanatic Purifiers swap guarded by `has_country_flag`. It also drops difficulty conditions on ten civic weights and one ethic weight. These affect selection or conditional behavior and are separate from the numeric entries above. See [the extraction report](../../src/model/starreach/tables/generated/REPORT.md#partial-civics-game-content-in-a-system-a-later-milestone-builds) for the broader civic dependency inventory. Those references alone do not establish which interactions are missing at runtime.

## Missing government definitions

All four groups below are in the hard category for full gameplay support. Absolute ethics require tier and eligibility rules. Ancient Machine Intelligence is a special authority. The civics and origins require DLC, NPC, event, graphical culture or other eligibility checks. A filename alone identifies the source, without establishing that the option should be playable.

The last column gives the extractor’s recorded reason when available, otherwise the source filename.

### Ethics (8)

| Name | Source ID | Exclusion or file |
|---|---|---|
| Absolute Authoritarian | `ethic_absolute_authoritarian` | absolute tier |
| Absolute Egalitarian | `ethic_absolute_egalitarian` | absolute tier |
| Absolute Materialist | `ethic_absolute_materialist` | absolute tier |
| Absolute Militarist | `ethic_absolute_militarist` | absolute tier |
| Absolute Pacifist | `ethic_absolute_pacifist` | absolute tier |
| Absolute Spiritualist | `ethic_absolute_spiritualist` | absolute tier |
| Absolute Xenophile | `ethic_absolute_xenophile` | absolute tier |
| Absolute Xenophobe | `ethic_absolute_xenophobe` | absolute tier |

### Authorities (1)

| Name | Source ID | Exclusion or file |
|---|---|---|
| Ancient Machine Intelligence | `auth_ancient_machine_intelligence` | potential is false (not a regular country type) |

### Civics (89)

| Name | Source ID | Exclusion or file |
|---|---|---|
| Absolute Commodifiers | `civic_caravaneer_fleet3` | 01_special_civics.txt |
| Aerospace Adaptation | `civic_hive_aerospace_adaptation` | possible needs a ship graphical culture (not modelled) |
| Anarcho-Tribalism | `civic_anarcho_tribalism` | 01_special_civics.txt |
| Ancient Caches of Technology | `civic_ancient_caches_of_technology` | 01_special_civics.txt |
| Ancient Machine Intelligence | `civic_ancient_machine_intelligence` | 01_special_civics.txt |
| Ancient Memories of Control | `civic_ancient_memories_of_control` | 01_special_civics.txt |
| Ancient Memories of Growth | `civic_ancient_memories_of_growth` | 01_special_civics.txt |
| Ancient Memories of War | `civic_ancient_memories_of_war` | 01_special_civics.txt |
| Ancient Preservers | `civic_ancient_preservers` | 01_special_civics.txt |
| Artist Collective | `civic_artist_collective` | 01_special_civics.txt |
| Asset Protection Specialists | `civic_corporate_hired_guns` | no mapped modifier and no built row is gated on it. its game content in buildings, governments/councilors, missions/missions is not built |
| Astrometeorology | `civic_astrometeorology` | playable needs the Cosmic Storms DLC (out of scope) |
| Atmospheric Pollution | `civic_atmospheric_pollution` | 01_special_civics.txt |
| Atmospheric Pollution | `civic_hive_atmospheric_pollution` | 01_special_civics.txt |
| Board of War | `civic_warmongers_corporate` | playable needs the Willpower DLC (out of scope) |
| Broadcasting Enclave | `civic_champions_forge_enclave` | 01_special_civics.txt |
| Burgeoning Nodes | `civic_hive_burgeoning_nodes` | 01_special_civics.txt |
| Centralized Consciousness | `civic_hive_centralized_consciousness` | 01_special_civics.txt |
| Climate Modeling | `civic_astrometeorology_hive` | playable needs the Cosmic Storms DLC (out of scope) |
| Climate Modeling | `civic_astrometeorology_machine` | playable needs the Cosmic Storms DLC (out of scope) |
| Corporate Dominion | `civic_corporate_dominion` | playable is the legacy variant that exists only without the Megacorp DLC |
| Corporate Protectorate | `civic_corporate_sovereign_guardianship` | playable needs the Astral Planes DLC (out of scope) |
| Corrupted Defense Directives | `civic_malfunctioning_custodian` | 01_special_civics.txt |
| Cultivation Drones | `civic_environmental_architects_hive` | playable needs the Cosmic Storms DLC (out of scope) |
| Custodian Matrix | `civic_custodian_directives` | 01_special_civics.txt |
| Dark Consortium | `civic_dark_consortium` | playable needs the Astral Planes DLC (out of scope) |
| Diadochus | `civic_diadochi` | 01_special_civics.txt |
| Dimensional Enterprise | `civic_corporate_dimensional_worship` | playable needs the Astral Planes DLC (out of scope) |
| Dimensional Worship | `civic_dimensional_worship` | playable needs the Astral Planes DLC (out of scope) |
| Divine Solutions | `civic_path_of_the_self_corporate` | playable needs the Willpower DLC (out of scope) |
| Elder Mind | `civic_antediluvian_mind` | 01_special_civics.txt |
| Empire in Decline | `civic_empire_in_decline` | 01_special_civics.txt |
| Fallen Machine Intelligence | `civic_machine_remnants` | 01_special_civics.txt |
| Final Defense Directives | `civic_final_defense_protocols` | 01_special_civics.txt |
| Flat World Theory | `civic_flat_world_theory` | 01_special_civics.txt |
| Flat World Theory | `civic_hive_flat_world_theory` | 01_special_civics.txt |
| Fragmented Command | `civic_fragmented_command` | 01_special_civics.txt |
| Gardening Protocols | `civic_environmental_architects_machine` | playable needs the Cosmic Storms DLC (out of scope) |
| Geo-Engineering Inc. | `civic_environmental_architects_megacorp` | playable needs the Cosmic Storms DLC (out of scope) |
| Great Khan's Legacy | `civic_great_khans_legacy` | 01_special_civics.txt |
| Great Khan's Vision | `civic_great_khans_vision` | 01_special_civics.txt |
| Guardian Cluster | `civic_hive_sovereign_guardianship` | playable needs the Astral Planes DLC (out of scope) |
| Guardian Matrix | `civic_machine_sovereign_guardianship` | playable needs the Astral Planes DLC (out of scope) |
| Hired Guns | `civic_hired_guns` | no mapped modifier and no built row is gated on it. its game content in governments/councilors, missions/missions is not built |
| Hyper-Aggressive Drones | `civic_hyper_aggressive_drones` | 01_special_civics.txt |
| Hyperspace Calculations | `civic_machine_hyperspace_specialty` | playable needs the Astral Planes DLC (out of scope) |
| Hyperspace Specialty | `civic_hyperspace_specialty` | playable needs the Astral Planes DLC (out of scope) |
| Hyperspace Synchronicity | `civic_hive_hyperspace_specialty` | playable needs the Astral Planes DLC (out of scope) |
| Hyperspace Trade | `civic_corporate_hyperspace_specialty` | playable needs the Astral Planes DLC (out of scope) |
| Increasing Urbanization | `civic_increasing_urbanization` | 01_special_civics.txt |
| Landed Nobility | `civic_landed_nobility` | 01_special_civics.txt |
| Lethargic Leadership | `civic_lethargic_leadership` | 01_special_civics.txt |
| Life-Seeded | `civic_life_seeded` | 01_special_civics.txt |
| Megacity Architects | `civic_megacity_architects` | playable needs the Willpower DLC (out of scope) |
| Megacity Industries | `civic_megacity_architects_corporate` | playable needs the Willpower DLC (out of scope) |
| Memory Optimization | `civic_memory_optimization` | 01_special_civics.txt |
| Mercantile Priesthood | `civic_caravaneer_fleet2` | 01_special_civics.txt |
| Mercenary Enclave | `civic_mercenary_enclave` | 01_special_civics.txt |
| Military Order | `civic_military_order` | 01_special_civics.txt |
| Mindwarden Enclave | `civic_mindwarden_enclave` | 01_special_civics.txt |
| Open Stars Sovereignty | `civic_open_stars_sovereignty` | playable needs the Willpower DLC (out of scope) |
| Orlan Topless Pyramid | `civic_caravaneer_fleet1` | 01_special_civics.txt |
| Path of the Self | `civic_path_of_the_self` | playable needs the Willpower DLC (out of scope) |
| Peace Networks | `civic_social_concord_corporate` | playable needs the Willpower DLC (out of scope) |
| Planetscapers | `civic_environmental_architects` | playable needs the Cosmic Storms DLC (out of scope) |
| Reactivated Custodian Matrix | `civic_awakened_machine` | 01_special_civics.txt |
| Restored Mind | `civic_restored_mind` | 01_special_civics.txt |
| Revanchist Fervor | `civic_revanchist_fervor` | 01_special_civics.txt |
| Salvager Enclave | `civic_salvager_enclave` | 01_special_civics.txt |
| Secret of Fire | `civic_hive_secret_of_fire` | 01_special_civics.txt |
| Secret of Fire | `civic_secret_of_fire` | 01_special_civics.txt |
| Selective Kinship | `civic_selective_kinship` | no mapped modifier and no built row is gated on it. its game content in diplomatic_actions, game_rules, governments/councilors, inline_scripts/pop_categories, inline_scripts/pop_faction_types/demands, script_values, species_rights/citizenship_types, species_rights/military_service_types is not built |
| Shadow Corporation | `civic_corporate_dark_consortium` | playable needs the Astral Planes DLC (out of scope) |
| Shared Genetics | `civic_hive_shared_genetics` | possible needs a ship graphical culture (not modelled) |
| Shroudwalker Enclave | `civic_shroudwalker_enclave` | 01_special_civics.txt |
| Social Concord | `civic_social_concord` | playable needs the Willpower DLC (out of scope) |
| Sovereign Guardianship | `civic_sovereign_guardianship` | playable needs the Astral Planes DLC (out of scope) |
| Storm Devotion | `civic_storm_callers` | playable needs the Cosmic Storms DLC (out of scope) |
| Storm Influencers | `civic_storm_callers_megacorp` | playable needs the Cosmic Storms DLC (out of scope) |
| Strategic Networkers | `civic_corporate_open_stars_sovereignty` | playable needs the Willpower DLC (out of scope) |
| Stunted Drones | `civic_stunted_drones` | 01_special_civics.txt |
| The Wheel | `civic_hive_the_wheel` | 01_special_civics.txt |
| The Wheel | `civic_the_wheel` | 01_special_civics.txt |
| Trading Conglomerate | `civic_trading_conglomerate` | 01_special_civics.txt |
| Undirected Drones | `civic_sluggish_drones` | 01_special_civics.txt |
| Unstable Drones | `civic_unstable_drones` | 01_special_civics.txt |
| Warmongers | `civic_warmongers` | playable needs the Willpower DLC (out of scope) |
| Weather Exploitation | `civic_astrometeorology_megacorp` | playable needs the Cosmic Storms DLC (out of scope) |
| Caravaneer Caravansary (unlocalized) | `civic_caravaneer_caravansary` | 01_special_civics.txt |

### Origins (31)

| Name | Source ID | Exclusion or file |
|---|---|---|
| Broken Rule | `origin_legendary_leader_death` | successor row swapped in by event paragon.5000 for the Paragons legendary ruler. the ruler traits come with M42 |
| Common Ground | `origin_common_ground` | start event origin.55 spawns two NPC federation-member home systems and a federation at game start (federation_origin_planet_setup). origin NPC empires are not built (M34) |
| Common Ground | `origin_common_ground_npc` | 01_origins_non_playable.txt |
| Daemonic Incursion | `origin_demonic_incursion` | 01_origins_non_playable.txt |
| Developing Civilization | `origin_default_pre_ftl` | 01_origins_non_playable.txt |
| Elder Race | `origin_fallen_empire` | 01_origins_non_playable.txt |
| Elder Race | `origin_fallen_empire_hive` | 01_origins_non_playable.txt |
| Enlightened | `origin_enlightened` | 01_origins_non_playable.txt |
| Golden Generation | `origin_golden_generation` | playable needs the Willpower DLC (out of scope) |
| Great Mosaic | `origin_great_mosaic` | playable needs the Willpower DLC (out of scope) |
| Hegemon | `origin_hegemon` | start event origin.55 spawns two NPC federation-member home systems and a federation at game start (federation_origin_planet_setup). origin NPC empires are not built (M34) |
| Hegemon Subordinate | `origin_hegemon_npc` | 01_origins_non_playable.txt |
| Here Be Dragons | `origin_here_be_dragons` | start event aquatics.100 creates the origin_dragon country and its fleet. origin NPC countries are not built (M34) |
| Imperial Fiefdom | `origin_imperial_vassal` | start effect imperial_origin_start_effect creates an imperial NPC overlord and a vassal bond at game start. origin NPC empires are not built (M34 subject presets) |
| Imperial Liege | `origin_imperial_vassal_overlord` | 01_origins_non_playable.txt |
| Khanate Successor | `origin_khan_successor` | 01_origins_non_playable.txt |
| Liberated | `origin_liberated` | 01_origins_non_playable.txt |
| Life-Seeded | `origin_life_seeded_ai_only` | 01_origins_non_playable.txt |
| Lost Colony | `origin_lost_colony` | start effect lost_colony_generate_parent_effect creates the parent empire as an NPC at game start. origin NPC empires are not built (M34) |
| Lost Makers | `origin_lost_makers` | playable needs the Willpower DLC (out of scope) |
| Planetary Purgers | `origin_nomadic_purger` | 01_origins_non_playable.txt |
| Planetfallen | `origin_nomadic_settled` | 01_origins_non_playable.txt |
| Riftworld | `origin_riftworld` | playable needs the Astral Planes DLC (out of scope) |
| Scion | `origin_scion` | start event origin.5 makes the empire a scion subject of a fallen empire (preset_scion). the subject table has no scion preset and no origin NPC patron (subject presets M34) |
| Separatists | `origin_separatists` | 01_origins_non_playable.txt |
| Storm Chasers | `origin_storm_chasers` | playable needs the Cosmic Storms DLC (out of scope) |
| Under One Rule | `origin_legendary_leader_dictatorial` | successor row swapped in by event paragon.5000 for the Paragons legendary ruler. the ruler traits come with M42 |
| Under One Rule | `origin_legendary_leader_imperial` | successor row swapped in by event paragon.5000 for the Paragons legendary ruler. the ruler traits come with M42 |
| Voidroamers | `origin_nomadic_subject` | 01_origins_non_playable.txt |
| Wilderness | `origin_wilderness` | possible needs a ship graphical culture (not modelled) |
| Your Ladder To The Sky | `origin_slavers` | 01_origins_non_playable.txt |
