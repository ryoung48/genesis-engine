# Population growth, cities, tech level and development

Scope: `:history`.

Population counts aggregate residents; the only individual the simulation tracks is each realm's [ruler](../politics/rulers-and-dynasties.md). Cities, tech level and development share the census update; [economic output and taxation](output-and-taxation.md) consumes their values.

Population is a headcount split into rural and urban residents. Tech level (TL) is one continuous province value on the absolute scale described in [tech levels](tech-levels.md); the simulation has a single tech scale and no era input. Development is a local 0–1 settlement value used only to decide how the world's TL is distributed between provinces. Urbanization is the assignment and gradual movement of residents into ranked towns and cities.

The main implementations are `src/model/society/population/`, `src/model/society/urbanization/`, `src/model/society/tech-level/` (tables, `schedule/`, `presets/`), `src/model/history/sim/engine/tech-census/`, `src/model/history/sim/engine/tech-effects/`, `src/model/history/sim/engine/events/population/` and `src/model/history/sim/engine/economy/`.

## How a new world starts

World generation first gives each province a habitability score from climate, vegetation, terrain, water access, and a seeded random variation. Physical region area enters the **worldwide population target**: the model weights habitability by region area over settled land and scales the [tech level](tech-levels.md#world-population)'s world population by the resulting settled habitability score. The default tech level 2.35 gives 284 million people before that scaling. Provinces then receive shares of the total according to habitability and their place in the [migration arrival field](migration-and-settlement.md); land nobody has reached by the start year is uninhabited and unpopulated. When settlers arrive later in a run, the new province takes rural population from its predecessor, split by habitability, and the predecessor's TL, so population is conserved.

The generated world calculates its initial urban population, development and province TL once (`URBANIZATION.computeUrbanization`, `URBANIZATION.stateDevelopment`, `TECH_LEVEL.assign`). A procedural history starts from that result: each non-desolate province begins with the generated urban population, the remainder of its generated population as rural, and the generated TL array, with no spin-up. The history's starting development is the one the census would compute for the start year (`TECH_CENSUS.start`), so the first census reproduces the generated TL (mean change about 0.001 TL on seed 14963991; `tech-start.smoke.test.ts`). Rural population is then reduced by military initialisation, so the history state's starting total need not equal the generated population total.

## Annual update order

The history engine schedules a census one year after initialization and schedules the next one each time a census runs. Each census performs these steps in order:

1. Settle newly reached provinces.
2. Grow rural and urban population by the same local, TL-dependent annual rate.
3. `TECH_CENSUS.recompute`: take the leading TL from the schedule, size cities relatively at the world level, derive development, move it toward that target, and assign every province's TL from it.
4. Recalculate each realm's city targets with the TL tables and move population between rural and urban pools toward them.

The growth step multiplies its rate by the elapsed fraction of a year. The city adjustment limit also uses that fraction. Development's 10% rise and 5% fall are applied per census. Battle losses can additionally reduce rural population between censuses.

## Tech level through a run

TL does not diffuse. At every census it is recomputed from development with the generator's own function, so a province's TL is an output of where development is, and development has no TL feedback.

- **Leader schedule.** `TECH_SCHEDULE.leaderAt({ startLeader, elapsedYears })` returns the leading TL. It is the inverse of the Earth leader table in [tech levels](tech-levels.md) (TL 0 at −50000, 0.5 at −10000, 1.4 at −3000, 2.0 at −1000, 2.5 at 1, 3.15 at 900, 4.1 at 1500, 5.0 at 1800, 6.1 at 1900, 7.0 at 1950, 7.8 at 2025), linear between points. The simulation keeps its planet calendar; the Earth dates supply durations only. The schedule is capped at TL 7.8; leaders above it are out of scope.
- **Leading TL.** The scheduled leader (`state.leaderLevel`) keys the relative city sizing, the way-of-life shares and the thresholds below.
- **Development.** Cities are sized relatively with every province given the leading TL and no government profile. `URBANIZATION.computeUrbanization` turns them into development, and `URBANIZATION.stateDevelopment` applies the migration-wave and frontier losses. Current development closes 10% of a positive gap or 5% of a negative gap per census.
- **Assignment.** `TECH_LEVEL.assign` pins the top-development province to the leader, places the rest by the log2 stretch, applies way-of-life caps and rural smoothing. The world maximum is therefore the scheduled leader, and the lead passes between states as development moves.
- **Realm TL.** A realm's TL is its capital province's TL (`TECH_LEVEL.realmLevels`); it is never an average of the realm's provinces. National stats (extraction, funding, field-army knee, navy crew) and the census urban share and city cap read it.

One feedback path remains: population. Growth reads province TL, population sizes the relative cities, and they set development, damped by the development smoothing.

## Tables

All sim tech curves share one anchor row set, keyed by the leading TL and dated by the leader table (leader 2.5 is about 1 CE, 3.15 about 900, 4.1 about 1500, 5.0 about 1800, 6.1 about 1900, 7.0 about 1950, 7.8 about 2025). Province-level curves read the province's own TL; national curves read the capital's.

| TL | 0 | 0.5 | 1.4 | 2.0 | 2.5 | 3.15 | 4.1 | 5.0 | 6.1 | 7.0 | 7.15 | 7.8 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Year | −50000 | −10000 | −3000 | −1000 | 1 | 900 | 1500 | 1800 | 1900 | 1950 | 1963 | 2025 |
| Growth, per year | 0.00045 | 0.00045 | 0.0005 | 0.0005 | 0.0005 | 0.0009 | 0.0012 | 0.0040 | 0.0055 | 0.0150 | 0.0230 | 0.0100 |
| Extraction | 0.015 | 0.015 | 0.02 | 0.03 | 0.033 | 0.033 | 0.033 | 0.10 | 0.13 | 0.30 | 0.32 | 0.34 |
| Funding | 0.10 | 0.10 | 0.20 | 0.55 | 0.55 | 0.55 | 0.55 | 0.90 | 0.60 | 0.40 | 0.35 | 0.16 |
| Field-army knee | 500 | 2,000 | 10,000 | 20,000 | 40,000 | 40,000 | 40,000 | 170,000 | 600,000 | 1,250,000 | 1,250,000 | 1,250,000 |
| Navy crew | 12 | 25 | 50 | 100 | 130 | 130 | 200 | 800 | 800 | 2,730 | 2,730 | 2,730 |
| Mobility | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 9 | 9 | 9 | 9 |
| Battle quality | 1 | 1.4 | 2.6 | 4 | 5.7 | 8.9 | 17 | 32 | 69 | 128 | 142 | 223 |
| Productivity | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1.79 | 4.3 | 6.5 | 8.6 | 23.7 |

Battle quality is not interpolated: it is `2 ^ TL` at any TL, and only the ratio between two realms is used (see [field combat](../politics/armies-and-wars.md#field-combat)). The base is a design value bracketed by Isandlwana (about 20,000 against 1,800, a win for the larger side) and Rorke's Drift (about 150 holding against 3,000 to 4,000) at a gap of about 3.9 TL, from Ian Knight, *Zulu Rising* (2010); Omdurman (1898) gives 0.77 for the modern side, the right direction but less lopsided than the event. No pre-gunpowder evidence was used.

Values between anchors are linear; outside the table the nearest endpoint applies. Province output is population × 300 g per head × productivity (300 g is a design value: the middle of the earlier 150–700 g range, so a rural province at TL 4.1 and below keeps about its earlier output). Development no longer scales output or sets a floor. Route spacing is `60 × √2^(TL − 2.93)` km, held at its TL 7.8 value above that.

Other TL-keyed values: the migration falloff is 12, 8, 5, 3, 1.5 at leading TL 0.5, 0.84, 1.47, 2.26, 3.15 and flat above; nations exist when the leading TL is at least 0.84; the religion type prior interpolates its eight-row table over the leading TL; `townMin` and `cityMin` are 1,000 / 8,000 at leading TL 3.15, 2,000 / 12,000 at 4.4, 5,000 / 20,000 at 5.4 and 8,553 / 41,319 at 7.8 (`SETTLEMENT_TUNING.at`). These are the old era-table values with linear interpolation between the old anchors; they have no source in the repository.

## Population growth

The annual growth rate is the Growth row above, read at the province's own TL. For a one-year census, each province's rural and urban populations are multiplied by `1 + growthRate(TL)`. Growth is calculated before people move between rural and urban pools. The census has no explicit food, land, or carrying-capacity term that reduces this rate as population rises. Military casualties and [disease outbreaks](disease.md) subtract from population separately.

## Urbanization and city sizes

A realm's urban target follows its [government profile](../politics/government-types.md#catalog). A released realm uses the profile it inherits from its former sovereign.

Each sovereign realm has a government profile with an urban share `U` and a city-rank exponent `q`. For example, `U` is 1.5% for a chiefdom, 5% for a feudal monarchy, 12% for an absolute monarchy, and 20% for an oligarchic republic. The realm's target urban share is `min(85%, U × urbanShare(capital TL) / mean U)`, where `urbanShare` is the TL table in [tech levels](tech-levels.md#urban-share-and-city-size) and the mean is population-weighted over realms. The city-size cap comes from the same module (`TECH_LEVEL.largestCity` at the capital's TL, scaled by realm population). Generation and the census both use `URBANIZATION.cityLimits`.

| Government | Urban share `U` | City-rank exponent `q` |
|---|---:|---:|
| Semi-constitutional monarchy | 25% | 1.0 |
| Semi-presidential republic | 40% | 1.0 |
| Crown colony | 30% | 1.3 |

The model distributes the target urban population among ranked cities. Rank one is the sovereign seat; other titled seats follow, then provinces are ordered by habitability. `q` controls how strongly the population concentrates in the highest ranks. Candidate cities below 5,000 people are dropped, and the list cannot exceed the realm's province count. Each city's size is limited by the realm's cap, total realm population, and rank. Population that exceeds these caps may be redistributed into towns below 25,000 people.

The same city-target function (`URBANIZATION.cityTargets`) is used at world generation and at every census. At initialization, provinces jump directly to their city targets. At later censuses, urban population moves by at most 10% of the gap to the target and at most 3% of the greater of its current urban population or 1,000 per year. The realm's rural population is scaled in the opposite direction to account for those migrants.

Urban population sets [road-network membership](../mechanics/road-network.md) on ten-year batches, with a 70% release threshold and two-batch dwell; route endpoints keep settlement markers and labels even below `townMin`.

## Development

An urban population of 0 / 1,000 / 5,000 / 20,000 / 100,000 / 1 million corresponds to local development of 0 / 0.05 / 0.10 / 0.25 / 0.65 / 0.95. Intermediate values are interpolated, and values outside the table use its endpoints. A province with no town has no local development.

Cities spread some development into neighboring provinces. A same-realm hop retains 75% of the incoming value; a hop across a sovereign border retains 65%. A destination marked with river access multiplies that retained value by 1.1. Spreading stops below 0.01 or after 20 hops. Only cities above the leading TL's city threshold (`SETTLEMENT_TUNING.at({ leaderLevel }).cityMin`) seed this spread; the province's own urban population contributes even if it is below that threshold. Development is an **intensity**, not multiplied by province area.

The development used by the census is the relative one: cities sized at the leading TL, not the final cities sized by each realm's capital TL, so development never reads province or realm TL.

**Spread calibration note (2026-11-21).** A faster-decay sweep (50% / 40% per hop, 8 hops, no floor) was tried to match EU5's near-empty development map and reverted: it left 65% of land under 0.05 and a land median of 0.011, against 0.052 for the 75% / 65%, 20 hops setting.

## Tech level map

In Society → Development, select Tech level in the map controls. The map uses a relative yellow-to-purple scale for each selected frame. Annual census snapshots retain TL alongside population and development, so scrubbing the timeline displays TL for the selected year. This mode is available for procedural histories; Earth imports have no simulated TL.

## Economic output

See [output and taxation](output-and-taxation.md) for productivity, tax extraction, state maintenance and the worked treasury example.

## Main feedback loop

`population → relative cities → development → TL (assign) → population growth, urban targets and output`

The loop has delays: development moves toward its target gradually, and TL is reassigned at each census. The leader itself does not depend on it.

## Table sources and checks

Method. Each quantity is compared with Earth data at the leading-TL anchors above (dates from the leader table in `tech-levels.md`). Where a source gives a historical event, its TL is read from the same table: Kadesh 1274 BCE → 1.92; trireme 480 BCE → 2.26; Cannae 216 BCE → 2.39; Skuldelev 2 c.1042 → 3.37; Manzikert 1071 → 3.42; Malplaquet 1709 → 4.73; HMS Victory 1805 → 5.05; 1812 → 5.13; 1870 → 5.77; Dreadnought 1907 → 6.23; 1914 → 6.35; Barbarossa 1941 → 6.84; Iowa 1943 → 6.87; the 1963 growth peak → 7.14; Ford 2017 → 7.71. "Old" is the earlier curve, read at TL = old unit + 1.93. A value is kept where within the stated tolerance of data, replaced where not, and labelled *design* where no source was found. World-average series (population growth, Maddison world GDP) stand in for the whole world at that date, because no leader-region series was retrieved for them.

Sources, retrieved this session: Wikipedia, [List of regions by past GDP (PPP) per capita](https://en.wikipedia.org/wiki/List_of_regions_by_past_GDP_(PPP)_per_capita) (Maddison 2007 world series in 1990 international dollars, and the Maddison Project 2011-dollar series for the UK, the Netherlands and the US); [World population estimates](https://en.wikipedia.org/wiki/World_population_estimates) (HYDE and others, growth ranges); [Our World in Data, population growth over time](https://ourworldindata.org/population-growth-over-time); Karaman and Pamuk, [Different Paths to the Modern State in Europe](https://www.lse.ac.uk/european-institute/Assets/Documents/LEQS-Discussion-Papers/LEQSPaper37.pdf) (LSE working paper, footnote 8); [Econlib, Government Growth](https://www.econlib.org/library/Enc/GovernmentGrowth.html) (Table 1); [OECD, Revenue Statistics 2024](https://www.oecd.org/en/publications/2024/11/revenue-statistics-2024_6e88b46e.html) (34.0 % in 2022, from a search result; the page was not readable); [SIPRI fact sheet](https://www.sipri.org/publications/2025/sipri-fact-sheets/trends-world-military-expenditure-2024); Wikipedia pages for the battles and ships cited below.

**GROWTH (annual net population growth).** Earlier curve (read with the average-dated shift): 0.08 % near 207 CE, 0.10 % near 1445, 0.25 % near 1758, 0.40 % near 1825, 0.80 % near 1891, 1.0 % near 1935, 0.5 % near 1966.
- Data: HYDE population is 2 M (−10000), 45 M (−3000), 115 M (−1000), 188 M (1), 295 M (1000), 461 M (1500), 603 M (1700), 989 M (1800). Average growth for each span is 0.045 %, 0.047 %, 0.049 %, 0.045 %, 0.089 %, 0.134 % and 0.49 % a year. The Wikipedia table gives 0.3–0.5 % at 1800, 0.5–0.6 % at 1900, 1.3–1.4 % at 2000; under 0.1 % a year from 1 to 1000 CE and 1.9 % for 1950–1975. OWID: peak 2.3 % in 1963. Census Bureau, via search result: about 1.5 % in 1950–51. FRED, via search: 0.96 % in 2024.
- Verdict: old values were within 1.6× to 1935; the old 0.5 % near 1966 is 4.6× below the 2.3 % peak. Values: 0.00045–0.0005 to TL 2.5; 0.0009 at TL 3.15 (1000–1500 average 0.089 %); 0.0012 at 4.1; 0.0040, 0.0055, 0.0150, 0.0230 at TL 5.0, 6.1, 7.0, 7.15; 0.0100 at 7.8.
- TL 0 and 0.5 hold HYDE's earliest rate (*design*: no data before −10000). Above TL 7.8 is out of scope.

**EXTRACTION (central revenue share of output).** Old: 1.5 % (to about 1445), 3 % (1758), 10 % (1891), 15 % (1966).
- Data (leading states): Karaman and Pamuk: central revenue under 5 % of GDP in the 16th century, 5–10 % by the end of the 18th, above 10 % in Britain and the Netherlands. Scheidel and Friesen (2009), via search result: Roman state and local government took "not much more than 5 per cent". Econlib Table 1, government spending as % of GDP: about 1870 France 12.6, Germany 10.0, UK 9.4, US 7.3, Japan 8.8; 1913: 17.0, 14.8, 12.7, 7.5, 8.3; 1937: 29.0, 34.1, 30.0, 19.7, 25.4 (Japan); 1960: 34.6, 32.4, 32.2, 27.0, 17.5. OECD average tax-to-GDP 34.0 % (2022).
- Values: 0.05 at TL 2.5 (Rome); 0.03 at TL 4.1 (under the 5 % bound, above the old 1.5 %); 0.10 at TL 5.0 (Britain and the Netherlands); 0.13 at 6.1 (1913 range 7.5–17 %, leaders 12.7–17.0); 0.30 at 7.0 (1937 and 1960 leaders 27–35 %); 0.32 at 7.15 (mean of the four large economies, 31.6 %); 0.34 from 7.8 (OECD).
- Verdict: the old 3 % at 1758 sits below the 5–10 % that Karaman and Pamuk give for the late 18th century; old 10 % at 1891 was in range; the old 15 % cap was under half the 28–34 % of 1960–2022.
- *Design*: 0.015 at TL 0–0.5 (kept from the old floor), 0.02 at TL 1.4, 0.03 at 2.0 and 0.02 at 3.15 (no source for early or post-Roman medieval states; the step down from Rome at TL 3.15 is deliberate). TL 9 and 12 hold the OECD figure.

- **Monotone fit (2026-12-20).** The table values are the closest non-decreasing sequence to the anchor values above (isotonic regression: a value lower than the one before it is averaged with it until the sequence no longer falls). TL 2.5, 3.15 and 4.1 pool to `(0.05 + 0.02 + 0.03) / 3 = 0.033`. Rome's 5% becomes 3.3%; the fitted value stays under the 16th-century 5% bound. The anchors above are kept as the data record.

**FUNDING (share of civilian surplus to the military budget).** The military budget is `funding × 0.75 × surplus`, and surplus is revenue less maintenance of about 35 % at the capital and slightly more elsewhere. So military budget ≈ 0.45 × funding × revenue (the 0.45 is read from the code, not tested).
- Data: Roman army about 80 % of the imperial budget c.150 CE and not under 60 % (Wikipedia, Economics of the Roman army, a secondary source); early modern states gave the lion's share to war (Oxford and Cambridge sources via search, no percentage); SIPRI 2024: 7.1 % of government expenditure worldwide; Wikipedia, Military budget of the United States: 14.8 % of federal budgeted expenditures in FY2017; Economics of the Roman army: 3.8 % of US GDP and 18 % of the federal budget in 2006.
- Values: 1.0 at TL 2.5 (the cap, for 60–80 %); 0.90 at TL 5.0 (old value, consistent with "lion's share" but not checkable to a number); 0.16 from TL 7.8 (7.1 % ÷ 0.45).
- *Design*: 0.10 at TL 0–0.5 (old floor); 0.20 at 1.4 and 0.60 at 2.0 (ramp to Rome); 0.30 at TL 3.15 and 4.1 (no standing-army budget share found for the medieval or 1500 leaders; the old curve's 0.25–0.55 for those dates is kept at its low end); 0.60, 0.40, 0.35 at TL 6.1, 7.0, 7.15 (linear fall toward 2025; no 1900 or 1950 share retrieved). Treat this row as the least certain after productivity.
- **Monotone fit (2026-12-20).** The table values are the closest non-decreasing sequence to the anchor values above (isotonic regression: a value lower than the one before it is averaged with it until the sequence no longer falls). The fit covers TL 0 to 5.0; the sourced fall after TL 5.0 is kept. TL 2.0 to 4.1 pool to `(0.60 + 1.0 + 0.30 + 0.30) / 4 = 0.55`, so Rome's 60–80% army share is read as 55% and no realm loses funding by advancing toward TL 5.0. A regime effect such as a crown that cannot tax its vassals is not modelled; it belongs with government structure, not TL.

**FIELD_ARMY knee (size beyond which supply returns fall to the square root).** Old: 25 k near 207, 40 k near 1445, 120 k near 1758, 250 k near 1891, 600 k near 1966.
- Data: a typical Roman consular pair, four legions of 4,000 foot and 200 horse plus equal allied infantry, is about 38 k (Wikipedia, Battle of Cannae, TL 2.39); Cannae itself, an emergency double force, had about 86 k. Byzantine army at Manzikert (TL 3.42): halves of about 20 k, so about 40 k. Malplaquet (TL 4.73): French 75–90 k, Allies 86–110 k. 1812 (TL 5.13): over 450 k crossed the Niemen (685 k including later waves); Leipzig 1813: French 198–225 k. 1870 (TL 5.77): three Prussian armies 50 k, 134 k and 120 k, about 304 k. Barbarossa (TL 6.84): over 3.8 M Axis troops in three army groups, about 1.27 M each. Kadesh (TL 1.92): the Egyptian chariot force could not have been under 2,000 vehicles.
- Values: 40 k at TL 2.5 and 3.15 (Cannae-page typical army, Manzikert); 40 k at 4.1 (carried; Malplaquet's 85 k at 4.73 reads as 131 k by interpolation, 1.5× high); 170 k at 5.0 (Leipzig French 198–225 k; 1812's 450 k was above the knee); 600 k at 6.1 (interpolating 304 k at 5.77 and 1.27 M at 6.84); 1.25 M from TL 7.0 (Barbarossa ÷ 3, held; the 1991 and 2003 expeditionary forces were smaller by choice).
- Verdict: the old curve was within 1.3× of data to about 1891, then 2× below one 1941 army group at TL 6.9.
- *Design*: 500, 2,000 and 10,000 at TL 0, 0.5 and 1.4 (band and early-state warfare; no source); 20,000 at 2.0 (Kadesh's chariot count, order of magnitude only).

**MOBILITY (overland strategic speed relative to marching).** Scales state reach (`ECONOMY.travelDays`) and war reach (`reachKm`).
- Data: foot travel 30 km a day (ORBIS; Hall, 15–20 miles a day); an infantry division on foot averaged 12–15 miles a day and an armored division 100 miles a day (US Army Staff Officers' Field Manual, via the Army Heritage Center "Marching Rates" bibliography); in 1904 Russian troops took roughly a month from Moscow to Liaodong, about 8,000 km on the single-track Trans-Siberian line, about 270 km a day (popular-history source; the least certain figure here).
- Values: 1 through TL 5.0 (walking pace); 9 at TL 6.1 (270 / 30, an army-scale figure on a poor line, so a floor for a rail-era leader).
- *Design*: 9 held from TL 7.0. The armored-division road rate is below the rail figure and no army-scale air or sea figure was retrieved; later eras are at least as fast as rail.

**Navy CREW (crew per capital warship).** Old: 60, 200, 250, 375 for about 867, 1445, 1650 and 1800.
- Data: Skuldelev 2 longship, crew 65–70 (Wikipedia, Longship, TL 3.37); Athenian trireme about 200, of which 170 rowers (Wikipedia, Trireme, TL 2.26); HMS Victory about 850 (Wikipedia, HMS Victory, TL 5.05); HMS Dreadnought 700 in 1907 and 810 in 1916 (TL 6.23 and 6.39); USS Iowa 2,788 in WWII (TL 6.87); Gerald R. Ford class about 2,600 (TL 7.71). The Nimitz class figure of 5,000–5,200 includes the air wing and is not used.
- Values: 200 at TL 2.5 (trireme); 65 at TL 3.15 (Skuldelev 2); 850 at TL 5.0 (Victory); 750 at 6.1 (between Victory and Dreadnought); 2,800 at 7.0 and 7.15 (Iowa); 2,600 from 7.8 (Ford).
- **Monotone fit (2026-12-20).** The table values are the closest non-decreasing sequence to the anchor values above (isotonic regression: a value lower than the one before it is averaged with it until the sequence no longer falls). Three pools: TL 2.5 and 3.15 give 132.5, rounded to 130; TL 5.0 and 6.1 give 800; TL 7.0 to 7.8 give 2,733, rounded to 2,730. Check: 130 at TL 3.15 matches the standard Byzantine dromon, the capital warship of that leader, at 120–160 crew (Pryor and Jeffreys, *The Age of the Dromon*, 2006, via its reviews); the longship is a smaller vessel.
- Verdict: the old 375 at 1800 is under half of Victory's 850; it holds only as a fleet average with frigates (no 74-gun figure retrieved). The old 60 and 200 agree with the Viking and trireme figures.
- *Design*: 12, 25, 50 and 100 at TL 0, 0.5, 1.4 and 2.0 (boat size from canoe to Bronze Age galley; no source retrieved); 200 at TL 4.1 (old value, unverified, no carrack or galleon figure found); the dip from the trireme to the longship at TL 3.15 is a deliberate non-monotone step.

**PRODUCTIVITY (multiplier on output per person).** Old: 1 to about 1758, 1.3 near 1891, 3.0 near 1966.
- Data: Maddison Project (2011 dollars), leading economy: Netherlands 2,332 (1500), 3,377 (1700), 4,184 (1800); US 10,108 (1913), 11,295 (1937), 18,057 (1960), 26,602 (1973), 55,335 (2018). Ratios to the 1500 Netherlands: 1.45 (1700), 1.79 (1800), 4.3 (1913), 7.7 (1960), 23.7 (2018). World-average 1990-dollar series (Maddison 2007): 467 (1 CE), 566 (1500), 616 (1700), 7,614 (2008).
- Development no longer scales output (see the census section above), so the multiplier is the leader ratio itself: 1.79 at TL 5.0 (1800), 4.3 at 6.1 (the nearest cited point, 1913; 1900 itself is not cited, so this overstates slightly), 6.5 at 7.0 (linear between the 1937 ratio 4.84 and the 1960 ratio 7.74, at 1950), 8.6 at 7.15 (linear between 1960 and the 1973 ratio 11.41, at 1963) and 23.7 at 7.8 (2018 stands in for 2025). It is 1 up to TL 4.1.
- Verdict: the old 1 to 1758 is within 27 % of the world series (0.73–1.07). The old curve also multiplied by a development factor, so the old effective output per head is not comparable term by term; the new table is checked end to end by the report.
- Above TL 7.8 is out of scope; no value is given.

**DEVELOPMENT_FLOOR and the output curve.** Deleted (see the census section above). Development only distributes TL, so it neither floors nor scales output; the Earth ratios above carry the whole per-person multiplier.

**Diffusion (`SELF_ADVANCE`, `MAX_LEAD`, neighbour pull).** Deleted by the census recompute. The leader table gives a leading-TL velocity of 0.0000125, 0.00013, 0.0003, 0.0005, 0.00072, 0.0016, 0.003, 0.011, 0.018, 0.0107 and 0.0218 TL per year over the spans from TL 0 to 9. The old own-advance rate (0.006 × development, so at most 0.0057 and typically 0.001–0.003) matched the leader velocity to TL 5.0 (0.003) and was 2–6× too slow after it (0.011–0.018); raising it would bring back the runaway the docs report after 1667. The schedule `L(year)` delivers these velocities by construction, so they are a consistency check, not a target to fit.

**Route spacing.** No source found. The existing `60 × √2^(TL − 2.93)` km form is kept (*design*: it is the earlier tuning on the converted unit), held at 324 km above TL 7.8 because it would exceed 1,000 km by TL 12 with no evidence.

**Unchanged and out of scope.** `TECH_LEVEL.urbanShare`, `largestCity`, `watts`, `stateHeld`, `sizePlan` already span TL 0–8+ with sources in `tech-levels.md`. Migration falloff, settlement thresholds and religion type weights are era-table values carried over (the leading-TL functions) with no source in the repo; Appendix A did not research them.

