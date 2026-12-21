# Natives (M23, DP72)

Pre-FTL civilisations, pre-sapient species and first contact. Everything numeric is read from `tables/generated/natives.json`, extracted by `scripts/starreach/tables_natives.py` from the 4.6.2 files named below (file:line for each value). Code: `src/model/starreach/actors/primitives/` (placement, `awareness/`, `progress/`, `empire/`, `actions/`, `interference/`, `situations/`) and `src/model/starreach/ai/natives/`. Tests: `src/test/starreach/natives.smoke.test.ts`.

## Placement

`solar_system_initializers/pre_ftl_initializers.txt` places pre-FTL systems through templates: `pre_ftl_init_01` base 2.6 (line 5), `pre_ftl_hive_init_01` 0.4 (1111, First Contact DLC), `pre_ftl_deneb_system` 5 with `max_instances` 1 (1191), `sanctuary_system` 4 (644, ring world, M24), `pre_ftl_shattered_ring` 2 (1352, M24), `pre_ftl_inf_init_01` 0.6 and `pre_ftl_inf_hive_init_01` 0.1 (1495, 1575, Infernals, M43); `pre_ftl_init_sol` is Earth only and excluded. `primitive_system = yes` scales the odds by the scenario's `primitive_odds`. `PRIMITIVES.place` (generation, after guardians) uses the same model as fauna: the standard and hive templates (3.0 together) compete with the 94 base of the basic and special-star pool, so a free system with a colonizable world becomes a native world with probability `primitive_odds * 3.0 / (3.0 + 94)` (3.1 %); Deneb is placed once. Systems are unowned, any distance from homes (the files do not bar homes), and share no system with a fauna site or another native.

Each native draws an age (`scripted_effects/pre_ftl_scripted_effects.txt`): `create_pre_ftl_empire` (863) picks early 65 / late 35; early ages stone, bronze, iron, late medieval, renaissance, steam are 20 each (591); late ages industrial, machine, atomic, early space are 25 each (746). Origins (`select_pre_ftl_origin`, 55): default 100, mechanists, life-seeded, ocean paradise and subterranean 5 each, each non-default at most once per galaxy; subterranean is forced to the industrial age (230). The origin is carried as a descriptor only (their civics and chains are M20c). Pops by age (`05_scripted_variables_first_contact_dlc.txt`): 400 / 800 / 900 / 1000 / 1200 / 1600 / 2200 / 2400 / 2600 / 2800 pops. Starting situation progress is random 0 to 1900, 0 to 960 in the early space age (`add_tech_progress_situation`, 876).

Pre-sapient species follow `presapient_spawn_chance` 7.5 x `primitive_odds` percent per colonizable unowned planet (`script_values/00_script_values.txt:1860`); the model places one pre-sapient world (300 pops, `create_generic_presapient_species`, `pre_ftl_scripted_effects.txt:2328`) per eligible free system with that chance (a deviation: per system, not per planet).

## Progress

`pre_ftl_tech_progress_situation` (`common/situations/03_AI_empire_situations.txt:1-255`): stage end 1920, base rate 1 (stone to late medieval), 2 (renaissance to machine), 4 (atomic, early space) per month (`@early/@mid/@late_progress_rate`, lines 2-4: 160 / 80 / 40 years), plus awareness 0.5 low, 1 partial, 1.5 high, 2 full. Multipliers: breakthrough x2, setback x0.25, x0.5 before the mid game, x3 under open technological enlightenment. The monthly gatekeeper `preftl.5` (`events/first_contact_dlc_situation_events.txt:84`) does nothing 90 %, breakthrough 5 %, setback 5 % (setback needs progress >= 100), lasting 12, 6 or 3 months. A finished age adds the pops growth of the new age (`increase_pre_ftl_pops_by_age_effect`: 1 bronze to renaissance, 2 steam and industrial, 3 machine, 5 atomic, 8 early space).

Finishing the early space age is FTL (`preftl.1099`, line 1753): the system owner with an enlightened native, or an owner without an observation post, integrates the world; an owner with a post and no pact gets an independence request (the native becomes an empire); nobody owns it and the native becomes a regular empire through `EMPIRE_GROWTH.add` with the starting stockpile, the start techs, a yard and leaders.

## Awareness

`defines/00_defines.txt:1496`: 0 to 100, low below 30, partial below 60, high below 100, full 100. Sources (`events/pre_ftl_awareness_events.txt`): fleet in the system 1 (6-month cooldown, `awareness.100`), yearly per observation post 2 (`.110`), post built 2 (`.115`), invade or bombard sets 100 (`.125`); the era chance (`add_age_based_awareness_effect`, `first_contact_dlc_effects.txt:2805`) gates each gain: 1 % ancient, 5 % medieval, 15 % Victorian, 75 % modern. `.200` loses 1 point a month above 10 and below 100 with the era chance 90 / 75 / 50 / 25 %. Not modelled: colony, megastructure, terraform, neighbour-destroyed and survey sources, the radio telescope.

## Observation posts

`build-observation-post` (construction ship, `observation_station`: 100 minerals, `scripted_variables_ships.txt:264`; upkeep 1 energy, `ship_sizes.txt:1859`) in a system the empire owns. The build time is the station build time (120 days). Missions (`observation_station_missions/00_missions.txt`): passive observation 8 society research x 0.5 spy-network multiplier (`pre_ftl_spy_network_mult`, `script_values:2204`), specimen collection 10 x 0.5 (needs active or aggressive interference); AI mission weights 1 and 5. Each post on a native below full awareness adds 0.5 (passive) or 1 insight a month; 100 insight (`situation_observation_insight` stage end) banks one free tier 2 tech (`fircon.11` sets `pending_insight_tech`; the 13 insight techs of `00_first_contact_tech.txt` are not in `technology.json`, so any tier 2 tech stands in).

## Interference (engine rule)

The `interference` policy (`policies/00_policies.txt:2705`: not allowed, subtle, active, aggressive) is not a model policy. `NATIVE_INTERFERENCE.of` derives it from the AI behaviours in `personalities/00_personalities.txt` (lines 6-8): `dominator` is aggressive, `infiltrator` or fanatic xenophobe is active, otherwise subtle. Specimen collection and integration need active, invasion needs aggressive (`game_rules:807` bars attacking primitives otherwise).

## Uplift, integration, enlightenment, invasion

- **Uplift** (`uplift-primitive`, pre-sapient only): needs `tech_epigenetic_triggers` (`technology/00_soc_tech.txt:2432`), costs `UPLIFT_COST_BASE` 3000 society research (`defines:1826`, deducted like species modification, no debt) and pays `INFLUENCE_ADD_UPLIFTED_SPECIES` 50 influence (`defines:1101`). Founds a colony of the new species. AI: only `uplifter` personalities (`policies:2985-3010`).
- **Integration** (`integrate-primitive`): the `infiltrate_government` operation (`espionage_operation_types/pre_ftl_operations.txt:597`: early space age, active or aggressive interference, observation post) ends in annexation. Deviation: instant, not run through the three-stage operation. AI: `infiltrator` personalities.
- **Enlightenment** (`enlighten-primitive`): `action_open_technological_enlightenment` (`diplomatic_actions/00_actions.txt:6399`) needs full awareness and an observation post; progress x3 (6399) and an enlightened native is integrated at FTL. Societal enlightenment, trade and homeworld opening are not built.
- **Invasion** (`invade-primitive`): a transport fleet with assault armies in the native system and aggressive interference. Awareness becomes 100. Native armies come from `armies/02_event_armies.txt:34-150`: primitive 0.1 damage, 0.5 health (bronze to steam), industrial 0.4 / 0.5 (industrial, machine), post-atomic 0.6 / 1 (atomic, early space), none in the stone age; 3 primitive, 6 industrial or 6 post-atomic armies per world (counted in the 4.6.2 save of 2205). Deviation: one expected-strength exchange (attack against defence, `ROSTER.maxHealth * ROSTER.meanDamage`), the loser's armies are destroyed in proportion, half the native pops die (engine rule `nativeLossShare` 0.5) and the survivors become a colony. After a win every other empire in contact adds `opinion_primitive_violation` (-25, `opinion_modifiers:1450`) toward the invader (`on_action_events_1.txt:4388`). The -200 bombard opinion applies to the primitive country, which has no model, and is not built. AI: `dominator` personalities with `AI_INVASION_POWER_RATIO` 1.5.

## Pre-FTL situations

Progress runs in the natives domain (a pre-FTL country is not an empire, so the M22 engine does not own it). `situation_pre_ftl_plague`, `_singularity` and `_nwo` start from the observation pulse (`on_monthly_pulse_pre_ftl_observation`, `on_actions:142`: 5 % a month gate with a 1800-day cooldown, then weight 10 of 2860 each) on a native with a post, advance 2 a month to 100 (`monthly_progress` base 2) and keep the stage data from `situations.json`. Plague kills 100 native pops (`kill_single_pop`) with the `preftl.2061` chance 15 % a month (x2 promote disease, x0.5 provide aid) while more than 200 pops remain; NWO disarms the natives on completion (`preftl.2200`) and pays 10 insight (watch, aid rebels) or 1 (aid leader). Singularity runs its progress and completes without effect: its outcome events (`preftl.2136` to `2160`) are not built. `situation_last_gift` and `situation_fotd_terraforming` belong to origin chains (M20c) and stay unbuilt.

## First contact stage tree

`common/first_contact/00_first_contact.txt` stages roll d10 plus insight minus the difficulty against 10 every 110 days (AI): `base_contact_set` 2 (line 7), `default_stage_1` 5 (150), `default_stage_2` 7 (347), end stages proactive 5 (1041), cautious 7 (1088), same species 3 (939), both machines 6 (979), both hive minds 7 (1021), hostile ship 2 (1137), hostile with crew 2 (1327), hostile same species 3 (959). `contactPaths` in `natives.json` chains them: proactive and cautious run four stages, hostile two. Deviations: the stance is chosen before the first stage (the files choose inside `first_contact.5` to `.25`), the first successful route per stance replaces the story stage events, and insight resets each stage. Pre-FTL contact itself has no stage tree (`set_first_contact_starting_stage` aborts for primitive countries).

## Not built

Primitive buildings and the 28 pre-FTL building rows, the rest of the awareness sources, societal enlightenment and pre-FTL trade, the singularity outcomes, the bombard opinion, the infernal and ring templates (M43, M24), the espionage operations other than the integrate shortcut, and the hive-mind civics of purifier-style empires (`fanatic-purifiers` etc. belong to M20e).

## Measured (60-year harness, 2 seeds, 1000 systems, 15 regular empires, AI only)

| Metric | seed actors-a | seed m23-b | real game (species-sources) |
| --- | --- | --- | --- |
| pre-FTL natives / pre-sapient worlds placed | 24 / 9 | 29 / 11 | n/a |
| natives integrated + invaded + uplifted per empire, year 60 | 0.06 + 0.17 + 0 | 0.12 + 0.41 + 0 | n/a |
| native colonies per empire, year 20 / 40 / 60 | 0.07 / 0.25 / 0.39 | 0.19 / 0.47 / 0.65 | native species 0.4 / 0.7 / 0.9-1.1 (2227 / 2240 / 2260-2300) |
| native share of colonies, year 20 / 40 / 60 | 2 % / 5 % / 8 % | 6 % / 9 % / 11 % | about 12 % at year 60 |
| species with >= 1 % of pops per empire, year 20 / 40 / 60 | 1.13 / 1.31 / 1.39 | 1.00 / 1.35 / 1.41 | 1.7 / 2.3 / 2.9 |
| colonies per empire, year 10 / 20 / 40 / 60 | 1.7 / 3.3 / 4.7 / 4.7 | 2.2 / 3.3 / 5.2 / 5.9 | year 10 2-3, year 20 3-4 |
| systems per empire, year 10 / 20 | 5.6 / 15.1 | 5.9 / 17.9 | 7 / 15 |
| construction ships per empire | 2.0 to 1.6 | 2.0 to 1.9 | ships still work |

Natives that finished the early space age became empires (3 and 2 by year 60) or were integrated. Uplift was never reached: the AI rarely holds `epigenetic-triggers` and 3000 free society progress together. Native colonies come almost entirely from invasion by `dominator` personalities. The species-per-empire gap (1.4 against 2.9) is mostly not natives: other sources (migration, conquest of other empires, robots) are outside this milestone.

## Pop scale

Native pops are raw game pops, like every colony group: a world holds the age amount of `05_scripted_variables_first_contact_dlc.txt` (400 to 2800), which the save of 2205 shows unchanged on all 11 native worlds. Reaching an age adds 1 to 8 groups of `POP_BULK_UNIT_SIZE` 100. Until 2026-12-20 the model divided the amounts by 100, so an annexed world brought 4 to 28 pops.
