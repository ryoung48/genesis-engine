# Situations

Stellaris 4.6.2 describes ongoing stories (a planetary revolt, a resource shortage, a machine uprising, pre-FTL ages, DLC chains) as situations: `common/situations/*.txt`, schema in `99_README_SITUATIONS.txt`. Starreach reads every definition into `src/model/starreach/tables/generated/situations.json` (extractor `scripts/starreach/tables_situations.py`) and runs them on one engine, `SITUATION` in `src/model/starreach/situations`. The files hold 92 definitions in 20 files (the plan's earlier count of 99 was wrong); `REPORT.md` section "Situations" lists each with file, line and status.

## Row schema

One row per definition, `SituationRow` in `tables/types.ts`.

| Field | Source in the file | Notes |
| --- | --- | --- |
| `id`, `key`, `file`, `line` | block name (`situation_energy_deficit` -> `situation-energy-deficit`) | |
| `status` | the extractor | `built`, the milestone that builds it, or `excluded` |
| `scope` | `revolt_situation`, `target_modifier`, target-scoped stage modifiers | `colony` or `country`; an inference, the README has no explicit scope key |
| `startValue`, `initialProgress` | `start_value`, `initial_progress` | default 0 |
| `bidirectional`, `permanent`, `sectionWeights` | `progress_direction`, `permanent`, `total_progress` | |
| `stages[]` | `stages` | `end` (0 for section-weight stages), `sectionWeight`, `onFirstEnter` ops, `effects` |
| `approaches[]` | `approach` | `isDefault`, `potential`, AI weight (`aiBase` plus `aiStageBonus` per `current_stage`), `effects` |
| `monthly` | `monthly_progress` | `base`, `terms[]` (`add`, `subtract` or `mult` of an amount or a named script value, with the named native checks that gate it), `native` when the whole value is computed in code |
| `potential`, `abortWhen` | `potential`, `abort_trigger` | compiled by the shared condition compiler |
| `monthlyEvents[]` | `on_monthly` `events` (weight 0) and `random_events` | listed, fired only through a handler |
| `onStart`, `onComplete`, `onFail`, `onAbort` | `on_start`, `on_progress_complete`, `on_fail`, `on_abort` | the closed op list below |

Stage, approach and monthly-term data is compiled only for built situations; for the others the extractor keeps structure, ending ops and events so the owning milestone compiles the rest when it builds the situation (its modifier keys then go through the usual `modifiers.py` map and `REPORT.md`). Effect rows carry a `target` flag: `target_modifier` and `triggered_target_modifier` apply to the colony the situation targets, `modifier` to the owner.

## Ops

Effects in the ending blocks are walked in file order, through scope blocks (`owner`, `target`, `hidden_effect`, `random_*`, `every_*`) and `if / else_if / else` (the `limit` becomes the op's `guard`; a limit the condition compiler cannot read becomes false and the op is skipped). The closed list:

| Op | File effect | Engine behavior |
| --- | --- | --- |
| `add-resource` | `add_resource` (with `mult = value:bailout_scaling_factor` -> `scaled`) | adds to the owner's stockpile up to its cap |
| `set-flag` | `set_situation_flag`, `set_timed_*_flag`, `set_carrier_flag` | pushes onto the situation's flags |
| `destroy` | `destroy_situation` | ends the situation through the caller's `destroy` handler |
| `start-situation` | `start_situation` | `SITUATION.start` for a row of the table |
| `add-modifier`, `spawn-event`, `scripted` | `add_modifier`, any `*_event`, scripted effects | the caller's handler by name first; otherwise `add-modifier` applies the static modifier row, `spawn-event` fires the compiled event, `scripted` has no effect |

Everything else is counted per situation and block under "Situation effects and progress terms without an op" in `REPORT.md` (built situations only).

## Engine

`SITUATION` (pure helpers over a row): `stageOf`, `stageStart`, `firstEnterStage`, `completeAt`, `advance` (adds the delta, tracks the peak and returns `running`, `complete` or `fail`; a permanent situation is clamped instead), `monthlyDelta` (base plus the terms whose native checks hold, or the native total), `available` (approaches whose `potential` holds), `best` (highest AI weight, first on a tie, only approaches with an effect or the default), `modifiers` (stage and approach effect rows for the scope), `run` (ops with guards, scale and handlers).

Native store: `state.situations = { active, records, nextId, applied, seen, fired, pulses, counters }`, `SITUATION.start`, `SITUATION.month` (registered after the shortages step) and `AI_SITUATIONS.step` (`ai/situations`). A native situation is dropped without effect when its `potential` stops holding, aborts through `abortWhen` and `onAbort`, enters stages (`onFirstEnter`), fires monthly events through handlers, and ends through `onComplete` or `onFail`; the record keeps the outcome. A modifier source "Situations" adds the active situations' owner-scope rows. The pack-I situations below use this store; shortages, revolts and the machine uprising keep their own records (tests, espionage and the outliner read them), and ride the engine through its helpers. `listing` returns the native store's rows for a panel; the outliner still lists shortages, revolts and uprisings from their own states.

## Built situations

| Situation | Domain | What comes from the engine | Native part |
| --- | --- | --- | --- |
| 8 deficits (`02_deficit_situations.txt`) | `SHORTAGES` | stages and their modifier rows, approaches and AI weights, the three monthly terms, `initial_progress`, bounds, `on_fail`, `on_abort` bailouts with their guards, `on_progress_complete` | the three terms' checks and the progress value (stockpile and net income), bankruptcy (`scripted` handler for `country_defaulted_in_situation_tooltip`, which also does what event `deficit.1x0` does), defaulted modifier |
| `situation_planetary_revolt` (`02_strategic_situations.txt:2`) | `REVOLTS` | stage ends, the -10 stability stage rows, `initial_progress`, bounds, `on_progress_complete` (the `unrest.4200` event runs the breakaway), `on_fail` destroy, the stage that first enters `unrest.4000` (joiner flagging) | monthly progress (inline script terms, `REVOLT_PROGRESS`), approach costs and per-soldier-job effects (`unrest.json` approaches), abort rules, cooldowns |
| `situation_machine_uprising` (`02_strategic_situations.txt:399`) | `ROBOTS` | stage ends, the job-output stage rows (-0.2, -0.5), `initial_progress` 20, base -2, bounds | the warning and start gate, the monthly value, cruelty, breakaway |

Mismatches with the files fixed by the port: shortages ran no `on_abort` on an abort trigger (the files pay the bailout under the guard `country_uses_food` or `country_uses_consumer_goods`, which is false whenever the trigger holds, so the result is unchanged; the guard is now the file's); the uprising stage table and its initial, base and complete constants were hand-copied in `tables_species_ext.py` and are now read from the situation row.

## Pack I (M26)

Nine rows run on the native store from model state; nine more keep their data and wait for the milestone that builds their start. Start rules live in `situations/starts` (`SITUATION_STARTS.month`, registered after the situations step) and read the `starts` table of `situations.json`: the weights and totals of the `on_colony_4_years_old`, `on_colony_5_years_old`, `on_colony_25_years_old` and `on_five_year_random_pulse_country` random lists in `00_on_actions.txt`, plus each start event's `trigger` compiled by the shared condition compiler.

| Situation | Start (file) | Target | Notes |
| --- | --- | --- | --- |
| `situation_mysterious_labyrinth` | `situation.5` at a colony's 4th or 5th year, weight 3 of 189/194 | colony | five stages, approaches with energy/unity upkeep, endings with random branches |
| `situation_living_snow` | `situation.150`, weight 6, desert (`dune`) colonies of non-gestalt empires | colony | stage modifier rows; approaches |
| `situation_geomagnetic_storm` | `situation.200` at the 25th year, weight 5 of 100, machine empires | colony | job-output rows for worker and specialist; drone percentages split 2.5 / 2.5 (no drone categories in the model) |
| `situation_gravity_well` | `situation.500` every 5 years, weight 25 of 2335, native check: an owned black hole system whose starbase is star fortress or larger with a `black-hole-observatory` (`situation_events.txt:816`), once per empire | the system | dark-flux and physics stage rows |
| `relentless_industrialists_situation` | `toxoids.1` yearly per colony with a coordinated fulfillment center under a relentless-industrialists civic: +1 (center 1) or +2 (center 2) pollution, -1 with the cleanup policy; at 30 the first time starts the situation, later turns the world into a tomb world | colony | the cleanup policy is not extracted yet, so the -1 branch never runs |
| `situation_toxic_knights` | `toxoids.7000`, origin `toxic-knights`, first month | none | monthly total includes `toxic_knight_job_number` (0: the questing policy's modifier is not modelled) |
| `situation_terravore_consume_planet` | decision `decision_lithoid_swarm_consume_world` (AI weight 5): a `hive-devouring-swarm` empire, a non-capital colony whose class is not its ideal class | colony | progress `1000 / (6 x planet size)` per month (`terravore_progress`) |
| `situation_breach_shroud` (M46) | event shroud.2750 once an empire with `tr_psionics_shroud_adopt` is psionic (`SHROUD_BREACH`) | none | base 5 a month, stages at 500/750/1000, two native checks for Psi Corps and Great Awakening; see [psionics.md](psionics.md) |
| `divination_locus`, `divination_visitors` (M46) | enclave.4100: bought from the shroudwalker enclave, 5/5 random, factor 0.2 for a type run in the last 20 years | none | base 2 (locus) a month with policy terms; see [galaxy-actors.md](galaxy-actors.md) |
| `mercenary_dividends` | when a mercenary enclave is founded (`enclave_effects.txt:49`); restarted by its own completion event | none (owner is the enclave) | monthly terms: hired by the patron (+1), hired by anyone else (+2), GalCom resolutions; the patron is the owner of the enclave's system; completion pays the patron one of `enclave.2000`..`2025` (32/32/32/2/2) as `add-monthly-resource`, tier-1 option |
| `fallen_empires_situation` | game start, one per fallen empire | none | its four monthly events compile; their triggers read fleet power and the empires' opinion, which are not predicates yet, so they stay inert |

Waiting on another milestone, data kept: `situation_stellarite_infested_star` and `situation_negative_mass` (M24: the stellarite espionage chain and the rogue moon project), `leviathan_celebration_opportunity` and `situation_tainted_voidspawn` (M24: the guardian-slain call and per-leviathan flags in `actors/guardians`), `situation_kaleidoscope` (M51), `shroudwalker_spy_network` and `mindwardens_dividends` (unscheduled: the insight reward events are not ported, and the mindwarden enclave cannot exist for AI empires). Origins: the doomsday countdown moved to M32 and is built there (`docs/starreach/apocalypse.md`) and the fear-of-the-dark chain to M24 (it needs the special system).

Engine additions for the pack (each op added once):

| Addition | Where | Behavior |
| --- | --- | --- |
| ops `abort`, `set-approach`, `remove-flag`, `add-progress`, `add-monthly-resource` | `SituationOpKind` | `abort` ends the situation through `onAbort`; `set-approach` (and the `locked` flag that blocks changes) comes from `set_situation_approach` / `set_situation_locked`; `add-monthly-resource` adds `value x net income` clamped to `min`/`max` once |
| op fields `group`, `branch`, `weight`, `target` | `SituationOpRow` | `random_list` branches: one branch per group is drawn from the shared RNG; `target` marks ops written inside a `target = {}` block (modifiers land on the colony) |
| `situation` condition context | `conditions` | leaves `situation-flag`, `situation-approach`, `situation-stage`, `has-situation`, `situation-progress` over an empire or colony scope, built by `situations/context` |
| approach `allow`, `aiWeight`, `resources`; stage `resources`; term `when`; row `effects`, `lostTarget` | `SituationRow` | `allow` filters choices; `resources` rows (`upkeep`, `produces` monthly, `cost` on choosing) scale by a native value when `multiplier` names one; `lostTarget` aborts a colony situation when the colony changes owner; `SITUATION.pick` weighs `aiWeight` by context |
| `events` table | `situations.json` | the events the pack reaches (220), compiled with the same op walker: `immediate`, the option with the highest AI chance whose trigger holds, `after`; spawned events fire up to depth 8 |
| `modifiers` table | `situations.json` | the 47 static modifiers the ops name; `add-modifier` records an `applied` entry (owner, colony target, expiry) that the "Situations" modifier source adds |

Deviations of the pack: the `is_ai = no` pre-trigger is dropped (every empire is AI here); `fire_only_once` is per colony; a start rolls `weight x multiplier / total` against the whole list (events whose trigger fails are not removed from the list's total); colony age is the day the situation ledger first saw the colony (`state.situations.seen`), up to one month late; drone categories, `random_list` branch modifiers, the celebration parade city and country-wide resource multipliers (mapped to the matching job output) are simplified.

## Machine Age I (M40)

Eight rows of `08_machine_age_situations.txt` are built through the generic M26 route (`M26_STATUS` in `tables_situations_m26.py`): `situation_cyberization` (806), `_hive` (1163), `situation_cybernetic_creed_cyberization` (2), `situation_digitization` (1543), `situation_transformation` (1779), `situation_synthetic_fertility_digitization` (339), `situation_synthetic_fertility_synthesization` (500) and `situation_nanotech_consume_planet` (2001, colony scope; its progress is `terravore_progress`, the terravore native). Two more rows are M41 (see [crises.md](crises.md)): `situation_paperclips` (1459, country scope, started by `PAPERCLIPS` for empires with the Obsessional Directive civic; the generic engine runs its 119-month countdown and `PAPERCLIPS.month` settles the quota) and `situation_synth_queen_doomclock` (608; the queen is an actor with no species or government, so `SYNTH_QUEEN` reads the row's stage ends and monthly base instead of starting it). `situation_synth_queen_player_facing` (712) is excluded: it is started for human players only.

Engine additions: condition op `owns-building` (`any_owned_colony` / `any_owned_planet` with `has_active_building`; `EmpireContext.ownedBuildings`), `has-tradition` for `has_active_tradition tr_X_situation` (the suffix is the situation-scoped flavour of the same adoption), and modelled country flags (`MODELLED_FLAGS` in `triggers.py`: `augmentation_center_available`, `identity_complex_available`, the five `cybernetic_creed_*` flags, `origin_synthetic_fertility_synths`) read as `has-flag` and written by two new ops, `set-country-flag` and `remove-country-flag`, which write the `FLAGS` ledger. The situation empire context now carries traditions, techs, perks, policy flags and the flag ledger. The `*_ongoing` pause flags that the batch pop-conversion events raise are not emitted (`PAUSE_FLAGS` in `tables_situations.py`).

`MACHINE_AGE` (`situations/machine-age`, monthly, regular and gestalt empires, not actors):

| Rule | Value and source |
| --- | --- |
| Cyberization starts when `cybernetics-adopt` is held | `traditions/01_cybernetics.txt:56-70` (`on_enabled` fires `cyber.1`, `machine_age.100` for the creed origin; `cyber.1` starts the hive row for hive empires, `events/machine_age_situation_events_1.txt:14-36`); machine empires skip it |
| Digitization starts when `synthetics-adopt` is held | `traditions/01_synthetics.txt:40-55`; for the synthetic fertility origin the adoption aborts the fertility digitization and starts the synthesization (`events/origin_events_machine_age.txt:1737-1830`, `machine_age.3125`) |
| Transformation starts with perk `synthetic-age` | `events/machine_age_situation_events_3.txt:9-20` |
| Fertility digitization starts with the origin (progress 300, 15 a month, 6000 to finish) | `origin_events_machine_age.txt:1557-1575` (`machine_age.3100`), `08_machine_age_situations.txt:339-360` |
| Nanotech consume: tradition `nanotech-3`, roll 1/48 a month, non-capital world of a class other than the ideal class | `decisions/12_machine_age_decisions.txt:160-235` (AI weight 5); the roll and the world pick mirror the terravore start (`DEVOUR_MONTHLY_CHANCE` 1/48, deviation) |
| Completion of a cyberization converts every convertible species to its cyborg form, digitization and fertility digitization to synths | `cyber.2` and `synth.2` final conversion (`machine_age_situation_events_1.txt:1913`, `_2.txt`), through `ROBOTS.convertAll` (the M9 ten-year conversion, `speciesConversionYears`) |
| Completion of the nanotech situation turns the world into a `nanotech` world | `events/colony_events_1.txt:4655` (`change_pc = pc_nanotech`, `planet_classes/00_planet_classes.txt:1030`) through `WORLDS.changeClass` |
| Surrogate: the synthetic fertility empire gets a synthetic child of the founder species with 3 pops on the capital when `robotic-workers` is known | `origin_events_machine_age.txt:1604-1640` (`machine_age.3110`, `count = 3`) |
| Augmentation center is queued when a cyberization is at 250 progress or more and no center or bazaar is owned | the file stalls the progress there (`08_machine_age_situations.txt:975-1004`: `mult = 0` while `situation_progress >= 250` without a center); the AI step is ours (the colony-type building lists never name it) |
| Identity complex is queued once `identity_complex_available` is set (empire limit 1); nanolab level 1 up to 3 in the empire once `nanotech-adopt` is held | `buildings/20_machine_age_buildings.txt:2369`, `2426`; the cap of 3 is ours (planet limit is 6) |

Deviations: the batch pop events `cyber.3`, `cyber.4`, `cyber.6`, `cyber.9`, `synth.3` (their `check_variable_arithmetic` triggers are not read) run natively each month in `MACHINE_AGE_CONVERSION.month`, with the final sweeps at completion in place of `cyber.20`/`cyber.21` (the situation is no longer active when the delayed events would run); the `cyberization_standards` policy is the country flags `cyberization-standards-full/-limited`; leaders, armies and ships carry no species, `change_dominant_species` is not modelled (lineage is `SPECIES.root`), creed traits are absent; the stage story events compile only where their triggers read (`cyber.105` option effects, `cyber.305` policy cooldowns, `cyber.2004` and the creed flavour events lose their variable effects); the fertility digitization and the dead-identity variables (`num_dead_identities`, old towns, biological enclaves) are not built, so completion kills the pathogenic pops and converts nobody; the tradition trees stay perk-gated (`PERK_FLAGS`), so completing a situation sets no tradition flag; the AI approach rows are the file's `ai_weight` bases.

## Deviations

- Difficulty terms (`civilian_difficulty`, `cadet_difficulty`) apply to non-AI countries only and are dropped.
- `AI_SITUATIONS` and `AI_SHORTAGES` pick the highest weight with ties to the first approach (`SITUATION.best`), not `CHOICE.best`: the rows carry `aiBase` plus per-stage bonuses (`current_stage` modifiers), not the `Weight` shape `CHOICE.best` takes, and the shortage AI's tie rule (first approach in file order) is kept.
- Section-weight situations (`situation_nomad_economy`, `situation_spirit_cultivation`) keep their weights as data; their scriptable total is read by the milestone that builds them. `evolutionary_predators_situation` has one stage without an `end` (completion 0).
- Monthly events draw from the shared RNG only when a handler exists for them, so no built situation's random stream changed.
- Scope is inferred (see the schema).

## Status of every definition

Counts by status (from `REPORT.md`): built 19 before M23's rows (8 deficits, planetary revolt, machine uprising, pack I's 9); M23 built 5 (pre-FTL progress, observation insight, plague, singularity, new world order; their progress runs in the natives domain, see [natives.md](natives.md)) and 2 left (last gift and Fear of the Dark terraforming, origin chains, M20c); pack I's other 9 wait on M24 (4), M51 (1), unscheduled (2); M46 built `situation_breach_shroud`, `divination_locus` and `divination_visitors`; M36 4 (biogenesis); M38 6 (nomads); M39 4 (grand archive, built by M39b: voidworm plague, country marker, sabotage, frenzied; the plague's AI-only +3 term is kept through `AI_ONLY_TERMS`); M40 8 and M41 2 built (machine age; M41: synth queen doomclock and paperclips; the player-facing queen row is excluded, which makes excluded 9); M42 12 (paragon; 9 Skrand situations built, the 3 origin ones wait on the Legendary Leader origin chain); M43 4 (infernal; built as rows, only the red giant situation is started at runtime, see infernals.md); M45 2 (unplugged, extreme frontiers); M46 6 (shroud and the origin situation); excluded 8 (Astral Planes 4, Cosmic Storms 2, Force of Will 2) before that. The extractor assigns a milestone by file with a small override table (`FILE_MILESTONES`, `KEY_MILESTONES` in `tables_situations.py`).

Tests: `src/test/starreach/situations.smoke.test.ts` (row schema and statuses, engine helpers over a fixture row, native store lifecycle, ops, approach validation), plus the existing `shortages`, `revolts` and `robots` smoke tests.


## M45

`situation_toxify_world` and `situation_unplugged_identity` are built; see `extreme-frontiers.md` and `unplugged.md`.
