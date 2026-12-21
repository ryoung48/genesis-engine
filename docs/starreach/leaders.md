# Leader traits (M49)

Source: `common/traits/*.txt` leader traits (Stellaris 4.6.2), `common/defines/00_defines.txt`, `events/paragon_events_2.txt`, `common/script_values/01_script_values_paragon.txt`. Extractor: `scripts/starreach/tables_leader_traits.py` (rows, gates, effect groups) and `tables_leaders_blocks.py` (modifier blocks); output `leader-traits.json` (319 rows) and the constants in `leader-classes.json`. Runtime: `src/model/starreach/leaders/{gates,progression,negatives,effects,pool}`.

## Rows kept

| Tier | Rows | Notes |
| --- | --- | --- |
| basic | 44 | tier 1 and its `_2`/`_3` upgrade rows |
| veteran | 165 | Paragon veteran traits; each needs its subclass (`leader_potential_add = has_trait subclass_...`) |
| negative | 67 | `leader_trait_type = negative`; tier-2 rows replace tier 1 |
| subclass | 12 | 4 per class (`20_leader_subclasses.txt`); built here because the veteran rows are inert without one |
| destiny | 26 | `leader_trait_type = destiny` with a mapped modifier and a `selectable_weight` (M42); 5 carry `ethic_destiny_trait = yes` (`000_documentation_leader_traits.txt:30`) |

Rows with no `selectable_weight` (142, granted by events, origins or civics), destiny rows without a mapped modifier or `selectable_weight` (47, event- or origin-granted), Willpower, Astral Planes and Cosmic Storms rows, and rows whose modifiers are all unmapped (163) are excluded, each with its reason in `REPORT.md`. Envoy, delegate and ambassador class traits are excluded with the unmodelled class.

## Gates

`potential` is a predicate compiled by the shared trigger compiler with leader leaves (`leader-trait`, `empire-leader-trait`, `leader-ethic`, `leader-class`, `leader-assigned`, `leader-ruler`, `leader-councilor`, `leader-heir`, `leader-pool`, `leader-level`). Technology `prerequisites` (including `OR` groups) fold into the same predicate. Scripted triggers are followed transitively. `LEADER_GATES` evaluates it for a candidate (`pool` true, no assignment) or a roster leader.

## Offers

`PROGRESSION.makeOffer` runs on every level-up: upgrades (rows whose `replaces` the leader holds, `potential` true) plus rows of the open tier, `choices` sampled by weight (3 plus `leader-trait-options`). Open tier: basic while fewer than `MAX_BASIC_TRAITS` (2), then at level `LEADER_SUBCLASS_CHOICE_LEVEL` (4) the subclass (every class subclass is offered, best weight first), then at level `LEADER_DESTINY_CHOICE_LEVEL` (8, `00_defines.txt:835`) one destiny trait, then veteran while fewer than `MAX_VETERAN_TRAITS` (3). The destiny offer holds `NUM_DESTINY_TRAIT_OPTIONS` (3, `00_defines.txt:698`) rows, one an ethic destiny row when any is open (`PROGRESSION.destinyOffer`). See [paragons.md](paragons.md) for the renowned and legendary leaders. Choosing a trait removes the traits it replaces. Weights are the file's `selectable_weight` terms (`@class_trait_weight` 50, `@subclass_trait_weight` 200, job/subclass multipliers); subclass rows use `ai_weight`.

Deviation (engine-only): upgrade rows have no `selectable_weight` of their own in the files, so each inherits its root trait's weight (tier-2 negatives carry `@tier2_negative_trait_weight` 500 in the files).

## Negative traits

Constants come from the files (`leader-classes.json`):

| Constant | Value | Source |
| --- | --- | --- |
| pending negative traits at hire | 0..4 with weights 1/4/20/55/20 (Paragon); minus 1 if the leader already holds a negative trait | `paragon_events_2.txt` event `paragon_2.2200` |
| yearly chance when eligible | 2 % per eligibility point, capped at 10 % | `05_scripted_variables_paragon.txt` `@negative_trait_yearly_chance_when_eligible`, `_max` |
| eligibility | ((floor(4 age / lifespan) + level + pending - 8) / 2 - negative tiers held) x 2 | `leader_eligible_for_negative_trait`, `01_script_values_paragon.txt` |
| pending bonus | `leader-negative-traits` (`negative_traits_leader`, `negative_traits_country`, `negative_leader_traits_species`) | same file |

`NEGATIVES.yearly` runs on the year boundary (`day % 360`); on success a weighted negative trait is added (tier-2 replaces its tier 1) and one pending is spent. Deviations: the game delays the trait up to 358 days through `paragon_2.1021`, we add it at once; immortals and the `immune_to_negative_traits` flag are not modelled; species and country pending bonuses read the empire modifier.

## Effects

`self_modifier` and `council` groups follow the leader; commander `fleet_modifier`/`modifier`/`army_modifier`, scientist `modifier` (the science ship: survey, anomaly speed and chance, hull, speed), `planet_modifier`/`sector_modifier` of any governor, and `triggered_*` blocks (with `potential` and `mult`) are evaluated by `LEADER_GATES.resolve`. A governor's `planet` group applies to the sector capital, its `sector` group to the other colonies of the sector. `leader-skill-add` adds to the level used by each effect (empire value plus the leader's own).

## Keys mapped

`leader_skill_add` -> `leader-skill-add` (effects), `scientist_exp_gain` -> `leader-xp:scientist` (`LEADERS.grant`), `negative_traits_leader`, `negative_traits_country`, `negative_leader_traits_species` -> `leader-negative-traits` (`NEGATIVES`), `leaders_cost_mult` -> `leader-cost` (recruit price), `leader_commanders|officials|scientists_<resource>_upkeep_add|produces_add` -> `leader-resource:<resource>` (`LEADERS.refreshUpkeep`, leader upkeep stock), plus existing-consumer keys: `armies_cost_mult`, `intel_gain_speed`, `diplo_weight_naval_mult`, `diplo_weight_technology_mult`, `planet_researchers_produces_mult`, `planet_metallurgists_alloys_produces_mult`, `planet_artisans_consumer_goods_produces_mult`, `planet_miners_produces_mult`.

Unmapped, with the consumer milestone: ship evasion/orbit/hyperlane/sensor/starting experience (ship stat milestones), archaeology clues and artifacts (M23), waystations (M18), deposit blockers and survey chances (M50), tech category draw chances (M53 audit), army morale (military), `starbase_outpost_cost_mult` (M21), `monthly_loyalty_from_subjects`, `country_starbase_influence_cost_mult` (M51), amenities `no_happiness` (stability), `councilor_skill_add` (needs a council skill read), `leader_species_weight_mult` and `commander_skill_add` (no consumer: leaders have no species; no row uses the latter).

## Node leaders (M30)

`Leader.isNode` marks the four gestalt node leaders (growth, cognitive, legion, regulatory). They are created and restored by `COUNCIL_NODES` (see [politics.md](politics.md), Gestalt node leaders), are immortal (`LEADERS.bury` skips them), take no recruit or upkeep cost, do not count against the class capacity and cannot be dismissed, released or made ruler. `LEADERS.grant` adds `councilor-xp` and `councilor-xp:<position>` to the experience bonus of any leader seated in a council position.

## Experience per level

Level n to n + 1 needs the sum over k = 1..n of `LEADER_EXPERIENCE_REQUIREMENT_BASE_VALUE` 100 + `LEADER_EXPERIENCE_REQUIREMENT_SCALE_VALUE` 300 x k: 400, 1100, 2100, 3400, 5000, 6900, 9100, 11600, 14400 (`PROGRESSION.XP_THRESHOLDS` holds the running totals). Twelve observer saves agree: the game restarts experience at each level and no leader is above these limits. The comment `{ 200 475 825 1250 }` beside `LEADER_SKILL_LEVEL_START` is outdated.
