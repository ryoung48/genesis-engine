# Tech levels

A generated world is requested by one number: the target tech level, the world maximum province TL (the **leading TL**) on the model's own TL0–TL12 scale. Everything else on this page follows from it. The code is `src/model/society/tech-level/` (`TECH_LEVEL`, with the province spread in `TECH_SPREAD`). The plan is `plans/archive/tech-levels.md`.

Every TL is named from one descriptor scale (`TECH_LEVEL.describe`), used by the slider and the hover. Each band has an index. Whole TLs from 0 to 7 have fixed indices, and the index is interpolated linearly in between:

| Index | Starts at TL | Descriptor | Hallmarks |
|---|---|---|---|
| 1 | 0 | Paleolithic | hunter-gatherers, stone tools, fire |
| 3 | 0.25 | Mesolithic | bows, fishing nets, dugout canoes |
| 6 | 0.63 | Neolithic | agriculture, herding, villages |
| 9 | 1 | Copper Age | copper tools, the wheel, kilns |
| 12 | 1.33 | Bronze Age | bronze arms, plough, writing, cities |
| 15 | 1.67 | Late Bronze Age | chariots, organized armies, long-distance trade |
| 18 | 2 | Iron Age | iron tools, coinage, masonry |
| 21 | 2.33 | Classical Age | professional armies, roads, concrete, watermills |
| 24 | 2.67 | Late Antiquity | siege engines, glassmaking, bureaucracies |
| 27 | 3 | Early Middle Ages | heavy plough, horse collar, windmills |
| 30 | 3.23 | High Middle Ages | castles, crossbows, clocks, gunpowder |
| 33 | 3.46 | Commercial Revolution | universities, banking, early firearms |
| 36 | 3.69 | Late Middle Ages | plate armor, blast furnaces, artillery |
| 40 | 4 | Renaissance | printing press, arquebuses, caravels |
| 45 | 4.17 | Age of Discovery | ocean navigation, matchlocks |
| 50 | 4.33 | Scientific Revolution | muskets, star forts, telescopes |
| 60 | 4.67 | Enlightenment | flintlocks, canals, early industry |
| 70 | 5 | Industrial Revolution | steam, factories, railways |
| 80 | 6 | Machine Age | electricity, combustion engines, aviation |
| 90 | 7 and above | Space Age | computers, nuclear power, spaceflight |

The TL number sets energy per person, urban share and city size; the descriptor only names it.

## Request and presets

`GenesisParams.targetTechLevel` is the **target**: the exact world maximum province TL, which is the number the generator slider shows (range 0 to 7.8, default 3.15 "Early Middle Ages", where Earth's leading powers sat in the early Middle Ages, `TECH_LEVEL.defaultTarget`). A requested maximum below 0.5 stands for a world before farming and is honoured: no province exceeds it, and the calibrated tables stay at their lowest row there. Every table on this page is keyed by the leading TL, as are the [government tables](../politics/government-types.md#shares-by-leading-tech-level).

The generator's preset chips are data only (`TECH_PRESETS`, `src/model/society/tech-level/presets/`): each sets the target to its `leaderLevel`, and `TECH_PRESETS.activeOf({ leaderLevel })` returns the last preset whose anchor is at or below the target so the matching chip lights up. Nothing in the simulation is keyed by a preset. Each anchor is the leading TL whose world population equals the old preset's population target.

| Preset | paleolithic | neolithic | bronze | iron | lateMedieval | earlyModern | industrial | information |
|---|---|---|---|---|---|---|---|---|
| Leading TL | 0 | 0.84 | 1.47 | 2.26 | 3.15 (default) | 4.4 | 5.4 | 7.8 |

Values that were once keyed by the derived era are continuous functions of the leading TL instead (migration falloff, whether nations exist, settlement thresholds, the religion type prior); their tables are in [growth, cities and tech level](growth-cities-and-tech.md#tables).

## The planet's own start year

The request does not pick an Earth date. It picks a level of progress, and the planet's own timeline decides when it gets there (`TECH_START`, `src/model/society/tech-level/start-year/`).

- **Progress.** The population-weighted average **farming age**: farm share × years since farming was adopted plus herd share × years since herding was adopted, from the mixed ways of life. Foragers count 0.
- **Target per leading TL.** Measured once on the Earth import (observed-climate farming with land expansion, 2026-11-21) at the anchor dates. Only these values come from Earth:

  | Leading TL | 0.5 | 1.4 | 2 | 2.5 | 3.15 | 4.1 |
  |---|---|---|---|---|---|---|
  | Average farming age | 0 | 2,429 | 4,050 | 4,871 | 5,580 | 5,997 |

  - **Leading TL 0.5** (Earth around 10,000 BCE) is the dawn of farming: its start is the first year anyone farms or herds. It is a design anchor, not an Earth-import measurement. Land that migration has not reached by then is still empty at the start. A world that never farms starts when its last province is settled.
  - **Above leading TL 4.1** the start is the planet's own leading-TL 4.1 year (searched at that level's yield) plus Earth's gap after 1500, used as a duration: 300 years at 5, 400 at 6.1, 450 at 7, 483 at 7.8.
  - **Below leading TL 0.5** the start is that first farming year minus Earth's gap before 10,000 BCE, used as a duration: 10,000 years at leading 0.25, when the Levant's Epipalaeolithic was under way ([Maher, Richter and Stock, 2012](https://doi.org/10.1002/evan.21307)), and 40,000 at leading 0, after modern humans left Africa about 60,000 years ago ([Mellars, 2006](https://doi.org/10.1073/pnas.0510792103)). Assigning these dates to these TLs is a design choice. The start never precedes the first settlement. A world that never farms counts back from its last settlement.
- **Search.** The timeline is scanned in 50-year steps from the first adoption to the horizon, taking the first step that reaches the target, then bisected to the year. Migration and farming run to year 10,000, so planets that farm late still reach their level. A planet that never reaches it starts at the horizon.
- **Evaluation.** A way-of-life reader prepares the year-independent land potentials and farm density capacity once per search. The clock aggregates province readings directly, retaining the Float32 rounding used by map fields without allocating a world field for each trial year. Prepared values belong to that search and are discarded before later farming changes.
- **Clock.** The search reads the farming state before the crop exchange, the modern-farming ramps and the livestock voyages (`FarmingResult.startClock`, the same pre-voyage clock that dates the ocean year), so the start year cannot depend on land those later steps fill in. Otherwise a world that reaches the ocean year would date its own start by farmland that exists only because of that start's ocean year. On the internal timeline, seed 1311714991 at 7.8 started at 7002 on this clock (7228 with the crop exchange counted, 7842 with the modern ramps counted).
- **Desolate crossing gates.** Generation spreads migration with open gates, then builds the farming start clock (`FARMING.startClock`, which stops before the crop exchange and voyages). Leading TL 2.0, 6.0 and 7.0 are dated with `TECH_START.targetYears` using that clock, province areas and the 10,000 horizon, independently of the requested starting TL. Migration then spreads again with those gate years and the full farming pass runs; only the second results supply the start year, population, cradles and calendar. There is no further iteration: the ungated clock deliberately determines the gates, even if the final farming clock changes. Targets that clamp to the same agrarian level, such as 6.0 and 7.0, share one farming-age search. `TECH_START.farms` shares the first-farming test used by `startYear`; when no non-desolate province farms or herds before the horizon, all three gates are infinite. The never-farming start-year rule remains the last settlement year. Gate years are internal migration years before calendar rebasing. See [desolate crossings](migration-and-settlement.md#desolate-crossings).
- **Users of the start year.** Settled land (arrival at or before the start, for every preset), the population weights, held land, TL starting points, and the map's default date.
- **Planet calendar.** Year 1 is the year the planet's own world reaches leading TL 2.5, where Earth's leading powers stood around 1 CE (`PLANET_CALENDAR`, `src/model/society/planet-calendar/`). Migration and farming are simulated on a fixed internal timeline, whose constants (first migration, sea voyages, the first farming) are the years quoted in their documents; every year they produce is then moved onto the planet calendar by one offset, so durations and order are unchanged. The start year, arrival, contact, farming and cradle years, history dates and map labels all use it. Dates are shown as BCE and CE.
- **Example.** The verification world (seed 14963991, 204,000 points) first farms in 10,302 BCE. It reaches leading TL 1.4 in 4748 BCE, TL 2.5 in 1 CE (by definition) and TL 3.15 in 937 CE. At TL 0.5 only 28% of its habitable land is settled.

## World population

`TECH_LEVEL.worldPopulation` reads the population at the request's **leading TL**, interpolating log-linearly between Earth anchors and staying flat beyond the ends:

| Leader TL | 0 | 0.5 | 1.4 | 2.0 | 2.5 | 3.15 | 4.1 | 5.0 | 6.1 | 7.0 | 7.8 | 9.0 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| People | 2 M | 4 M | 45 M | 115 M | 190 M | 285 M | 460 M | 1.0 B | 1.65 B | 2.5 B | 8.1 B | 10.4 B |
| Earth date | −50,000 | −10,000 | −3000 | −1000 | 1 | 900 | 1500 | 1800 | 1900 | 1950 | 2025 | ≈2080 |

So leaders at TL 7.8 mean today's 8.1 billion, and the default request (leaders 3.15) keeps about 285 million.

- **Sources.** 2 million at 50,000 BCE is from [Kaneda and Haub (PRB, 2022)](https://www.prb.org/articles/how-many-people-have-ever-lived-on-earth/), a rough benchmark with no demographic data behind it; TL 0.25 has no figure of its own and is interpolated. HYDE 3.1 totals through 2000, and UN World Population Prospects 2024 for 2025 and the plateau.
- **Leading TL for each date** follows the Earth leader table in `TECH_SCHEDULE`, except that 2025 is pinned at 7.8. These pairings are estimates.

`POPULATION.computePopulation` multiplies this by the **settled habitability score**: habitability × area summed over settled provinces only, normalised to Earth. Land migration hasn't reached at the start no longer counts toward the total.

## Province tech level

`TECH_LEVEL.assign` gives every settled province a TL; unsettled provinces have none. TL is relative: development decides who is ahead, and the final pass decides how far.

Generation runs in this order:
1. **Relative cities.** Cities are sized with every realm at the leading level and one neutral city profile (urban share 0.05, rank exponent 0.85). Government plays no part, so it cannot affect development or TL; it shapes only the final cities.
2. **Development.** `URBANIZATION.spreadDevelopment` radiates it from every city, hop by hop. It decays faster across borders, and carries on through stateless land at the foreign rate.
3. **State development** (`URBANIZATION.stateDevelopment`). This is the development TL actually uses:
   - **No capital core.** State provinces keep their city development as is. An earlier capital core (every capital seeding a 20,000-person town, 0.25, spreading at 75% per hop inside its realm) was dropped because TL then read development the map never showed: provinces displaying the 0.05 floor read 0.15–0.25 and got TL about 2.2.
   - **Distance from the migration source.** Every state province, towns included, loses `0.5 × rank` of its development, where `rank` orders state provinces by migration arrival from 0 (nearest the source) to 1 (the latest frontier). Ranking keeps the full range whatever the world's settlement dates. One halving of development is about one TL gap in the stretch below, but the stretch floors development at 0.05, so provinces already near the floor barely move. On seed 14963991 at target 3.15 the mean TL of the latest-settled fifth fell from 1.37 to 1.28. The 0.5 is a design value. The displayed development map comes from the final city pass and shows this only through TL.
   - **Frontier loss.** A state province with no urban population loses 15% for each stateless neighbour, so rural frontier marches sit below the interior. Provinces with a town or city are exempt.
   - **Stateless land** keeps none of the development that leaked into it. It rises only by being pulled from more advanced neighbours, so it stays behind the states it borders.

   The 15% loss is a design value.
4. **Province TL** from that state development, through the steps below.
5. **Capital tech adjustment.** [Government types](../politics/government-types.md#capital-tech-adjustment) are exchanged or replaced to meet capital TL bounds, then colonies are chosen and given colonial types.
6. **Final cities.** Cities are resized using the adjusted government and the existing province TL.

**Steps inside `TECH_LEVEL.assign`:**

1. **Development is the input.** Province TL comes straight from its state development; there is no starting value or spin-up. Way of life enters only through the caps below. The spin-up (starting points from farming age, then the history diffusion rule) was dropped because its neighbour pull flattened each realm toward its oldest-farming provinces, leaving development a few hundredths of a TL.
2. **Log-development stretch.** TL is piecewise linear in log2(development) through three anchors (top development → leader target; 0.45 → target − (0.85/0.8) × gap; 0.05 floor → target − (2.15/0.8) × gap), clamped at 0 and at each province's way-of-life cap.
   - **Rule.** TL is read off log2(development) through three anchors, linear between them: the most developed settled province sits exactly on the **leader target** (the world's maximum; it is state land, so uncapped), development 0.45 sits 1.0625 gaps below it and the 0.05 floor 2.6875 gaps below, where a gap is the leading TL minus the typical province's lag (the lag table below). At the default (target 3.15, gap 0.8) that is TL 2.3 at 0.45 and TL 1 at the floor: steep just below the leaders, levelling off toward the floor. These anchors are the user's choice; a constant 0.4–0.5 TL per halving of development left realms too bunched. If the top development is 0.45 or less, the middle anchor is dropped.
   - **Floor.** Development is floored at 0.05, the lowest value the urbanization curve gives a settled place (1,000 people). It also keeps stateless land, at development 0, finite: those provinces sit at the floor level before their caps.
   - **Why not a straight line.** The earlier line through the mean and the top had a slope of about 1 TL per unit of development, so realms at less than half the leader's development ended up only about 0.25 TL behind. The log-development anchors spread weak land much further.
   - **Expected values** (leading TL 3.15, top development 0.95):

     | Development | 0.95 | 0.45 | 0.20 | 0.10 | 0.05 |
     |---|---|---|---|---|---|
     | TL | 3.15 | 2.3 | 1.8 | 1.4 | 1.0 |

     The typical province sits below the leader by the lag, and capped foragers and stateless land pull it further below.
   - **Contact lag (tried, removed).** A contact-lag front from the leading realm, capping TL by contact distance and calibrated to Comin & Hobijn (2010, AER 100(5)) and the ORBIS sea-to-land speed ratio, was tried at generation and removed: development already sets most of the gap, so it barely changed TL. It is deferred to the history sim, where catch-up over time matters.
   - **Rural smoothing.** After the stretch, each settled province with under 1,000 urban people blends toward its neighbours: new TL = 0.5 × own + 0.5 × the mean of its settled neighbours' TL, for 2 passes, then clamped at 0 only: caps are not applied again, so capped forager pockets and stateless edges soften toward their neighbours instead of staying hard islands. Towns and cities (1,000+ urban people) are never changed but count as neighbours. It crosses realm borders and stateless land, because the hard edges were at frontiers. The province holding the maximum is left fixed, so the world maximum still equals the target exactly (averaging can only lower a province below it). Two passes and half weight on itself are the simplest values that soften one-province edges without flattening regions; the 1,000 threshold is the town cutoff.   - **Way-of-life caps.** Foragers are capped wherever they have no town, inside realms too; stateless farmers and herders are capped by density; state farmers and herders, and any province with 1,000+ urban people, are uncapped. Foraging peoples under nominal state rule (Inuit, interior Aboriginal Australians, Amazonian and Kalahari peoples around 1900–1950) kept stone-age technology; without this, worlds at high targets lost their whole low tail, since almost all land is state-held by then. Capitals are never forager-majority, and no cap spreads to neighbours, so realms' centres are unaffected.
     - *Foragers* (forage share above 50%, under 1,000 urban people, in or out of a realm) are capped by their land's forager density `d_f`, read on log10 between these anchors (densities after Kelly, *The Lifeways of Hunter-Gatherers*, 2013):

       | `d_f` (people/km²) | ≤ 0.03 | 0.5 | ≥ 1 |
       |---|---|---|---|
       | Cap | 0.2 (Paleolithic) | 0.6 (late Mesolithic) | 0.95 (late Neolithic) |

       Sparse desert and tundra bands (Western Desert, interior Inuit, 0.01–0.03/km²) stay Paleolithic; inland foragers (Hadza, rainforest foragers, 0.2–0.4/km²) top out in the Mesolithic; only rich coast and river foragers (Northwest Coast, Jōmon, 0.5–1+/km²; the model doubles `d_f` there) reach the Neolithic.
     - *Stateless farmers and herders* are capped by their people per km² (`density` of `FARMING_WAY_OF_LIFE.wayOfLife`), read on log10 between these anchors (European prehistoric densities after Zimmermann, Hilpert & Wendt 2009, *Human Biology* 81):

       | People/km² | ≤ 1 | 10 | ≥ 50 |
       |---|---|---|---|
       | Cap | 0.95 (late Neolithic) | 1.67 (Late Bronze Age) | 2.3 (Iron Age) |

       About 1/km² is early Neolithic farming or mobile pastoralism; 10/km² is tribal Bronze and Iron Age Europe (5-15/km²); 50/km² and up is the densest pre-state chiefdoms. Caps apply only to the province itself; an earlier easing that spread caps +0.5 TL per hop into neighbouring land was removed because it capped capitals near forager pockets and realm edges below their own countryside.
   - **Shape.** The process decides it: development through the stretch, way-of-life caps and rural smoothing, long tails included. Generation TL uses no diffusion.
   - **Lag.** The typical province trails the leader by an amount interpolated from these anchors, which from 3.15 up are estimates from Earth dates (`LEADER_LAG`):

     | Leading TL | ≤ 1 | 3.15 | 4.1 | 5 | 6.1 | 7 | 8.2 | 8.8 | 12 |
     |---|---|---|---|---|---|---|---|---|---|
     | Lag | 0 | 0.8 | 1.1 | 1.2 | 1.1 | 1 | 0.9 | 1 | 0 |

     Below 3.15 the lag narrows in a straight line, so the floor of the stretch stays at TL 1, where the user set it for the default. Earth's lag there is wider (about 0.9 at 1.4), and it was once used in the stretch too. That put the floor below TL 0, so as soon as an early world had one town, every province without one read TL 0, farmers included: at 1.47 the average person on seed 14963991 lived at TL 0.01. Foragers and stateless farmers still trail through their caps. Measured on seeds 14963991, 20251107 and 77031 (2026-12-24), the median province at 1.47 sits at TL 0.52 to 0.67, 0.8 to 0.95 behind the leader, and the average person at 0.9 to 1.2. The default start is unchanged.

## Energy and Kardashev

`TECH_LEVEL.watts` gives energy per person, interpolated in log space. TL0–TL8 follow Morris's energy capture per person; TL9 and up extrapolate at ×2.5 per rung.

| TL | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W/person | 250 | 600 | 1,000 | 1,200 | 1,600 | 3,000 | 5,000 | 8,000 | 10,000 | 25,000 | 60,000 | 150,000 | 400,000 |

- **No heating term.** Heating fuel measures cold, not capability.
- **World power.** `TECH_LEVEL.worldPower` sums population × watts and returns Sagan's K = (log10 W − 6) / 10.

## Urban share and city size

The final city sizes use each realm's capital TL (`TECH_LEVEL.realmLevels`, `URBANIZATION.cityLimits`); a realm's TL is never a population average. The history simulation starts from this generated urban population and development.

- **Urban share.** A realm's share is `urbanShare(capital TL) × U_gov / Ū`, capped at 85%. Ū is the population-weighted mean government `U`, so governments shift realms around the TL level without moving the world mean.

  | TL | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8+ |
  |---|---|---|---|---|---|---|---|---|---|
  | Share | 0 | 4% | 10% | 8% | 12% | 30% | 45% | 65% | 80% |

  Sources: Bairoch; UN World Urbanization Prospects 2018. The TL3 dip is Europe's post-Roman de-urbanisation.

- **No towns in foraging land.** A province where most people forage (`FARMING_WAY_OF_LIFE.foraging`, forage share above 50%) gets no urban population unless it is its realm's capital. The realm's urban total still comes from its whole population, so its cities concentrate in farming and herding provinces. Without this, at high targets almost every foraging province held 1,000+ urban people, which exempted it from the forager TL cap and rural smoothing and left large forager areas at Machine Age.
- **City-size cap.** The largest city interpolates log-linearly: TL1 80 k, TL2 1 M, TL3 1 M, TL4 1.1 M, TL5 2.3 M, TL6 6.5 M, TL7 16 M, TL8+ 37 M (Chandler; UN WUP 2018). The cap for a realm is that value ÷ 2.5 × the realm factor `min(2.5, (realm population / 10 M)^0.3)`, so only the biggest realms reach it.
- **History.** The history census uses the same tables and recomputes TL from development each year; see [growth, cities and tech level](growth-cities-and-tech.md#tech-level-through-a-run).

## State-held land and realm sizes

The start's state-held share of settled land (`TECH_LEVEL.stateHeld`) is interpolated by the leading TL. Procedural nation placement uses the country-count shares and conditional area means from [nation size calibration](../politics/distribution-history.md#measured-targets). It maps the leading TL to the corresponding reference year and projects the historical distribution onto the state-held area in units of 10,000 km². Thus a larger state-held area produces more target nations at the same reference profile. Placement grows each nation by the physical area of its provinces; indivisible provinces, available capitals and geography can prevent an exact match. `TECH_LEVEL.sizePlan` supplies the fallback province-count profile for callers without physical areas.

**State-held share:**

| Leading TL | 0 | 0.84 | 1.4 | 1.472 | 1.76 | 2 | 2.5 | 2.855 | 3.15 | 3.296 | 4.662 | 6.19 | 7.8 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Share | 0 | 0 | 0.002 | 0.005 | 0.02 | 0.05 | 0.3285 | 0.3669 | 0.4635 | 0.4682 | 0.7191 | 1 | 1 |

- Measured from EU4 extended-timeline owned area over 113.80 M km² of habitable land, at 2, 476, 867, 1066 and 1701.
- 1914 and 2025 exceed the habitable area, because EU4 owns land the model counts as desolate, so they are capped at 1.
- **Early states.** The 0.84 anchor has no state-held land. The 1.4 anchor (associated with 3000 BCE in the population table) holds 0.2% of settled land; 1.472 holds 0.5%, 1.76 holds 2%, and 2 holds 5%. These are design estimates rather than measured global shares. [Spencer (2010)](https://pmc.ncbi.nlm.nih.gov/articles/PMC2867764/) places early state formation at Uruk around 3500 BCE and Egypt's unification around 3100 BCE; [Heldring (2025, revised 2026)](https://www.nber.org/system/files/working_papers/w34370/w34370.pdf) lists Uruk at 200–2,100 km² and early Egypt at 50,000–110,000 km². The 0.2% anchor represents roughly 200,000 km² on a world with 100 million km² of settled land, allowing several early states at the model's coarse province resolution. Intermediates provide a gradual transition to the existing 2 CE anchor; neither the exact percentages nor a worldwide count are archaeological measurements. Settled stateless communities still exist without a nation.
- The procedural historical-profile clock maps leading TL 0.5 to 10000 BCE, 1.4 to 3000 BCE and 2 to 1000 BCE, consistent with the population anchors above. These dates select reference profiles; the planet's own start year remains independently computed.

**Fallback realm-size shares** (% of state-held land; buckets in provinces of about 10,000 km²):

| Leading TL | Anchor | 1 | 2–4 | 5–9 | 10–24 | 25–49 | 50–100 | 101+ | 101+ upper bound |
|---|---|---|---|---|---|---|---|---|---|
| 0.84 | Neolithic weights | 50.0 | 35.0 | 15.0 | 0 | 0 | 0 | 0 | 250 |
| 1.472 | Bronze weights | 19.38 | 34.26 | 21.80 | 11.76 | 12.80 | 0 | 0 | 250 |
| 2.5 | EU4 2 CE | 1.55 | 12.15 | 15.62 | 16.85 | 12.20 | 7.74 | 33.89 | 533 |
| 2.855 | EU4 476 | 1.67 | 10.77 | 12.85 | 13.71 | 15.41 | 13.68 | 31.91 | 280 |
| 3.15 | EU4 867 | 1.44 | 9.14 | 12.25 | 18.53 | 21.90 | 23.32 | 13.42 | 250 |
| 3.296 | EU4 1066 | 2.63 | 9.44 | 12.83 | 24.79 | 15.13 | 10.93 | 24.25 | 224 |
| 4.1 | EU4 1500 | 2.94 | 8.85 | 10.99 | 24.79 | 12.54 | 15.66 | 24.24 | 293 |
| 4.404 | EU4 1600 | 2.05 | 5.91 | 8.23 | 17.90 | 12.78 | 7.27 | 45.85 | 450 |
| 4.662 | EU4 1701 | 1.62 | 4.49 | 7.18 | 12.18 | 10.35 | 9.46 | 54.71 | 648 |
| 6.19 | EU4 1914 | 0.41 | 1.10 | 1.14 | 4.99 | 4.22 | 11.37 | 76.76 | 595 |
| 7.8 | EU4 2025 | 0.30 | 0.62 | 1.23 | 4.05 | 6.90 | 14.26 | 72.64 | 598 |

- **EU4 rows** are country count × conditional mean size from [nation size calibration](../politics/distribution-history.md), renormalised to land. Colonies and company holdings count as their own realms. The 1500 and 1600 anchors follow the population table's leader levels: 4.1 at 1500, and 4.4 at 1600, interpolated toward 5.0 at 1800.
- **Neolithic and Bronze rows** are the old era weights and have no recorded source. The old Iron Age weights were dropped.
- **Above leading TL 7.8** the 2025 shape is held flat. The profile interpolates between the 1914 row (6.19) and the 2025 row.
- **101+ upper bound.** `NATIONS` spreads a bucket's realms evenly between its bounds, so the bound is 2 × EU4's mean 101+ size − 101.
- **History run.** The history run's `TARGET_PROFILE` reads these same tables at the current leading TL, so its first row at the default 3.15 is exactly the 867 row.

## Map mode and report

- **Map mode.** Population → **Tech level** colours provinces on a continuous ramp over the world's TL range. Hovering shows TL, rung and watts per person.
- **Report.** `pnpm report:history` records a `techLevel` block: the request, settled score, total, population-weighted mean, SD, P5, P50 and P99, the Spearman correlation with log density, watts per person, K and the generation-time urban share.
- **Earth.** The Earth import has no generated development, so it gets no province TL and the map mode is hidden there. The Earth farming diagnostic (`HISTORY_FARMING_EARTH=1`) adds the import's settled score and its totals at leading TL 4.1 and 7.8.
