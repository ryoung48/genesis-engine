# Archaeology sites and story effects (DP78, M29)

Tables: `scripts/starreach/tables_archaeology.py` into `tables/generated/archaeology.json` (sites, placements, constants); effect compiler `scripts/starreach/story_effects.py`. Names are ours; mechanics and numbers come from 4.6.2.

## Sites

124 sites in `common/archaeological_site_types`; 108 are extracted. The 16 excluded belong to `09_astral_planes`, `10_cosmic_storms` and `15_forceofwill` (scope decision of 2026-12-16). Each row: `id`, `spawn` (`survey` for 40 sites with a spawn weight, `scripted` for 68 created by other chains), `weight` (the file's `random` / `ai_weight` predicates compiled against the planet), `maxInstances`, and `stages` with `difficultyMin/Max`, `immediate` ops and `options` (weight and ops).

## Generating chapters

Eligible survey bodies draw a site with weight 5 against 400 empty. Discovery modifiers scale the site weight. A find in the previous 1,800 days reduces that weight to one fifth. The resulting neutral probabilities are 5/405 and 1/401. Only random creation checks instance caps.

Survey weights select a length and limited reward source together. Forced placements sample lengths from scripted sites with enough room for required mechanical steps. Each chapter draws a difficulty interval from eligible entries matching its position and previous difficulty, relaxing those conditions when the pool lacks variety. The draw stays within its cohort. Ordinary chapter rewards can come from another compatible entry. Placement-specific effects and the final reward stay attached to their source. Generated draws are saved with the job.

Each phase requires 90 workdays at base speed. Add excavation skill, scientist level and clues to a d10 and subtract difficulty. Scores through 5 give 10 XP. Scores 6 to 10 give one clue and 25 XP. Scores 11 to 13 give two clues and 40 XP. A score of 14 or more pays 75 XP and resolves a chapter. Clues reset between chapters. See [coverage](discovery-coverage.md) for exceptions.

## Story ops (`STORY_EFFECTS`)

`artifacts`, `resource`, `income` (through `GRANTS`), `modifier` (country modifiers via `EVENT_MODIFIERS`), `tech` and `random-tech` (banked progress via `RESEARCH.bank`; fallback income 72 x progress as in `add_tech_option_or_research_effect`, `00_scripted_effects.txt:4907`), `relic` (`RELIC.grant`), `site`, `flag`, `deposit`, `random`, `pick` (follow-up event options, weighted by `ai_chance`), `if`. `project` starts the story project chain of that id at the empire's home (`EVENT_PROJECTS.startStory`, location `capital_scope` in the files); `experience` awards the assigned scientist on staffed discoveries and uses the highest-level scientist for other effects.

## Ancient Relics projects (M29b)

`archaeology.json` `projects`: the 21 `special_project` blocks of `00_projects_ancient_relics.txt` as story project rows (`story: true`, days or cost from the file, `steps` = success events compiled with `story_effects.compile_event`). The templates (`ARCHAEOLOGY.projectTemplates`) give each step the same option and reward shape as a site stage, so the chain engine, the scientist assignment and the research rate (`EVENT_PROJECTS.rate`) are unchanged. A project with two `on_success` events yields two steps; events guarded by sibling `if` limits are alternatives of flag state the model lacks, so only the first is kept (deviation).

Starts built: `baol-colony-1..3` and `the-last-baol` (Baol dig sites), `destroy-sentinels` (sentinels site), `ferrophage-cure` (final stage of the planetary mechanocalibrator site, which the files reach through the dialogue events ancrel.2057 to 2063; the project start is attached to the stage), the seven `*-secrets` projects and `vultaum-secrets-2` (artifact action rows `irassian-research`, `yuht-research`, `vultaum-research`, `cybrex-research`, `baol-research`, `zroni-research`, `league-research`, 750 minor artifacts each). Starts not built (their enabling events fire from anomaly categories, on_actions or leviathan systems that do not exist here): `rubricator-spacecraft`, `secret-tomb`, `replicate-the-evermore` (reachable only after secret-tomb), `repurpose-the-evermore`, `herald-repair`, `reanimate-shard-dragon`, `shard-destroyed-by-non-default-empire`; their rows and templates exist and resolve if a chain is planted.

## Precursor intros (M29b)

`ancient_relics_initializers` and `zroni_legacy_initializers` are now special-system sources (groups `ancient-relics`, `zroni`): `relic-system-1`, `relic-system-4` (omnirelic site), `mechanocalibrator` are placed by the M24 machinery; `rubricator` has `usage_odds 0` and `last-baol`, `zroni-legacy-*` are script-placed, so they stay out. The engine assigns the precursor star flags (`precursor_zroni_1`, `precursor_baol_1`) at galaxy generation with no data file; `RelicsState.precursors` replaces that: one system per precursor, unowned, not a special template and at least 4 jumps (`guardianSystemMinJumps`) from every home, drawn from the seed at generation. The first regular empire to survey it fires the intro (`ancrel.1` Zroni, `ancrel.2000` Baol, compiled into `archaeology.json` `precursors`): the `zroni-digsite-1` / `grunur-digsite-1` chain on a rocky body, the `zroni_intro` / `baol_intro` flag, the story research tech draw and the engineering income. Deviations: the files roll the intro among six precursors at 35 and 15 against 100 nothing and exclude AI empires (`is_ai = no`); here the flagged system fires it with certainty for any regular empire. Vultaum, Yuht, First League, Irassian and Cybrex are chains of 9 to 11 anomaly categories and about 60 `precursor.N` events; they are not built, so their `*_world_found` flags are never raised (the research artifact rows stay hidden unless a flag is set). Inetian and Adakkaria belong to Cosmic Storms (out of scope).

## Origin chains (M29b)

`originSites` rows (`origin.1199`, `origin.4000`) create the first site at generation for the empire whose origin matches: shoulders of giants gets `site-ex-gravitas` on a rocky non-capital body of its home system (the files pick a moon of the capital or a non-colonizable planet; the follow-ups `site-something-waiting`, `buried-deep` and the rest are home-system `place: "system"` sites, now reachable); payback gets `payback-digsite` on the capital. Remnants: `pc_relic` home class, the `archaeostudies` start tech and the faculty building come out of the origin extraction now that the tech and the building exist; the colonial-remains colony chain is not built.

## Flags and has-relic (M29b)

`has-relic` (`EmpireContext.relics`) and `has-flag` (`EmpireContext.flags`, the `FLAGS` ledger) are predicates. `triggers.MODELLED_FLAGS` lists the country flags the story ops raise and conditions read back (`city_of_bones_completed`, `oracle_completed`, `relic_last_baol_activated`, `artifact_yuht_research_completed`, the `*_world_found`, `*_research_started` and `*_intro` flags); other `has_country_flag` checks stay false as before. `has_relic` is live in 23 technology potentials and weight modifiers (`r_pox_sample`, `r_zro_crystal`). The megastructure `possible` uses (`r_contingency_core`, `r_the_lost_patron`) and the edict uses are not wired: those tables belong to later milestones.

## Archaeotech (M29b)

`tech_arcane_deciphering`, `tech_archaeostudies` and `tech_archaeo_pk_devolving_beam` are in the tree (`00_ancient_relics_tech.txt`, category `archaeostudies`, `has_ancrel` read as true); `archaeostudies-faculty` and `archaeo-refinery` are buildings. The other archaeo techs have no modelled effect (their weapons, armour, scrambler, rampart and overcharger are ship components and starbase rows that the ship tables do not take) and are pruned with a reason in `REPORT.md`; the `*-secrets` techs carry no effect in the files.

## Deviations and gaps

- Planet-scope modifiers, fleet/species/pop creation and vivarium effects are reported unmapped and skipped.
- Contingency flags (`built_dyson_sphere_contingency`, `_swarm`, `built_think_tank_contingency`) are derived: the empire holds `contingency-core` and has two completed sites of the family (the files set them when a second one finishes).
- The six legacy hand-written archaeology templates remain in `event-templates.json` but are no longer used at runtime.
- Story compile depth is 4 events (`MAX_DEPTH`); `IF` / `ELSE` / `LIMIT` in capitals compile like the lowercase forms.
- Not built: archaeotech weapon components and the starbase rampart and overcharger rows, the three Baol life-seed decisions (they create the nu-Baol species and pop groups), the five anomaly-category precursors, the project starts listed above, the `has_relic` potentials of megastructures and edicts, 4 relic grants in the precursor and crisis events.
