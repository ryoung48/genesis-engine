# Migration and settlement

Scope: `:history`. Source: `src/model/society/migration`, `src/model/society/migration/sea-links`, `src/model/pipelines/post-elevation`, `src/model/history/sim/engine/events/population`.

Every habitable province has one dated first settlement, computed once while the world is generated. The yearly census then replays those dates, so land nobody has reached yet is empty, and everything the simulation does afterwards reads the result.

Procedural history and Earth imports use the arrival field from `MIGRATION.compute`. The pass also sets each province's `areaKm2`; Earth imports use the Omo Kibish origin hint.

## Arrival field

`MIGRATION.compute` runs one earliest-arrival search from a single origin. The origin is settled at 79,999 BCE. Settlers within 1,000 km of it spread from the start; settlers beyond that leave no earlier than 65,000 BCE, the time modern humans left Africa (about 70 to 60 thousand years ago). The 1,000 km homeland radius is the scale of the origin's own highland and rift region (Omo Kibish to the Ethiopian highlands), which was occupied well before the dispersal; a larger radius lets the front pass the Levant before its 55 to 45 thousand year window, because the model's early speed leaves no room for a head start.

- **Suitability** is a province's habitability per land region, divided by the 95th percentile of that value over non-desolate provinces and clamped to 1. The percentile keeps a few exceptional provinces from slowing the whole world.
- **Origin** is the province in the most habitable land component whose neighbourhood scores highest on suitability, weighted by area and by the share of that area with water access; seeded ties break on a hash.
- **Land links** join adjacent provinces on the same landmass. Province adjacency also contains links across water, which are ignored here; water is crossed only by sea and shelf links, and only between different land components (below), so a bay on one landmass never becomes a faster route than walking round it. **Desolate land is transit only.** Direct hops join every pair of habitable provinces connected through desolate intermediate provinces. Walking distance is the shortest province-seed path over the existing walk edges, timed at suitability 0 with no river or lake bonus. The leading steps whose departure province is within the 1,000 km homeland are timed first; the remaining distance uses the dispersal-year floor. Desolate provinces never enter the arrival search or settlement chain and retain sentinel arrival years. Crossing hops inherit the source's contact year and arrival tier and have edge kind land. Walk components still include desolate provinces, so sea and shelf links join only different walk components; a closed belt does not enable sailing around it on the same component. `GenesisProvinces.landmassId` still describes non-desolate land only. Settlers cover 0.55 kilometres a year times a speed factor `0.3 + 0.7 × mean suitability`, and 1.25 times that along rivers and lakes. The floor of 0.3 stands for foragers crossing cold, arid or otherwise marginal land at about a third of the pace of rich land; the old response (suitability itself, floored at 0.05) made a tundra crossing take about ten times longer than a savanna one and delayed Beringia by roughly ten thousand years. The early rate was lowered from 0.7 to 0.55 to compensate, calibrated on the Earth reference dates: the Levant, India, Laos and Sunda stay in window while Siberia and Europe come 10 to 25 thousand years closer to theirs. From 10000 BCE the speed rises smoothly (a smoothstep in the year) until, at 1500, it reaches fifty kilometres a year times the speed factor, about ninety times the early rate. The rise stands for the spread of farming and then of faster travel. A crossing is timed by the progress integral of the speed, so a walk that starts before the rise is accelerated as it goes. The early rate and the departure year are calibrated to the Earth dispersal maps (Stringer; Wells; National Geographic Genographic): Australia about 50 thousand years ago, Europe 45 to 35, Alaska 20 to 15, South America 15 to 12.
- **Sea links** join the nearest shores across open water. The corridor length is the water between the two coasts: the path through ocean cell centres, with the first and last legs from land centre to ocean centre counted only to their midpoint, where the Voronoi coast lies. Ocean cells are much larger than land cells in the deep ocean, so the coast placement is only as precise as the land cells beside it; the report still counts links within one mesh spacing of the first three knots below. A crossing takes `max(departure, capability year) + 100 + length / 10` years.

The arrival field is the foragers' front. Final farming arrival and way of life wait for it; an initial ungated farming pass supplies only the crossing gate clock: see [farming arrival and way of life](farming.md).

A sea crossing cannot start before the capability year for its length, which rises smoothly with length: linear in the logarithm of the length between these points, constant below the first and above the last.

| Corridor | Capability year | Basis |
|---|---|---|
| 130 km | 65,000 BCE | Timor to Sahul, about 90 km, crossed 65 to 50 thousand years ago |
| 185 km | 5000 BCE | Cuba and the Greater Antilles, settled about 5000 to 3500 BCE |
| 850 km | 1000 BCE | Lapita voyaging from Island Melanesia into Fiji, Tonga and Samoa |
| 3,000 km | 800 CE | Open-ocean voyaging into East Polynesia and Hawaii, about 1000 to 1300 CE |

A large landmass is easier to find than a small island, so the length used for the capability year is the corridor divided by `1 + 2 × log10(destination landmass area / 1,000,000 km²)`, never below 1. Landmasses under a million square kilometres are unaffected, so Hawaii, Tahiti and New Zealand keep their dates; a continent across 3,000 km of ocean behaves like a shorter crossing. The factor 2 is calibrated: with it Earth's reference dates still fit while continents on generated worlds start filling earlier.

**Small islands settle late.** (Landmass here means a land component, so land joined across desolate ground counts as one.) A dead-end small island is one that no later-settled landmass depends on for its own route (the origin's landmass and any landmass on the way to a larger one do not count; a route back to an earlier-settled landmass does not count either). Its earliest settlement year is `-11700 + f × (-500 − (-11700))`, where `f` is the linear fraction of `log(30,000 km² / area)` over `log(30,000 / 2,000)`, clamped to 0 to 1: landmasses of 30,000 km² and above are unaffected, and the date reaches 500 BCE at 2,000 km² and below. Every province of the island is delayed by the same amount, so the order inside it is kept; provinces elsewhere that were routed through it fall back to an earlier ancestor. Pleistocene foragers crossed to Sahul and Wallacea but left no secure trace on small Mediterranean islands before the Holocene (Cherry 1990; Cherry and Leppard 2018), so island chains that lead on to a large landmass are left alone and only the dead ends wait. 30,000 km² is just above Sardinia and Cyprus-scale islands, 11,700 BCE is the start of the Holocene (Walker et al. 2009), and 2,000 km² with 500 BCE puts the smallest islands (Canaries, Balearics) in the late Holocene. The rule is a crude stand-in: it also delays New Ireland and the Solomons, which were in fact settled in the Pleistocene along intervisible chains, and Malta, which here sits on Sicily's landmass.

The knots are calibrated to these dated settlements, and there are no tiers: the arrival tier recorded for reports is the number of the knot interval the crossing falls in. A corridor measured a few tens of kilometres wrong moves the date smoothly rather than across a gate.

- **Shelf links** join shores across ocean regions at or above −60 m. A shelf link is crossed at land speed with no sea delay when the departure is before 9500 BCE, and is an ordinary sea link afterwards. Sea level stayed below −60 m for most of 80 to 12 thousand years ago and passed it near 11.5 thousand years ago (Lambeck et al., 2014, PNAS 111:15296). One fixed threshold stands in for a level that ran from about −40 m to −120 m, so links that exist only at the last glacial maximum are left out. The shelf crossing time is the earlier of the land and sea times; because a link only ever closes, leaving later never helps and the search stays valid.

**Calibration result.** Against the 49 Earth reference dates (`src/test/earth/migration-compare.diagnostic.smoke.test.ts`) the three changes take the field from 15 within window and a mean absolute error of 9,866 years to 17 within and 5,674. Sunda and Sahul hold at 6 of 10, the Mediterranean islands move from about 50 thousand years early to within 1 to 5 thousand years of their windows (Crete and Sardinia inside), and Pacific, Caribbean, Levant, India and Laos keep their dates. Southern Africa (about 59,000 BCE) is limited by the early spread rate, not by the departure year.

**Desolate crossing result (2026-11-30).** With all gates open, arrivals match the previous implementation exactly on Earth (12,380 provinces, 11,132 habitable) and the 204,000-point procedural world (seed 14963991). Gates delay 131 Earth provinces by 12–7,461 years and 879 procedural provinces by 1–2,241 years, with no newly unreached land. These are internal timeline comparisons, before calendar rebasing. The current Earth reference diagnostic is unchanged at 9 of 50 sites within their windows and a mean absolute error of 10,077 years; no reference site's year changes. This captured baseline differs from the earlier diagnostic figures quoted in the plan and calibration notes. Results are in `stats/desolate-gates/earth-{before,after}.json` and `equivalence.json`. Individual migration passes took about 2.9 seconds on Earth and 3.3 seconds on the procedural world during the comparison, which also ran the old migration for verification; total generation in that instrumented run was 44 and 55 seconds respectively. These timings include diagnostic overhead and concurrent test load. In the separate 300-year history report, generation increased from 37.74 to 42.60 seconds (4.86 seconds, 12.9%), consistent with an extra migration and farming pass plus clock searches. The start year remained 937, initial population increased 0.14%, and the report recorded no validation violations. Earth's affected-province count falls within the plan's rough tens-to-200 expectation; the procedural world was unmeasured beforehand and mostly sees small delays (median 12 years, 90th percentile 24).

### Desolate crossings

| Continuous desolate width | Required leading TL |
|---|---|
| Up to 100 km | None |
| Up to 250 km | 2.0 |
| Up to 500 km | 6.0 |
| Any longer crossing | 7.0 |

Limits are inclusive and never interpolated. One table applies to desert, ice and heat. Width is the shortest path through land cells belonging to desolate provinces, counting the first and last habitable-to-desolate legs to their midpoints, as for sea links. Width and walking distance are minimised separately. If no cell path joins a province pair, its walking distance supplies the width. A habitable province, including a river province that escapes the hyper-arid classification, splits two crossings.

Departure is the later of source arrival and the required gate year; walking then uses the existing suitability-0 speed integral. A closed crossing is skipped. Generation prepares the gate-independent migration inputs once (`MIGRATION.prepare`, including water links and crossing pairs), spreads with all gates open, dates leading TL 2.0, 6.0 and 7.0 with `TECH_START.targetYears` on `FARMING.startClock`, then spreads again with those gate years and runs the full farming pass. Only the second results feed site scores, cradles, population, the start year and calendar. The gate clock remains on the internal timeline and does not depend on the requested starting TL or iterate toward the final farming clock. If `TECH_START.farms` is false, every crossing over 100 km stays closed forever. A level not reached within the 10,000 horizon cannot enable an arrival within that horizon. In the verification run Earth's internal gates were 4988, 7836 and 7895; the procedural world's were 75, 3020 and 3079.

The 100 km open width represents roughly four days at an assumed 25 km/day and one province across. The 250 km/TL 2 step represents better supply organisation; 500 km/TL 6 uses the proposal's Greenland-crossing analogy, and unlimited width at TL 7 represents Space Age transport. These are shared design choices rather than climate-specific empirical limits. Sea, shelf, contact and habitability rules are unchanged.

Each province keeps its arrival year (an integer; 2,147,483,647 when the search never reaches it or reaches it after 2025), its predecessor, the kind of link that reached it and the arrival tier. `migrationWave` is `(arrival + 79,999) / (2025 + 79,999)` clamped to the unit interval, and −1 for unreached land. Culture, religion and government read the wave unchanged; population falloff does too, except at the arrival-driven start (below).

Each reached province also has a contact year: the first year from which routine voyages span every sea crossing on its migration path from the origin. A land link, or a shelf link before the shelf closes, passes the predecessor's contact year on; a sea link takes the later of the predecessor's contact year and `seaCapabilityYear` of the raw crossing. Arrival over sea divides the crossing by `targetReach`, because a large landmass is an easy target for a one-way voyage; contact uses the raw distance, because a lasting connection needs the voyage made routinely. On the verification world the later continents are reached through single 1,718–2,071 km crossings, contacted between about 5 and 270 CE, against 460 km or less inside the origin's network. Unreached land gets the sentinel. Statehood uses it through `TARGET_PROFILE.contactShare` ([land status](../politics/land-status-and-targets.md)).

Unreached land is **uninhabited**, never desolate: it stays part of the world, empty until its settlers arrive or for good.

## Cradles

`MIGRATION.cradles` selects up to eight independent agricultural origins, reviewed every 100 years from 3300 BCE. A province qualifies once it has been settled 2,000 years (the time for a region to support a state) and lies at least `2000 × radius / 6371` km from every earlier cradle, so cradles keep to separate regions at any planet size. Candidates rank by site score times `min(settled years / 2000, 2)` times `min(distance to nearest cradle / spacing, 2)`. The site score is `PLACEMENT.nationPlacementScore` for a one-province state.

## Settlement in the run

`POPULATION.runPopulation` settles every province whose arrival year has come, in arrival order, before the census grows anything:

- the province changes from uninhabited to stateless, dated 1 January of its arrival year;
- it receives rural population from its predecessor, `predecessorRural × w / (w + w_pred)` with `w` the habitability, so population is conserved;
- it takes the predecessor's knowledge.

Cultures and religions cover every habitable province, so a province already has its culture and a name when settlers arrive, and land that is never reached still has both. Uninhabited provinces have no population, are skipped by the yearly growth and development passes, and cannot be founded on or absorbed.

## Starting settlement and states

At the start the settled land is the provinces with `arrival ≤ start year`, where the start year is the planet's own year for the requested [tech level](tech-levels.md#the-planets-own-start-year). The start and arrival years are then moved onto the [planet calendar](tech-levels.md#the-planets-own-start-year); the years quoted for the search in this document are on its internal timeline. `MIGRATION.heldCore` takes `round(h × settled)` of them as state-held, with `h` the [tech level](tech-levels.md#state-held-land-and-realm-sizes)'s state-held share (46.35% at the default 2.35), grown from the active cradles plus core seeds spaced a cradle spacing apart over all settled land, with each landmass's count weighted by contact age; the rest of the settled world starts stateless. If nothing seeds the search, it starts at the origin.

Population at this start replaces the wave falloff with farming carrying density: each settled province's weight is `FARMING_WAY_OF_LIFE.wayOfLife` density at the planet's start year × area, renormalised to the total from the [tech level](tech-levels.md#world-population) times the settled habitability score, so a province's share follows its way of life, its yield and how long it has farmed (see [farming](farming.md#carrying-density)). This replaces the earlier settlement-age factor `1 − exp(−age / 4,400)`, which counted years since first arrival and so gave long-settled forager land full density. Other eras keep the wave falloff. See [land status and targets](../politics/land-status-and-targets.md). Other eras keep their wave percentiles.

## Report

The Population map mode has Density, Migration, Development and Knowledge children in the overlay controls (see [Density colors](#density-colors) below). A child is offered only when the displayed world carries its data (`getAvailablePopulationModes`): Migration needs the arrival field, Development and Knowledge need the per-province development and knowledge arrays, and Density needs only population. If the selected child becomes unavailable (for example after loading another world), the selection falls back to Density. Migration colors the **arrival ramp**, not the arrival years: `MIGRATION.rampYears` ranks the reached provinces by arrival year (ties by province index) and spaces the ranks evenly, so the origin keeps 79,999 BCE and the k-th of the other n − 1 gets `ceil(−65,000 + (k − 1) / max(1, n − 2) × (1300 + 65,000))`. The ramp is a display field derived from the arrival years, which are unchanged; it has the same order as the search but not its dates. It ends at 1300 CE, the end of the Polynesian settlements in the Earth diagnostic's reference table (New Zealand 1250 to 1300). The color runs from blue (earliest) through green and yellow to red (latest), scaled from the earliest ramp year to the 98th percentile of reached provinces. Hover details show the arrival year and the ramp year while this mode is active. Unreached and desolate land stays neutral. This mode is available without debug map modes, on procedural worlds and Earth imports alike. Earth imports offer Density and Migration but not Development or Knowledge, because their history is real data and no simulated development or knowledge field exists for them.

Population also offers Farming and Way of life children when the world carries the farming field (see [farming](farming.md)).

The detailed history report records the origin, cradles, link counts per kind (land includes direct desolate crossing pairs as well as adjacent habitable links), sea length quantiles, the gate-sensitivity counts, the suitability scale, and the shares settled at the start, uninhabited at the start and never reached.

### Density colors

Density colors the province population divided by the province land area in inhabitants per km² (`getProvincePopulationDensity`), whatever unit system the hover text uses. The scale is fixed and absolute, so maps of different worlds and dates are directly comparable; it is never rescaled to the world's own maximum. The bins and colors are those of the HYDE 3.1 population density legend (Klein Goldewijk, Beusen & Janssen 2010), with the colors sampled from the published legend. Bins are half-open on the continuous density, lower bound inclusive:

| inh/km² | Legend label | Color |
|---|---|---|
| [0, 1) | < 1 | white at 0, fading linearly to `#fbe15e` at 1 |
| [1, 6) | 1 - 5 | `#fbe15e` |
| [6, 11) | 6 - 10 | `#fccb47` |
| [11, 31) | 11 - 30 | `#f5ab30` |
| [31, 51) | 31 - 50 | `#df8421` |
| [51, 101) | 51 - 100 | `#a95524` |
| [101, 500) | 101 - 500 | `#862e1a` |
| [500, ∞) | > 500 | `#5a0f0d` |

Below 1 inh/km² the color is not a flat bin: it runs from white at zero to the 1–5 yellow at 1, so empty and near-empty land reads as white. HYDE's legend uses a flat grey here; the fade departs from it. Desolate land keeps its separate warm neutral grey, so uninhabitable land stays distinguishable from sparsely settled land. The Difference variant is unchanged and still scales to the largest absolute difference.
