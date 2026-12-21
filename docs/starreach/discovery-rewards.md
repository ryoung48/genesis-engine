# Discovery reward extraction | Stellaris 4.6.2 (9281)

[Resolution table](discovery-rewards.csv) · [Generation plan](../../plans/starreach-discoveries.md) · [Extractor](../../scripts/starreach/extract_discovery_rewards.py)

## Implications for procedural generation

Use chapter position, difficulty and eligibility together. Draw a complete compatible bundle per chapter. Keep artifact payouts coupled to their effects, roll damage separately where specified, and keep unlocks tied to their prerequisites. Never feed the source sequence or story text to a generated dig.

The first scan found 13 survey finales with a direct artifact helper. Following nested branches finds 16 with an artifact path, including two ship rewards paired with artifacts and a choice between 10 and 20. Neither the 16 entries nor the 2 ship entries are a percentage chance per dig. In this snapshot no ordinary survey finale directly grants a relic. Keep precursor and other special relics outside the generic survey reward pool.

### Verified conditional mechanics

| Resolution key | Mechanical outcome | How to use it |
|---|---|---|
| aianom.1 through .5 | Income tier weights 9, 6, 3, 1 out of 19 | Select a resource first. The tier is independent of the resource type. See DP5 for caps. |
| aianom.6 through .10 | Deposit amounts 2, 3, 4 with weights 6, 3, 1 out of 10 | Apply one deposit after selecting its type. |
| ancrel.9291 | Three equally weighted branches each grant the ship and small artifacts. The repair project occurs with probability 19/20. | One ship. Damage helper weights are 5 intact, 25 herald_75, 50 herald_50, 20 herald_25. Do not roll three ships or three independent artifact payouts. |
| fedev.9461 | Three equal variants all create the ship and grant small artifacts. The resolution opens a project. | Keep this bundle separate from the other ship's damage distribution. |
| ancrel.9126 | One of three equally weighted branches adds a negative scientist trait. | Treat as risk, not a bonus for a leader. |
| ancrel.15003 | One option pays 20 minor artifacts, another pays 10. | The amounts are known. No universal 50/50 split follows from two options. |
| ancrel.6020 | 2,500, 3,750 or 5,000 artifacts with probability 1/3 each. | Use the great helper, absent from the old compiler. |
| ancrel.11015 | A follow-up can destroy a system and trigger crisis.2046. | Do not put the contingency relic into this dig's payout bundle. |

Sources under the install include common/scripted_effects/archaeology_event_effects.txt, events/anomaly_events_AI.txt and the event files indexed in each CSV row. All probabilities below are **conditional on the selected event executing**, with Ancient Relics enabled. Controller, content, target, category roll and prior uniqueness claims determine how often that happens.

## Coverage by role

Cells show **all paths / any path** as counts of entries. For example 15/16 under Artifacts means 15 entries have an artifact operation in every modeled branch and 16 have it in at least one branch. The denominator for all entries is the separate Entries column. Columns overlap. Empty branches, negative effects and rewards to third parties are possible. Counts are structural, not observed save frequencies.

### Chapter position

| Group | Entries | Income | Resources | Artifacts | Relic | Collection | Deposit | Technology | Modifier | Leader |
|---|---|---|---|---|---|---|---|---|---|---|
| survey first | 40 | 6/7 | 0/1 | 34/34 | 0/0 | 0/0 | 0/0 | 0/1 | 0/0 | 0/0 |
| survey middle | 62 | 9/11 | 0/2 | 48/48 | 0/0 | 1/1 | 0/0 | 0/3 | 0/0 | 0/1 |
| survey last | 40 | 7/30 | 1/11 | 15/16 | 0/0 | 6/9 | 2/3 | 0/26 | 4/11 | 0/1 |
| scripted first | 68 | 18/18 | 1/2 | 43/43 | 0/0 | 1/1 | 0/0 | 0/0 | 2/2 | 0/0 |
| scripted middle | 130 | 42/44 | 1/3 | 79/79 | 0/0 | 0/1 | 0/0 | 1/2 | 4/4 | 0/1 |
| scripted last | 68 | 16/30 | 2/12 | 37/38 | 6/6 | 2/4 | 1/10 | 3/14 | 2/13 | 0/3 |
| excluded first | 16 | 3/3 | 0/0 | 12/12 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 |
| excluded middle | 38 | 11/12 | 3/4 | 22/23 | 0/0 | 0/0 | 0/0 | 0/1 | 1/1 | 0/1 |
| excluded last | 16 | 5/10 | 0/1 | 6/6 | 1/1 | 1/1 | 0/0 | 0/7 | 0/0 | 0/1 |

| Group | Entries | Ship | Population | World | Project | Discovery | Progress | Diplomacy | System | Army | Loss |
|---|---|---|---|---|---|---|---|---|---|---|---|
| survey first | 40 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 |
| survey middle | 62 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/3 | 0/0 | 0/0 | 0/0 | 0/0 |
| survey last | 40 | 2/2 | 0/0 | 0/0 | 1/2 | 0/2 | 0/8 | 0/0 | 0/0 | 0/0 | 0/2 |
| scripted first | 68 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/5 | 0/0 | 0/0 | 0/0 | 1/1 |
| scripted middle | 130 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/7 | 0/0 | 0/0 | 0/0 | 3/3 |
| scripted last | 68 | 0/2 | 2/4 | 0/6 | 4/12 | 0/5 | 0/8 | 0/1 | 0/2 | 0/1 | 2/9 |
| excluded first | 16 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 |
| excluded middle | 38 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/2 | 0/0 | 0/0 | 0/0 | 0/1 |
| excluded last | 16 | 0/0 | 0/1 | 0/0 | 2/2 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/1 |

### Anomaly difficulty

| Group | Entries | Income | Resources | Artifacts | Relic | Collection | Deposit | Technology | Modifier | Leader |
|---|---|---|---|---|---|---|---|---|---|---|
| Level 1 | 68 | 16/20 | 2/4 | 1/2 | 0/0 | 8/13 | 23/29 | 0/2 | 23/26 | 2/3 |
| Level 2 | 72 | 20/32 | 0/9 | 0/1 | 0/0 | 8/11 | 26/33 | 0/6 | 12/21 | 4/5 |
| Level 3 | 89 | 23/44 | 0/10 | 2/3 | 0/0 | 3/5 | 23/34 | 0/5 | 14/23 | 4/16 |
| Level 4 | 42 | 13/22 | 0/1 | 0/0 | 0/0 | 3/4 | 10/14 | 0/1 | 4/5 | 0/3 |
| Level 5 | 35 | 7/16 | 2/5 | 0/0 | 0/0 | 1/1 | 10/16 | 1/6 | 1/3 | 2/3 |
| Level 6 | 35 | 9/16 | 1/1 | 1/1 | 0/0 | 0/0 | 9/10 | 0/3 | 2/4 | 1/4 |
| Level 7 | 8 | 1/2 | 1/1 | 0/0 | 0/0 | 2/2 | 3/3 | 2/3 | 2/3 | 0/0 |
| Level 8 | 45 | 4/6 | 0/2 | 3/3 | 3/3 | 0/0 | 1/1 | 0/0 | 0/0 | 0/0 |
| Level 9 | 0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 |
| Level 10 | 12 | 2/2 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/1 | 0/0 |

| Group | Entries | Ship | Population | World | Project | Discovery | Progress | Diplomacy | System | Army | Loss |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Level 1 | 68 | 0/0 | 1/1 | 1/2 | 0/7 | 1/1 | 1/5 | 0/0 | 0/0 | 0/0 | 10/25 |
| Level 2 | 72 | 0/2 | 0/2 | 1/1 | 3/14 | 2/4 | 0/10 | 0/0 | 0/1 | 0/0 | 11/32 |
| Level 3 | 89 | 0/2 | 0/3 | 0/2 | 4/21 | 0/1 | 0/7 | 0/0 | 0/0 | 0/0 | 11/23 |
| Level 4 | 42 | 0/1 | 3/4 | 0/0 | 7/19 | 0/0 | 0/2 | 0/0 | 0/1 | 0/0 | 1/10 |
| Level 5 | 35 | 0/0 | 0/0 | 0/1 | 4/12 | 1/1 | 0/3 | 0/0 | 0/0 | 0/0 | 2/13 |
| Level 6 | 35 | 0/0 | 0/0 | 0/0 | 14/20 | 2/2 | 0/2 | 0/0 | 0/0 | 0/0 | 2/10 |
| Level 7 | 8 | 0/1 | 0/1 | 0/1 | 1/2 | 0/0 | 0/0 | 0/0 | 0/1 | 0/0 | 3/3 |
| Level 8 | 45 | 0/1 | 0/0 | 0/0 | 37/38 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 1/1 |
| Level 9 | 0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 |
| Level 10 | 12 | 0/0 | 0/0 | 0/0 | 9/9 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 |

## Survey dig finales

These are lookup keys for inspecting calibration inputs. Keep final payouts separate from opening and interior distributions. A blank cap means no explicit max_instances in that definition. Site caps apply to random placement. An absent cap is not proof of repeatability when other gates exist. Each amount after @ gives the conditional chance of seeing that amount, not a multiplier. A range indicates unresolved predicates or choices.

| Event | Difficulty | Random cap | Artifact amount @ chance | Other possible effects |
|---|---|---|---|---|
| ancrel.15003 | 3 |  | 10 @ 0..1; 20 @ 0..1 |  |
| arcsite.1020 | 2 | 1 |  | Technology 0..1, Modifier 0..1 |
| arcsite.2040 | min=5 max=7 | 1 |  | Income 1, Modifier 1, Progress 0..1 |
| arcsite.3045 | 6 |  | 150 @ 1/3; 250 @ 1/3; 50 @ 1/3 | Income 1 |
| ancrel.6020 | 4 |  | 2500 @ 1/3; 3750 @ 1/3; 5000 @ 1/3 | Income 0..1, Technology 0..1 |
| ancrel.6215 | 4 |  | 300 @ 1/3; 400 @ 1/3; 500 @ 1/3 | Income 0..1, Resources 1, Technology 0..1 |
| ancrel.6260 | 5 |  | 300 @ 1/3; 400 @ 1/3; 500 @ 1/3 | Income 1, Technology 0..1 |
| ancrel.6350 | 7 |  | 1000 @ 1/3; 1500 @ 1/3; 750 @ 1/3 | Income 0..1, Technology 0..1 |
| ancrel.9005 | 4 |  |  | Income 0..2/3, Resources 1/3, Collection 1/3, Technology 0..2/3 |
| ancrel.9040 | 3 |  |  | Income 1 |
| ancrel.9051 | 5 |  |  | Income 1/3..1, Resources 1/3, Technology 0..1 |
| ancrel.9076 | 4 |  |  | Income 0..2/3, Resources 0..1/3, Collection 1/3, Technology 0..1, Progress 0..1/3 |
| ancrel.9101 | 5 |  |  | Income 0..5/9, Resources 0..4/9, Collection 1/9, Technology 0..1 |
| ancrel.9126 | 1 |  |  | Income 1/3..1, Technology 0..2/3, Leader 1/3 |
| ancrel.9146 | 5 |  |  | Income 0..2/3, Resources 0..1/3, Technology 0..1, Modifier 1/3 |
| ancrel.9176 | 7 |  |  | Resources 1/3, Modifier 2/3 |
| ancrel.9196 | 3 |  |  | Income 2/3, Collection 1, Modifier 1/3 |
| ancrel.9221 | 5 |  |  | Income 1/3..1, Technology 0..1 |
| ancrel.9251 | 2 |  |  | Income 2/3..1, Resources 1/3, Technology 0..1 |
| ancrel.9291 | 6 |  | 150 @ 1/3; 250 @ 1/3; 50 @ 1/3 | Modifier 19/20, Ship 1, Project 19/20 |
| ancrel.9316 | 3 |  |  | Income 2/3..1, Technology 0..1, Progress 0..2/3 |
| ancrel.9341 | 4 |  |  | Income 1/3..1, Technology 0..1 |
| ancrel.9366 | 4 |  |  | Income 1/3..2/3, Resources 1/3, Collection 1, Technology 0..1/3, Progress 0..1/3 |
| ancrel.9386 | 3 |  |  | Income 1/3..2/3, Resources 1/3, Technology 0..1/3 |
| ancrel.9411 | 4 |  |  | Income 0..1, Technology 0..1 |
| fedev.9440 | 2 |  |  | Modifier 1 |
| fedev.9461 | 4 |  | 150 @ 1/3; 250 @ 1/3; 50 @ 1/3 | Modifier 1, Ship 1, Project 1 |
| ancrel.103 | 3 | 1 | 300 @ 1/3; 400 @ 1/3; 500 @ 1/3 | Income 1/4, Technology 3/4..1 |
| ancrel.106 | 6 | 1 | 300 @ 1/3; 400 @ 1/3; 500 @ 1/3 | Income 1, Technology 0..1, Discovery 0..1 |
| ancrel.109 | 5 | 1 | 300 @ 1/3; 400 @ 1/3; 500 @ 1/3 | Income 1/4, Technology 3/4 |
| ancrel.2047 | 3 | 1 |  | Deposit 1, Technology 0..1 |
| ancrel.2043 | 2 | 1 | 300 @ 0..1/3; 400 @ 0..1/3; 500 @ 0..1/3 | Income 1, Collection 1, Progress 0..1 |
| ancrel.2072 | 2 | 1 |  | Income 0..1, Collection 1, Technology 0..1, Progress 0..1 |
| ancrel.7003 | 2 |  |  | Income 1/2, Technology 1/2 |
| ancrel.4047 | 3 | 1 | 1000 @ 1/3; 1500 @ 1/3; 750 @ 1/3 | Resources 0..1, Discovery 0..1 |
| ancrel.12015 | 5 |  | 1000 @ 1/3; 1500 @ 1/3; 750 @ 1/3 | Modifier 1 |
| ancrel.12040 | 6 |  | 1000 @ 1/3; 1500 @ 1/3; 750 @ 1/3 | Income 0..1, Collection 1, Deposit 0..1, Modifier 0..1, Progress 0..1, Loss 0..1 |
| strange_worlds.2015 | 4 | 1 |  | Income 0..1, Technology 0..1, Progress 0..1 |
| strange_worlds.2050 | 5 | 1 |  | Income 1, Deposit 1, Technology 0..1, Modifier 0..1, Loss 0..1 |
| infernals.2715 | 5 | 1 | 1000 @ 1/3; 1500 @ 1/3; 750 @ 1/3 | Collection 1 |

## Relic routes

The table lists immediate resolution effects, not downstream references. Filter the CSV by downstream_relic_ids for other leads. Names below are internal source keys. A deterministic grant within a gated opportunity does not make the item common. Check the actual beneficiary and ownership ledger before awarding.

| Cohort | Source key | Event | Relic @ chance |
|---|---|---|---|
| anomaly | VULTAUMAR | precursor.101 | r_reality_perforator @ 1 |
| anomaly | YUHTAAN | precursor.601 | r_cryo_core @ 1 |
| anomaly | IRASSIA | precursor.1601 | r_pox_sample @ 1 |
| scripted | site_debris_belt | arcsite.2520 | r_odryskan_crystal @ 1 |
| scripted | zroni_digsite_6 | ancrel.19 | r_zro_crystal @ 1 |
| scripted | omnirelic_site | ancrel.24 | r_omnicodex @ 1 |
| scripted | site_hunting_ground | ancrel.6070 | r_ancient_sword @ 1 |
| scripted | site_zarqlan | ancrel.6125 | r_severed_head @ 1 |
| scripted | site_minigalaxy_2 | ancrel.6185 | r_galaxy @ 1 |
| excluded | site_weathermanipulators_last_shelter | cstorms.193 | r_weather_manipulator @ 1 |

## How to read the data

- The 1,145 rows cover 406 success entries from 327 anomaly categories, 478 chapters across 124 sites and 261 separate spawn, creation, visibility and failed-roll hooks. Filter entry greater than zero for the 884 outcomes and chapters. Never pay failed-roll or visibility effects at chapter completion.
- The pool column uses the existing Starreach placement split. Excluded content stays separate. Outcome weights are raw base weights. The once columns are category and outcome restrictions from the anomaly definitions, including defaults from 99_README_ANOMALIES.txt. The CSV is not a replacement for spawn triggers or weight modifiers.
- The 19 family columns describe the chance of encountering at least one tracked operation, conditional on resolution. Blank means no matching operation found. 1 means all modeled paths. A fraction such as 1/3 is a fixed random branch calculation. A span such as 0..2/3 is the model envelope across unknown conditions. It is not a uniform distribution. The amounts and relic IDs use the same convention. Import fraction fields as text in spreadsheet tools.
- Income means monthly multipliers. Resources includes direct stock changes. Leader includes traits and XP. Ship includes designs, fleets and stations. Collection includes specimens and vivarium effects. Loss includes cleanup and removal operations, including clearing old deposits. These are effects, not necessarily positive rewards for the surveying empire.
- Fixed path examples are selected payloads from paths with no recorded condition. They can be alternatives. Read the detailed path report for the roll factors and targets. Do not sum leaf counts. Downstream columns list additional families or relics absent from the resolution pass. They exclude later repetitions of a family already present.
- The resolution pass follows immediate events, options, after blocks, hidden effects, inline scripts and scripted helpers. It stops at timed or triggered event calls, crisis and story callbacks and project completion. The broader pass also follows these and successful special projects. It does not assume a project finishes or a delayed event fires. Dead ends and active-stack repeats are not paid twice.
- For a fixed weighted choice combine branch probabilities by normalized weight. Sequential independent rolls combine by one minus the product of their miss chances. Unknown alternatives use extrema, with a possible empty branch for non-exhaustive conditions. Multiple explicit static AI weights use their normalized ratio. Unspecified multiple choices are not automatically equiprobable. The method tracks effect presence, not joint payout amounts. Shared game state, locked draws, scope validity, dynamic modifiers, subsequent decisions and unmodeled engine effects limit interpretation.

## Remaining uncertainty and reproduction

Of 884 main rows, 313 have at least one family range. Another 46 rows have no recognized resolution family. Neither group should receive invented fallback loot. A fixed family can still have uncertain amounts. The static audit does not run Stellaris, evaluate every state predicate, or resolve every on-action, flag, numerical expression and iteration count. A recipient, hostile spawn or follow-up unlock must be checked before using an operation as a player reward. This is calibration evidence, not a runtime loot table.

Run `python -B scripts/starreach/extract_discovery_rewards.py` in the Starreach worktree with STELLARIS_DIR pointing to the installed game or the default Steam path. It regenerates the CSV, verifies source counts and reference branches, and writes local diagnostics to stats/sr-deep.json and stats/discovery-reward-paths.csv. The latter contains 31,473 operation paths after expanding 199 distinct scripted helpers. The fixed_factors_only column multiplies known branch factors on each path. Conditions are separate and sibling paths can co-occur. Repeated callbacks were cut at the following 11 keys.

ancrel.14, ancrel.2014, ancrel.40181, distar.3061, distar.3062, galactic_features.411, precursor.1098, precursor.1598, precursor.2098, precursor.598, precursor.98.
