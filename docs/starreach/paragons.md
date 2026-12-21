# Galactic Paragons (M42)

Source: `events/paragon_events_3.txt` (Skrand chain, 3000-3095), `events/paragon_events_4.txt` (renowned leaders, 40000-41600), `common/scripted_effects/*paragon_effects.txt`, `common/on_actions/00_on_actions.txt`, `common/situations/05_paragon_situations.txt`, `common/megastructures/05_gateways.txt`, `common/defines/00_defines.txt`. Extractor: `scripts/starreach/tables_paragons.py` writes `paragons.json`; situations come from `tables_situations_m26.py` (nine keys marked built). Runtime: `src/model/starreach/paragons/{legends,recruit,renowned,skrand,timers}`, registered as a monthly step. The `leaders/` domain only reads `state.paragons.legends` (class cap and death).

## Destiny traits

26 leader trait rows of type destiny (those with a mapped modifier and a `selectable_weight`; 5 carry `ethic_destiny_trait`). At level `LEADER_DESTINY_CHOICE_LEVEL` (8, `00_defines.txt:835`) a leader that holds none is offered `NUM_DESTINY_TRAIT_OPTIONS` (3, `00_defines.txt:698`) rows, one an ethic destiny row when one passes its gate (`000_documentation_leader_traits.txt:30`). Details in [leaders.md](leaders.md). Level 8 needs 3700 xp, about 43 years for a ruler and about 100 years at the assigned rate, so destiny traits are rare in a 60-year game.

## Renowned leaders

`paragon.40000` runs on the decade pulse (`00_on_actions.txt:660`, 3600 days) for an empire without the recruitment cooldown. Weights (`paragon.40000` random_list, `01_script_values_paragon.txt` `ethic_leader_lower_chance`):

| Constant | Value | Source |
| --- | --- | --- |
| hit weight | 1 against 3 per leader already hired (`paragon_chance_negative`) | `paragon.40000`; `ethic_leader_lower_chance` |
| draw delay | 1 + 0..360 days | `paragon.40000` `country_event days = 1 random = 360` |
| cooldown after a hire | 7250 days | `paragon_effects.txt:803-810` (`lower_leader_chance`) |
| hire | `paragon_chance_negative` + 1; leader id taken galaxy-wide | `ethic_leader_hire_effect` |
| dismiss | `paragon_chance_negative` - 1 if above 0; the empire never sees that leader again | `ethic_leader_kill_effect`, `dismissed_<id>` |

`paragon.40001` draws uniformly among the 16 rows whose ethic the empire holds (regular or fanatic form), not taken and not dismissed by it. Each row (`renowned` in `paragons.json`) carries the file's class, level (4; Borin 5), age, immortality and trait list; trait ids absent from the leader table are dropped on hire. The hired leader gets xp for its level, no offer, one pending negative trait (`leader_pending_negative_traits_unmodified` 1). The game's hire options have no `ai_chance`, so the AI picks hire or dismiss with equal chance.

## Skrand chain

| Step | Value | Source |
| --- | --- | --- |
| roll | on a restored gate (`gate-restored`): 20 against 80, once per galaxy; factor 4 for `gateway_reactivated`, factor 2 for the galactic doorstep origin | `05_gateways.txt` `gateway_restored` `on_build_complete` (lines 419-454) |
| 3000 → 3001 → 3002 | 5, then 10 (+0..2), then 120 (+0..120) days | `paragon.3000`, `3001` |
| reach project | 30 days | `01_projects_paragon.txt:4` |
| 3003 repair | 1800 days, needs a non-gestalt empire that is not fanatic xenophobe | `paragon.3003`; project file line 24 |
| 3004 → 3005 | 60 (+0..60) days | `paragon.3004` |
| 3005 | hire or dismiss, equal chance | no `ai_chance` |
| pulse | first 3600 days after hire, then 3600 (+0..5400); one of eight events, weights 1, 3, 1, 1, 1, 1, 1, 1 | `paragon.3005`, `3095`; `00_on_actions.txt:670` |

Skrand: commander, level 8, martial, the traits of `paragon.3001` (carrier specialization, engineer, admiral subclass, resilient, survivalist, unyielding), no pending negatives, legendary tier (not counted against the class cap, `game_rules/00_rules.txt:3116`).

Pulse events (each fires once per empire, as `fire_only_once`): 3010 starts the sickness and cure situations; 3020 (tech option, no-op here); 3030 commander fight (fire a commander, pay 10000 unity, or let Skrand go; the first two then start the integration situation after 360+0..720 days); 3040 upgrade (needs `studied_talon`); 3050 crisis study (needs an active crisis); 3060 study; 3080 species; 3090 story. Start options happen with the share of non-dialog options that start the situation (1/2 each). The situations are the nine `situation_paragon_skrand_*` rows on the M22 engine; their modifiers (`integrated_command`, `talon_power`, `talon_armor`, `talon_hull`, `crisis_studied`, `skrand_story`) come from `19_static_modifiers_paragon.txt`. A completed sickness situation without a cure kills Skrand (`paragon.3011`); losing the leader for any reason clears `skrand_recruited` and aborts the situations that need it.

## Chains on the origin-chains engine (M42b)

Every Paragons chain event is a `ChainEvent` row of `paragons.json` (`events`, `projects`, `followups`, `legends`, `hires`), compiled by `scripts/starreach/tables_paragon_chains.py` through `tables_origin_chains.event_row` and fired by `ORIGIN_CHAINS.fire` (merged with the origin-chains rows). `fire_only_once` becomes `once` (a `once:<event>` flag per empire). Legend-scoped ops (`legend-hire/-release/-trait/-xp/-clean`, `leader-grant`, `relic-upgrade`, `relic-drop`, `flag-add`, `situation`) live in `src/model/starreach/paragons/chains`; chain starts in `src/model/starreach/paragons/starts` (monthly, regular empires only). Special projects of `01_projects_paragon.txt` are story project rows whose `on_success` event ids schedule the next event.

- **Renowned follow-ups.** The decade pulse `paragon.41234` (`paragon_events_4.txt:1729-1865`) draws, per hired renowned leader, 10/10/80 between the leader's two follow-up events (`40110`-`41620`, 35 rows) and nothing, delayed 1 + 0..1800 days. The pulse is the lottery's `pulseDays` (3600); the draw runs for every hired renowned leader of an empire on that pulse. Rewards are the tiered `add_monthly_resource_mult` rows (income ops), country modifiers, `add_experience 5000` and `remove_all_negative_traits` on the leader, trait swaps, the `has_ancrel` minor-artifact rolls, and the hire-option bonus ops (`hires`, applied when the leader is hired).
- **Beholder.** Starts when a regular empire first surveys a pre-sapient world and the roll passes `BEHOLDER_CHANCE` 3/100 (category `paragon_beholder_category`, `add = 3`, `max_once_global`, `100_anomaly_categories_paragon.txt:11-24`); then `paragon.3` -> 4/5/10/11/15/20/25/26 -> 30 -> 1 on the project rows `BEFRIENDING_BEHOLDER_PRESAPIENTS` (1000 society), `WHISPER_TEMPLE_STUDY`, `WHISPER_TEMPLE_ENERGY`. `paragon.30` costs 1200 energy for the quick path (`paragon_events.txt`, option a) or waits 360/720/1440 days. `paragon.1` hires the Beholder (commander, level 10, immortal, legendary tier).
- **Azaryn.** On a five-year pulse (1800 days; `paragon_events.txt:924-947`) every contacted, non-militarist, non-gestalt regular empire rolls 1 in 100 (`random_list` 99/1, lines 941-944), once globally here. `paragon.202` -> `204` (`UNKNOWN_COMMS_PROJECT`, 180 days) -> the 208 quiz (`variable_azaryn_score` in the flag ledger) -> the Bacteria (+2000 society) and Rafflesia (+5000 society) projects -> `228` hire or dismiss (scientist, level 7, age 229, immortal) -> `230` pheromone modifier by score -> the death chain (`240`, `241` sets `azaryn_dead`) and the nucleus theft chain (`260`-`280`).
- **Exakeides.** `legendary_leader_start_site` (`paragon_initializers.txt:4-45`): `spawn_chance 25`, one instance, three site systems 10-30 units away. One crash system is drawn once at year 10 (the lottery pulse) with p 25/100 among unowned non-home systems; the first regular empire to survey it fires `paragon.3100`. Chain: projects FIRST (360 days), RESUSCITATION (180), STUDY_RELIC (2000 engineering) -> `3105` grants `r_wormhole_key_fragment_1` -> `3114`-`3116` raising and hire (scientist, trait `legendary_far_from_home`) -> visions `3117`; once hired, surveying each of the three site systems fires `3120`/`3125`/`3130` and their 720-day projects; every vision runs `3123` (relic ladder fragment 1 -> 2 -> 3 -> 4 -> whole key through `relic-upgrade`); after `planets_studied` reaches 3 (`00_event_chains_paragon.txt:15`) `3135` starts `OPEN_WORMHOLE`, `3140`/`3141` pay 6000 physics (or tech progress), `3144`-`3148` the sabotage and key handover (`relic-drop wormhole-key`), `3160` the ending (54000 experience, trait `legendary_ancestors_knowledge`).
- **Legendary Leader origin.** The origin row keeps its weight 5 (`00_origins.txt:1117`, `random_weight`, `max_once_global`, autocrat, not machine); `paragon.5000` (`origin_events_paragon.txt:16-60`) fires at the empire's first monthly step and schedules `5004` after 180 + 0..360 days, which starts `paragon_origin_promise`. All events of `origin_events_paragon.txt` (the 5000-5960 chains: delusion tiers, speeches, reformists, 5200-5370 ending events) are compiled; `paragon_origin_promise`, `paragon_origin_forgotten` and `paragon_origin_reformists_struggle` (`05_paragon_situations.txt:872-1316`) run on the M22 engine.
- **Recruitment office.** `recruitment_office` (`00_starbase_buildings.txt:4-43`: 720 days, 50 alloys, 2 energy, empire limit 1, `external_leader_pool_add 1`, `species_leader_exp_gain 0.1`) is now a starbase building. Its `has_technology tech_xeno_linguistics` potential is the `xeno_linguistics` country flag, raised the first time the lottery finds the empire in contact with another regular empire (the lottery's own proxy). The office adds `recruitmentOfficeWeight` 2 to the lottery hit weight (`paragon_events_4.txt:25-34`).

## Deviations

- `is_ai = no` is dropped from the lottery, the chain triggers and the Azaryn pulse (every empire is an AI here); `tech_xeno_linguistics` is not in the tech table, so the lottery and the recruitment office need contact with another regular empire (that tech opens with communications with a playable empire, `00_soc_tech.txt:6734`).
- Special projects without a research cost are plain timers; with a cost they are story projects on the existing project engine. The pulse and chain timers of M42 are our own list (`state.paragons.timers`); the M42b chain timers use `state.originChains.timers`.
- Skrand's age is the midpoint of `LEADER_AGE_MIN`/`MAX`. The attack branch of 3003 only ends the chain. The Talon ship is not modelled; it never dies. A dismissed Skrand is gone for good.
- The Beholder start is a direct roll (3/100 per newly surveyed pre-sapient world) instead of the anomaly category share: our anomaly table has no Paragons category.
- The Exakeides crash site is drawn once at year 10 (no system initializer in our generator); a survey stands in for "a ship enters the system"; site visits fire on the survey of the three site systems after the hire. The arc-site events `3150`-`3156` are not built.
- Planet-scope modifiers (`gia_zumon_arena`, `factorator_*`, `qla_minder_vanity_palace`, `borin_administrator_beryllia`), pops and ship/fleet creation inside the chains are reported as unmapped and skipped. Side leaders (Keram the Blorg, Hask Guttra, Jynn's apprentice, Beryllia) are plain leaders drawn from the pool with the file's traits.
- The ruler trait `leader_trait_legendary_leader` and the +3 ruler skill of `paragon.5000` are not in the leader-trait table; the origin's chain, speeches and situations run without them.
- Paragon buildings: `building_paragon_memory_vaults` (+1% leader experience and +1% unity, scaled by the `paragon_memory_vault` counter, a triggered country modifier) is compiled but reported "no modelled effect"; the Beholder and contained ecosphere buildings have no build time and are placed by events (the Beholder planet and Azaryn terraform ship ability are not modelled), so they are skipped.

## Not built

- The Azaryn terraform ship ability (`paragon.250`-`253`, 10000 energy, `05_scripted_variables_paragon.txt:159`) and the contained ecosphere; the `building_the_beholder` planet building; the memory-vault building effect.
- The Exakeides arc-site events (`3150`-`3156`) and the Legendary Leader origin's ruler trait and skill bonus.
- Civics: the memory-vault civics already exist as rows (`civics.json`), nothing new was needed.
