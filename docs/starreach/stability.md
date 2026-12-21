# Stability

Each colony computes amenities, pop happiness and planet stability every month, and stability scales the colony's output. Low stability also feeds revolts (see Unrest and revolts below).

## Monthly calculation

M59: a developing colony (`COLONY.developing`) reports `BASE_PLANET_STABILITY` 50 whatever its computed value, as the saves show for all 163 developing sightings; `citizen-happiness` (`pop_citizen_happiness`) adds to every non-servitude group's happiness and to the category happiness.

Stability runs first in the monthly pass (install order stability, economy, pops): it does its own job fill so that its output term applies to the same month's production, with no lag and no loop. It reads last month's deficit flags.

1. **Amenities** `A = (capital-tier amenities + amenities-flat + building amenities + sum over filled jobs of amenities per 100 pops) x (1 + amenities)`. Flat sources (the `planet_amenities_add` keys: designations, decisions, leader traits, revolt approaches) sit inside the multiplier, as in the files; `planet_amenities_mult` is the multiplier. Job amenities per 100 pops: clerk 300, politician 300, entertainer 1250, colonist 500 (triggered). Luxury residence adds 1500 and the capital-world designation 1000. Capital amenities are in [economy.md](economy.md#districts-zones-and-buildings).
2. **Amenity use** `U = pops x 1 x (1 + amenities-use) + 500`.
3. **Ratio** `a = clamp(A / U, 0.25, 2.0)`. The amenity term is `-0.50 x (1 - a) / 0.75` when `a < 1` and `+0.20 x (a - 1) / 1.0` when `a >= 1`.
4. **Happiness** `h = clamp(0.5 + amenity term + happiness + happiness:worker x workerShare, 0, 1)`. There are no flat deficit terms: food and consumer goods shortages act through their situation stages ([shortages.md](shortages.md)). `workerShare` is the share of pops in worker jobs (farmer, miner, technician, clerk). The colony's happiness (the figure the stability term reads) is the average over pop groups and job categories weighted by political power, as the game's pop approval rating is (`localisation/english/concepts_l_english.yml` 770, `concept_pop_approval_rating`: "weighted by their political power"). A pop's power is `max(BASE_POLITICAL_POWER 0.01, political-power:<category>) x max(0, 1 + political-power)` (`defines` `NPop.BASE_POLITICAL_POWER`, `00_defines.txt` 2012). The category value comes from `pop_cat_{ruler,specialist,worker,civilian}_political_power` in the living standard (normal 5 / 2.5 / 1.5 / 1.5, good 4 / 3 / 2 / 2, stratified 8 / 1.25 / -0.25 / -0.25, `species_rights/living_standards/00_living_standards.txt` 893-1068, 568-611) plus authorities, councilors and traditions; the multiplier from `pop_political_power` (limited citizenship -0.5, `00_citizenship_types.txt` 633; servitude -1). Ruler pops are politician jobs, specialists specialist jobs, workers worker jobs, unemployed pops civilians. Deviation: how the engine combines the additive category value and the multiplier is not in the files; this reading is engine-only. The per-group figure (crime, drift) stays a headcount mean. Before this change the average was by headcount.
5. **Stability** `S = clamp(50 + happiness term + stability + housing term + unity deficit term, 0, 100)`. The unity deficit term is -20 while the empire's unity deficit flag is set (`UNITY_DEFICIT_STABILITY`). The happiness term is `-50 x (0.5 - h) / 0.5` below 0.5 and `+30 x (h - 0.5) / 0.5` above. The housing term scales with the housing ratio: `-20 x (1 - housing / need) / (1 - 0.5)`, clamped to -20..0, where `need` is pops times each group's housing use (`MIN_PLANET_RELATIVE_HOUSING` 0.5; zero while housing covers the need).
6. **Output.** `S >= 50` gives the colony `job-output:all` of `+0.30 x (S - 50) / 50`; `S < 50` gives `-0.50 x (50 - S) / 50`. This is a colony-scope modifier source, so it reaches `MODIFIERS.of` like any other.

7. **Crime** (`CRIME.level`, run at the end of the colony pass, no loop with stability): the pop term reads the group happiness of step 4. Crime does not feed stability directly; the files link them only through the underworld incident modifiers (`bribed-officials` -20, the gestalt interference modifiers -30), a stability modifier source written by the crime domain. The enforcer job adds +0.2 stability per 100 filled workforce (`job_enforcer.txt`), and criminal jobs are not counted in `workerShare`. See [crime.md](crime.md).

A new colony starts at stability 50 (`NEUTRAL_STABILITY`) before its first month. The UI flags colonies below stability 25 (the Stellaris alert threshold) once the panel exists.

## Constants and which parts are readings

| Constant | Value | Citation |
| --- | --- | --- |
| `BASE_HAPPINESS` | 0.5 | Stellaris `defines` `BASE_HAPPINESS` |
| `BASE_PLANET_STABILITY` | 50, range 0-100 | `defines` `BASE_PLANET_STABILITY`, `MIN/MAX_PLANET_STABILITY` |
| Happiness stability effect | -50 at 0 % happiness, +30 at 100 % | `defines` `LOW/HIGH_HAPPINESS_STABILITY_EFFECT`. Linear to 0 at 50 % happiness is a documented reading of "if all pops have 0 % / 100 % happiness" |
| `POP_AMENITIES_USAGE` | 1 per employed pop; unemployed civilians use none (2026-12-16) | `pop_categories/00_social_classes.txt`; civilians: `pop_categories/02_other_categories.txt` line 631 has only `pop_housing_usage_base` |
| `BASE_AMENITIES_USAGE` | 500 per colony | `defines` |
| `MIN/MAX_PLANET_AMENITIES` | 0.25 / 2.0 of use | `defines` ("mult of amenities to amenities needs") |
| Amenity happiness | -0.50 at the low clamp, +0.20 at the high clamp | `static_modifiers` `planet_amenities_low/high`. Scaling linearly between ratio 1 and each clamp is a documented reading: the engine's scaling is not in the files |
| Deficit happiness | none; replaced by the shortage situations (food stage 2 on biological pops -0.25 happiness, see [shortages.md](shortages.md)) | `strategic_resources/00_strategic_resources.txt` `deficit_situation`, `situations/02_deficit_situations.txt` |
| Housing | -20 stability at housing half the need, scaled linearly from 0 at housing equal to the need | `planet_housing_low` `planet_stability_add = -20`; `defines` `MIN_PLANET_RELATIVE_HOUSING = 0.5`. The linear scaling is a documented reading (audit finding 5) |
| Colonist job | +5 stability and +0.05 pop happiness per filled job, +500 amenities | `inline_scripts/shroud/jobs/colonist_job.txt` `planet_modifier` and triggered block; the colony shelter holds 200 colonist jobs (`buildings/00_capital_buildings.txt`) |
| Capital world | +5 stability, +1000 amenities, +1000 housing, +10 % workforce | `colony_types/00_colony_types.txt` `col_capital` (hive and machine capitals are identical, so one row) |
| Output effect | +0.30 at stability 100, -0.50 at 0 | `planet_stability_high` / `planet_stability_low`. Linear from 50 is the same reading as the happiness term |
| Unity deficit | -20 stability while the unity stockpile would go below 0 | `static_modifiers/09_static_modifiers_deficit.txt` `unity_deficit` `planet_stability_add = -20` (lines 73-74; its `pop_government_ethic_attraction = -1` is not modelled) |
| `LOW_PLANET_STABILITY` | 25 | `defines`, "used for alert" |
| `MIN_HOUSING_USE` | 0.1 | Ours: floors the housing-use multiplier so a stack of reductions cannot make growth capacity divide by zero |

The documented readings (linear scalings between the file's anchor points) are the parts the files do not specify. They are chosen so the starting capital lands just above 50 and a colony without amenity buildings drifts down.

## Observed statistics (2026-12-13)

From `stats/starreach/stability.json` (one empire's starting capital, economy fixture, plus a shelter colony) and `soak.json`.

| Case | Amenities | Use | Ratio | Happiness | Stability |
| --- | --- | --- | --- | --- | --- |
| Starting capital | 7110 | 6100 | 1.17 | 0.533 | 52.0 |
| Shelter colony (100 pops, 2 colonist jobs) | 800 | 600 | 1.33 | 0.617 | 62.0 |
| Shelter colony (200 pops) | 1300 | 700 | 1.86 | 0.771 | 76.3 |
| Capital with a consumer-goods deficit | | | | 0.283 (from 0.533) | |

Other observations: the capital fixture has no sectors installed, so it omits the capital-world designation (in a full game it reads about 7 higher). Removing 2200 housing from a 6200-housing capital at full use gives 14.2 less stability (the scaled housing term). A pacifist (+5 stability) capital reads 57.0 against 52.0. Net research per area at stability 0 is 13.15 against 18.19 at 100, so the output effect moves research about 38 %. In the soak (2 seeds, 10 years, 15 empires, default AI), mean colony stability is 53 at year 1 and 29-31 at year 10, falling because colonies founded after year 1 get no districts or amenity buildings from the placeholder AI.


## Why stability falls between year 10 and year 40 (2026-12-14)

A per-colony breakdown (seed soak-a, outer colonies, default AI, before the fixes below) shows the fall is not amenities or housing. Amenities stay above use (ratio 1.85 at year 10, 1.42 at year 40, so the amenity term stays positive, +0.17 to +0.08) and housing always covers the need.

| Term (mean over outer colonies) | Year 10 | Year 40 | Effect on happiness |
| --- | --- | --- | --- |
| Stability, happiness | 74.3, 0.774 | 42.8, 0.367 | -0.41 |
| Share of colonies under a consumer goods deficit | 0 | 0.31 (0.52 at year 20) | up to -0.13 |
| Share under a food deficit | 0 | 0.48 | up to -0.12 |
| Faction happiness | +0.017 | -0.092 | -0.11 |
| Amenity ratio | 1.85 | 1.42 | -0.09 |
| Colonist job stability (colony shelter replaced by a capital) | +6.7 | +3.9 | -2.8 stability |
| Pops unemployed per colony | 11 of 593 | 769 of 3050 | revolt term, consumer goods |
| Empire net consumer goods, food, unity | -5.8, +34, +0.6 | -27, -16, -4.7 | |

The deficits are the main driver, and they come from the AI build-out running out of options, not from one wrong formula. At year 20 and 30, 66 and 76 colonies are idle and none has an accepted candidate that adds consumer goods or unity: the rejections are district cap, building slots full, upgrades missing a tech (second-tier buildings), city zone slot 2 locked until the capital reaches tier 1, and tier-0 colonies below the 1000 pops a capital upgrade needs. Unity net goes negative because leader upkeep (2 unity per leader level, `inline_scripts/paragon/leader_base_upkeep.txt`, 36 a month at year 10 and 56 at year 40 for 8 leaders) grows with levels while income (country base 10 plus jobs, 35-49) does not.

What the files said that the model did not do (all built, see the constants table): the unity deficit stability term, the consumer goods deficit halving unity output, the minerals deficit halving alloy and consumer goods output, and the AI economic plan's food, consumer goods and trade targets. What the files say that is not built: the living standards' no-deficit happiness bonuses (`living_standard_normal` ruler +0.10 and specialist +0.05 while there is no consumer goods deficit, worth under +0.02 on average), biological-only food deficit happiness, the lithoid minerals deficit and the influence deficit (-0.20 happiness; nothing spends influence, so it never runs short).

50-year soak, 2 seeds (soak-a / soak-b), default AI, before and after the fixes:

| Metric | Year 10 before | Year 10 after | Year 30 before | Year 30 after | Year 50 before | Year 50 after |
| --- | --- | --- | --- | --- | --- | --- |
| Mean stability | 70 / 70 | 66 / 63 | 45 / 30 | 38 / 33 | 29 / 20 | 24 / 17 |
| Share of colonies under 25 | 0 / 0 | 0 / 0 | 0.17 / 0.47 | 0.26 / 0.41 | 0.44 / 0.69 | 0.53 / 0.71 |
| Unity net per empire | 0.6 / -2.7 | 0.6 / -2.0 | -2.3 / -4.7 | -3.4 / -6.1 | -10.4 / -14.9 | -12.8 / -18.1 |
| Revolts started | 0 | 0 | 8 / 10 | 13 / 6 | 39 / 39 | 43 / 31 |
| Breakaways | 0 | 0 | 7 / 9 | 10 / 4 | 37 / 34 | 39 / 30 |
| Empires (start 15) | 15 | 15 | 22 / 24 | 25 / 19 | 52 / 49 | 54 / 45 |

The fixes did not stop the collapse. Following the files adds three penalties the model lacked (unity deficit -20 stability, consumer goods deficit halving unity output, minerals deficit halving alloys and consumer goods), and the plan targets for food, consumer goods and trade do not create candidates the colonies lack. The cause the data points at is the colony build-out (no accepted consumer goods or unity candidate in most colonies from year 20) and the unity budget (automatic leader level-ups raise upkeep past income), not a formula that disagrees with the files. This is reported, not tuned away.

## Unrest and revolts

A colony below stability 25 can start a revolt. Code: `src/model/starreach/revolts/` (`REVOLTS`, with sub-modules `progress` = `REVOLT_PROGRESS` and `breakaway` = `BREAKAWAY`), the extractor `scripts/starreach/tables_unrest.py` (`unrest.json`) and the AI stand-in `ai/revolts`. State `GameState.revolts = { active, holdings, cooldowns, records }`.

**Start.** Each month (right after the stability pass) a colony starts a revolt at progress 0 if all of these hold: stability below 25, at least 1000 pops, its owner unchanged for 1080 days (`holdings` records the owner and the day it began), no occupier, not in an occupied system, not bombarded, not under cooldown, not in the capital system of its empire, its monthly progress above 0, and the empire has no other revolt. A gestalt empire starts one only when non-founder sapient pops are present.

**Monthly progress.** Added each month while the revolt lives (`REVOLT_PROGRESS.monthly`, one function per term): +0.2 per stability point below 25; +1 with 200 or more unemployed pops; +2 when a species is purged (+1 more when the purged pops are at least half of the colony); +2 per other colony in the system below stability 25 with over 500 pops; +1 above 6000 pops; -0.5 per point of stability above 40; -1 for a starbase above starport and -2 for a citadel; -2 per other colony in the system at stability 40 or more with over 500 pops; -min(5, round50(garrison - 200) / 200) for a garrison above 200 (garrison = summed defense-army health / 10); -1 for a colony under 3000 pops.

**Engine.** Since M22 the revolt's stage ends, stage modifier rows, `initial_progress`, bounds and endings are read from the `situation_planetary_revolt` row ([situations.md](situations.md)); the progress terms, approach upkeep and cooldowns stay native.

**Stages.** Only the current stage applies, from progress 0: -10 stability in every stage (`situations/02_strategic_situations.txt` `stages` each carry `planet_stability_add = -10`). The eligibility estimate includes that -10 (`potential_revolt_situation_monthly_progress_estimation`).

**Confirmation.** Each colony is checked on a 360-day pulse from the day its owner began holding it (`on_colony_yearly_pulse` -> `unrest.50`). An eligible colony is scheduled for 300 days plus 0-59 random days later (`unrest.50` `days = 300 random = 59`); then eligibility is re-checked and the empire's most populous eligible scheduled colony starts the revolt (`unrest.54`). An empire that just lost a colony to a breakaway starts no revolt for 3600 days (`had_recent_successful_rebellion`).

**Joiners.** On entering stage 3 (progress 50) every colony of the owner outside the capital system within 6 jumps of the rebel system, below stability 35 and with at least 20 % of its pops of the rebel species is flagged (`unrest.4000`); flagged colonies add +1.5 progress each, at most +3, and break away with the rebel at progress 100 if still below 35.

**Small planet.** The -1 term for a colony under 3000 pops applies only while the owner has no flagged joiner (`instability_join_revolt` on a planet): in the model, no active revolt of that empire holds a joiner colony still owned by it (`revolt_monthly_progress.txt` STRING_WEAK_PLANET, `NOT = { owner = { any_owned_planet = { has_modifier = instability_join_revolt } } }`). The assimilation +1 term (STRING_ASSIMILATION) has nothing to read: the model's citizenship types are full, residence, slave and undesirable, with no assimilation citizenship, so the term is not built.

**Approaches.** `set-revolt-approach { empire, colony, approach }`: do nothing; distribute amenities (+2000 amenities through the `amenities-flat` key, 20 consumer goods a month or 30 unity for gestalts); crackdown (+1.5 stability per soldier job, +1 trade upkeep per soldier job through `EmpireStock.unrestTradeUpkeep`, 30 unity a month). An approach whose upkeep cannot be paid falls back to do nothing. Rejections: `no-revolt`, `not-owner`, `already-approach`, `unaffordable-approach`. The AI stand-in picks by the files' weights (2, 2, 1) among the approaches the empire can pay for, distribute amenities x2 only when it is already the colony's approach or the colony's free amenities (amenities minus use) are below -5 (`02_strategic_situations.txt` `approach_revolt_distribute_amenities` `ai_weight`), crackdown x3 for martial ethics, autocrat or machine-mind rule, or machine species and x3 again when soldier pops exceed 300.

**Ending.** Progress at or below 0 ends the revolt as `failed`; reaching 100 breaks the colony away; losing the colony to an occupier or another owner ends it as `aborted`. A failed or broken-away revolt puts the colony on a 5400-day cooldown.

**Breakaway** (`BREAKAWAY.create`). The revolting colony, every other colony of its system and every colony flagged as a joiner at stage 3 that is still the owner's, unoccupied and below stability 35 join (not every colony of the owner below 35). The new empire is appended at the end of every per-empire array: founding species is the majority non-robot species of the joiners (cloned and spliced in at the new empire's index, shifting species ids at or above it by one, because the species list is both the empire founder list and the species registry); government ethics from the joiners' pop ethics (the highest-weighted ethic axes, a fanatic variant when points allow), the owner's authority when it still fits and a rolled one otherwise, civics rolled; empire type rolled; a name and a colour from the generation generators; technologies copied from the owner; a share of the owner's stockpile equal to the share of pops that left; a corvette fleet worth 10 % of the owner's naval capacity at the new home; leaders seeded after sectors; contact with the owner; and a war declared on the owner with the goal `independence`. The new empire counts separately in every size statistic. The war it declares is an independence war whose defender goal is `overlordship`; when the owner wins it (`WAR_TERMS.reabsorb`), every system the breakaway empire holds returns to the owner, as `wg_assert_overlordship_rebellion` does in the files (`war_goals/02_event_war_goals.txt` lines 175-196, `on_accept` sets the owner of every planet and starbase of the loser to the winner; the revolt event `unrest.4200` sets that goal on the owner). A status-quo peace or a rebel win leaves the breakaway empire standing, and an independence war of an ordinary subject is unchanged.

| Constant | Value | Citation |
| --- | --- | --- |
| Start stability 25, join stability 35, high-stability threshold 40 | 25 / 35 / 40 | `situation_planetary_revolt` and the `@stabilitylevel` script values; the join value is level 2 plus a documented margin of 10 (the files mark joiners with `instability_join_revolt` and do not give the number) |
| Min pops 1000, owner-change days 1080, cooldown 5400 | | the situation file |
| Progress terms | as listed | `inline_scripts/situations/revolt_monthly_progress.txt` |
| Stage -10 per 25 | | the situation's stage modifiers |
| Revolt fleet share 0.1 | 0.1 | documented: a breakaway starts with a token navy |

Observed (`stats/starreach/revolts.json`, 2 seeds, 30 years, default AI): no colony starts a revolt before about year 15, because new colonies need 1080 days and 1000 pops while stability is still above 25; from year 15-20 the share of colonies below stability 25 reaches 35-46 %. By year 30 the seeds had started 17 and 15 revolts, 15 and 15 failed (progress back to 0, then the 5400-day cooldown) and one broke away (seed soak-a, year 28, the empire count going from 15 to 16, no array out of step in any month). Unit tests: `src/test/starreach/revolts.smoke.test.ts`, writing `stats/starreach/revolts-unit.json`.

### Follow-up audit against the files (2026-12-14)

Checked against Stellaris 4.6: building slots (`zones/00_zones.txt` `max_buildings` 6 default and 3 urban; no tech or capital tier adds slots), districts (`NUM_DISTRICTS_FROM_PLANET_SIZE` 1, city +1000 housing) and unity jobs (politician 5, bureaucrat 3, leader upkeep 2 per level) all match our tables. Disagreements found and fixed:

- Pop upkeep was food for every species; the files charge food to organic, minerals to lithoid, energy to machine and robot species (see `economy.md`).
- Resettlement used a documented 5 % share; the files give 10 raw pops a month per planet, doubled under `resettlement_not_allowed`, with a destination pull (see `society.md`).
- Only trade and influence stockpiles were capped; the files cap all (energy 25000), which the market AI's sell rule keys on.
- The AI market sold only positive-net surpluses above 24 months of income, so an energy hoard with zero or negative net was never sold; it now sells at 90 % of the cap.
- The AI housing step used a 0.5 pressure factor of ours; the files' `AI_PLANET_HOUSING_TARGET_BUFFER_FACTOR` 0.1 (free housing at least a tenth of usage) replaces it, and `AI_FREE_JOBS_DISTRICT_BUILD_CAP` 200 and `AI_FREE_JOBS_BUILDING_BUILD_CAP` 1000 stop new districts and buildings while that many jobs are open.
- Unemployed pops worked no job; the civilian job gives 1 trade and 50 amenities per job.

Still open: the AI now builds from the designation automation files (`ai.md`), and the 50-year soak is worse than before the port (see the plan, DP9 notes) because minerals starve: most idle colonies hold a proposal they cannot pay for. Tech is slow (about 21 per empire at year 50). The `AI_LEVEL_LOOKAHEAD` leader rule stays a stand-in: no file rule stops hiring or levelling when unity net is negative. Storage buildings are not modelled.

| Metric (soak-a / soak-b) | Year 10 | Year 30 | Year 50 |
| --- | --- | --- | --- |
| Mean stability | 62 / 64 | 43 / 31 | 26 / 33 |
| Share of colonies under 25 | 0 / 0 | 0.15 / 0.41 | 0.49 / 0.31 |
| Unity net per empire | -5.4 / -4.3 | -5.4 / -5.6 | -14.9 / -10.7 |
| Revolts started | 0 / 0 | 8 / 5 | 25 / 17 |
| Breakaways | 0 / 0 | 7 / 4 | 22 / 15 |
| Empires | 15 / 15 | 22 / 19 | 37 / 30 |
| Unemployed share | 0.09 / 0.04 | 0.20 / 0.26 | 0.26 / 0.34 |
| Consumer goods deficit colonies | 0 / 0 | 0.43 / 0.37 | 0.50 / 0.19 |
| Food deficit colonies | 0 / 0 | 0.14 / 0.60 | 0.32 / 0.33 |
| Unity income per empire | 29.5 / 30.2 | 45 / 57 | 44 / 58 |
| Techs per empire | 5.1 / 5.2 | 15.5 / 16.4 | 21.4 / 21.9 |

The file-faithful fixes cut breakaways by 44 and 50 percent at year 50 but stability still falls and unemployment stays at 26-34 percent: the economy stalls because colonies run out of buildable items, not because of a wrong formula.

**Gestalt amenities (tuning round 2).** Gestalt colonies take their stability from the amenity ratio (`GESTALT.CONSTANTS.amenitiesLow`/`amenitiesHigh`), so they need amenity supply like any other colony. `luxury-residence`, `communal-housing` and `holo-theatres` require a regular empire, and the gestalt buildings were skipped by the extractor, so gestalt colonies never had supply: mean colony stability 36 at year 40 and 5 at year 100, with every colony under 25 by year 100. `drone-storage` (machine), `hive-warren` and `expanded-warren` (hive) are now extracted with `planet_amenities_no_happiness_add` counted as amenities; gestalt colony stability is 62 to 71 at year 60 with none under 25, and breakaways over 100 years fell from 26/15 to 5/15 (soak-a/soak-b).
