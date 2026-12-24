# Land status and realm-size targets

Scope: `:history`, the history run from any leading-TL start. Source: `src/model/history/sim/targets`, `src/model/history/sim/engine/land-shares`, `src/model/history/sim/engine/events/statehood`, `src/model/history/sim/engine/state`, `src/model/history/record/status`.

Every non-desolate province is in exactly one of three statuses, at the start and on every later date. The simulation also tracks a target profile keyed by the leading TL for how much land states hold and how big their realms are. Only the state-held share is enforced; realm sizes are reported against the profile and shaped by the natural brakes below. Ownership is never edited directly.

## Statuses

| Status | Meaning | Population | Sovereign |
|---|---|---|---|
| uninhabited | settlers have not arrived | none | none |
| stateless | settled, under no state | yes | none |
| state-held | inside a sovereign's realm | yes | yes |

Desolate land is a fourth, physical kind that never changes. A province is desolate when its seed cell is too hot (wet-bulb 31 °C), has no month with liquid water, or has a hyper-arid water balance and no river; see [habitability gates](../../climate/habitability.md). No biome or climate-zone list is involved. In the engine, `uninhabited` and `stateless` are two Uint8 arrays, and every uninhabited province is also marked stateless so that every code path that skips sovereign-less land skips unreached land too. The status read by the record, the report and the map is derived: uninhabited if the first array is set, else stateless if the second is, else state-held. A yearly validation counts provinces that break this (a populated uninhabited province, a stateless province with a sovereign, a state province without one); the count must be zero.

Status changes are journalled per province. Settlement turns uninhabited into stateless; founding and absorption turn stateless into state-held. Nothing returns land to statelessness, because the target never decreases. The record keeps a `status` event per province, and a world frame carries `provinceStatus` for the scrubbed date (null for Earth records).

## Target profile

`TARGET_PROFILE.at({ leaderLevel, habitableProvinces })` returns the state-held share `h` of habitable provinces, the share of state-held provinces in each realm-size bucket, and the size ceiling, all keyed by the leading TL (`state.leaderLevel`, which follows the planet's own leader schedule). The curves are the generator's: `h` is `TECH_LEVEL.stateHeld` and the size shares are `TECH_LEVEL.sizePlan`, so a start at any leading TL from 0 to 7.8 reads its own row and the run moves along the same tables as it advances. Both tables are in [tech levels](../population/tech-levels.md#state-held-land-and-realm-sizes). Everything is a percentage; no absolute count is a target, because counts change with the point count and shares do not. A **realm** is one sovereign with everything held under them: their own land and all their diplomatic vassals' land.

Buckets: 1, 2–4, 5–9, 10–24, 25–49, 50–100 and 101+ provinces.

The ceiling is a hard cap on one realm, not part of the distribution, and it steps with the leading TL (the Earth years are only where each step was measured):

| Leading TL below | 2.855 | 3.296 | 4.662 | 6.19 | above |
|---|---:|---:|---:|---:|---:|
| Ceiling (provinces of the 10,974-province reference world) | 500 | 809 | 1,870 | 2,014 | 2,189 |
| Earth year | 476 | 1066 | 1701 | 1914 | |

It is scaled by the habitable province count over 10,974 (the non-desolate provinces of the 204,000-point verification world).

Sources:

- **State-held share at 867** is measured from the EU4 extended timeline: 52.75 million km² owned of 113.80 million km² habitable, which is the 132.73 million km² of mapped land minus 14.26% removed as desolate-equivalent (1,822 of the 12,775 provinces of the 204,000-point verification world, seed 14963991, under the former climate-zone rule; the habitability gates give a different generated desolate share, and the target is not retuned to this figure), taking the emptiest unowned provinces first by HYDE people per km² at 800–900 and counting EU4 wasteland first. That is 46.35%. The later values of the earlier history table (60 at 1066, 71 at 1500, 79 at 1701, 95 at 1914) were a design series from the earlier Fast-history work, not sourced data. Cross-check: 3,835 held CK3 counties of about 15,000 km² in 867 is 57.5 million km², about 53% of a 109 million km² habitable world.
- **867 sizes** are measured from the EU4 extended-timeline ownership log (`public/earth-history/events/provinces.json`) at 867.1.1: 464 owner tags, vassals not folded, on 2,280 provinces and 52.7 million km². Each tag's area, from `provinceAreasKm2` in `public/earth-data/earth-real-population-eu4.json`, is divided by 10,000 km² per generated province, rounded and floored at 1, then bucketed by share of held land. The [tech level](../population/tech-levels.md#state-held-land-and-realm-sizes) size plan carries the same row at its default 3.15, and a test keeps the two in step. At a 15,000 km² province the singles share would be 3.7% and the 101+ share 11.4%.
- **1066 CK3 sizes** (a cross-check; the table no longer uses them) were measured from the local CK3 install at 867.1.1 and 1066.9.15, counting sovereign rulers only: each held county is assigned to its holder, each holder to their liege's holder through the highest-tier title that has a liege, and counties are summed under the ruler at the top. Singles are trimmed to 3% and the freed mass spread proportionally. `scripts/measure-ck3-governments.py` groups counties this way.
- **1500, 1600, 1701 and 1914 rows** are measured from the same ownership log, with colonies and company holdings as their own tags ([distribution history](distribution-history.md#measured-targets)); `python scripts/measure-eu4-size-rows.py` reproduces them. **The ceilings** come from the period peaks of the earlier work.
- A province is treated as one CK3 county, as `ck3.md` does, although a county is about 15,000 km² and a 204,000-point province about 10,000 km².

CK3 measurements by sovereign ruler, in % (820 sovereigns on 3,835 held counties in 867; 752 on 3,917 in 1066):

| Bookmark | Measure | 1 | 2–4 | 5–9 | 10–24 | 25–49 | 50–100 | 101+ |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 867 | sovereigns | 48.54 | 39.88 | 5.73 | 3.17 | 0.98 | 1.10 | 0.61 |
| 867 | counties | 10.38 | 21.56 | 7.80 | 10.14 | 6.78 | 15.96 | 27.38 |
| 1066 | sovereigns | 49.47 | 35.90 | 8.11 | 3.86 | 1.06 | 0.66 | 0.93 |
| 1066 | counties | 9.50 | 16.93 | 10.11 | 11.56 | 6.59 | 8.37 | 36.94 |

The uninhabited share is not steered; it is an output of the [arrival field](../population/migration-and-settlement.md).

### Contact share

`TARGET_PROFILE.contactShare({ years })` is the held share expected of land in routine contact with the origin's network for `years` years: `0.280 + (0.947 − 0.280) × (1 − exp(−max(0, years) / 1200))`. It weights the start's landmass budgets and absorption claims. It is fitted to EU4's province owners at 1444.11.11 (`scripts/measure-eu4-owned-by-continent.py`, wasteland excluded, counted in provinces):

| Group | Owned % | Contact with the old-world network |
|---|---:|---|
| Europe + Asia (incl. Siberia) | 94.7 (1,872 / 1,977) | always |
| Sub-Saharan Africa (8 regions) | 74.5 (260 / 349) | trans-Saharan camel trade from about 300 CE |
| Maritime Southeast Asia (3 regions) | 69.2 (108 / 156) | Indian trade from about 50 CE |
| North + South America | 28.0 (221 / 790) | none before 1492 |

- **0.947** is Europe and Asia. Siberia is kept because the origin has its own marginal land too.
- **0.280** is the Americas, with no contact.
- **1,200 years** is the mean of two fits of the curve: sub-Saharan Africa after 1,144 years gives 958; maritime Southeast Asia after 1,394 years gives 1,448. The spread is the uncertainty; both contact dates are rounded consensus dates.

## Starting land

The start settles every province whose arrival year is the start year or earlier. `MIGRATION.heldCore` picks `round(h × settled)` settled provinces as state-held, and the rest of the settled world starts stateless. `h` and the size weights come from the requested [tech level](../population/tech-levels.md#state-held-land-and-realm-sizes); at the default 2.35 they equal the first row of the target profile. Nations are placed inside that mask with the unchanged placement rules. The in-run target profile is keyed by years since the start.

State land prefers farming and herding. Each settled province's suitability, site score and contact weight are multiplied by `0.05 + 0.95 × share`, where share is the fraction of its people who farm or herd at the start (`FARMING_WAY_OF_LIFE.wayOfLife`). Foraging land is still taken where the target needs it, up to what the [forager limit](#forager-limit) lets each realm hold. On the verification world (seed 14963991, 204,000 points) this cut mostly-foraging held provinces from 1,860 to 394, and left 52 of the 5,077 target provinces stateless (1%): pockets with no eligible capital. Every one of the 356 starting capitals is in a province where at least half the people farm or herd (mean 91%), and every realm-size bucket is within 0.015 of the first profile row.

The held provinces grow from core seeds spread over all settled land, so every landmass gets states and the stateless share sits on the poorest ground of each one:

- **Seeds.** The cradles active at the start are seeds. More seeds are added greedily, the same way cradles are chosen but without the residence rule: the settled province with the highest `site score × min(distance to nearest seed / spacing, 2)` among those at least one cradle spacing (`2000 × radius / 6371` km) from every seed, until none is left. The site score is `PLACEMENT.nationPlacementScore`. Seeds do not join the cradle schedule.
- **Budgets.** Each landmass's weight is the sum of `contactShare(start year − contact year)` over its settled provinces. The count is apportioned by largest remainder: floors of `count × weight / total`, then one more to the largest remainders until the sum is the count.
- **Search.** One cheapest-first search from every seed at cost `distance / suitability` takes settled provinces while their own landmass is under budget; a full landmass's provinces are skipped. The costly land far from any good site stays stateless on every landmass, origin included. If there are no seeds, the search starts at the origin.
- **Fill.** If a landmass cannot use its budget, the search continues from all held land without budgets until the count is reached.

An earlier version split the count by whether a landmass held a cradle (EU4's 91.6% against 28.0%). That treated land with centuries of contact like land with none, and with one seed per landmass it left large stateless patches of good land, so contact years replaced it.

### Forager limit

A realm may hold at most `max(500,000 km², 1.5 × its farming and herding land)` of foraging land (`FORAGER_LIMIT` in `src/model/history/sim/forager-limit`), so a realm past 500,000 km² of foraging land is at most 60% foraging. A province is foraging when most of its people forage. From leading TL 4.662 (1701) the 1.5 rises, evenly in its logarithm, to 100 at 6.19 (1914), where the limit ends because states hold all settled land.

The limit applies wherever a realm gains land without a war: claims while it is placed, leftover pockets, cuts that split a realm, and absorption. Conquest, inheritance, revolts and vassals are not limited, so forager-heavy realms can still form as history runs. Land no neighbouring realm has room for stays stateless, so a world with little farmland starts below the state-held target. On seed `v5tp7z`, where 81% of settled land is foraging, states start with 35% of settled land instead of 40%.

The values come from Earth. Each generated province of the observed-climate Earth import (the setup of the farming diagnostic, [farming](../population/farming.md)) took its way of life at the date and its owner from the EU4 extended timeline, with colonies as their own tags:

| Date | Settled land that is foraging % | Largest state at least 80% foraging | Largest state at least 50% foraging |
|---|---:|---|---|
| 867 | 65 | 0.74 million km² | the same state |
| 1492 | 54 | 0.90 million km² | Inca, 1.8 million km², 64% |
| 1701 | 31 | 1.34 million km² | Russia, 12.5 million km², 61% |
| 1836 | 28 | 0.55 million km² | Russia, 16.4 million km², 55% |
| 1914 | 25 | 1.17 million km² (Alaska) | Canada, 6.1 million km², 56% |

- **1.5** is Russia in 1701, 61% foraging, the most forager-heavy state over 2 million km² at these dates.
- **500,000 km²** is a design value, a little under the largest almost wholly foraging states of 476 and 867 (0.64 and 0.74 million km²).

The way-of-life field reads some herding land as foraging (Tibet is 96%), so the measured shares are, if anything, too high.

## Absorption

`STATEHOOD.run` follows each census (after settlement and the share refresh). While the state-held share of habitable provinces is below `h`, it takes settled stateless land. Each claim is a weighted draw over (realm, adjacent stateless province) with weight `contactShare(year − contact year) × enclosure² × exp(−3 × max(0, stretch − 1))`, so long-contacted land is claimed first. Earth imports have no contact years and use the migration start, which makes the factor a constant. Enclosure is the number of the realm's provinces next to the candidate. Stretch is the distance from the realm's capital to the candidate over `spacing × sqrt((size + 1) / π)`, with spacing the mean distance between adjacent provinces; the factor 3 cuts a claim to 5% at stretch 2. The province joins through the ordinary ownership path (`repartitionNation`), not by array writes. A realm at its [forager limit](#forager-limit) makes no claim on foraging land. No new states are founded: a world whose settled stateless land has no neighbouring state with room for it leaves the shortfall unmet, and the report records it.

## Natural brakes on consolidation

Without a brake the realm-size distribution collapses into a few mega-realms (101+ provinces hold 87% of state-held land at 1067 against about 37% in CK3 at 1066). Three mechanisms act on the war and rebellion rules themselves:

- **Reach.** The chance of declaring a war is multiplied by `exp(−max(0, d − R) / R)`, with `d` the distance from the attacker's capital to the target's nearest province and `R` the reach, 400 km by default (`HISTORY_REACH_KM`). Premodern armies could only supply and hold land within a few marches (a march of 15 to 20 miles a day, Hall, medieval travel speed), and expansion erodes cohesion at the frontier (Turchin, *Historical Dynamics*).
- **Front.** A war advances from the province of its last engagement to a bordering province (see [battle resolution](armies-and-wars.md#battle-resolution)), so the land one war occupies and cedes follows a single line of advance instead of scattered border provinces.
- **Cohesion.** A rebellion test adds `c × (max(0, log2(size / 25)) + log2(distinct cultures))` laxity for the overlord's realm, with step `c = 0.1` (`HISTORY_COHESION_STEP`) and 25 provinces the kingdom-sized reference. Larger and more culturally mixed realms lose solidarity.

The constants are design values chosen from a single-seed sweep over reach 200, 400 and 800 km and step 0.05, 0.1 and 0.2: the mean distance from target fell from 34.5 points (no brakes) to 20.1. Reach had the larger effect; cohesion mostly raised rebellions. They do not reach the profile: the first century still overshoots, with the 101+ bucket near 60% at 1067.

A steering layer that biased war, rebellion and absorption by size-bucket pressure was built and tried. Tuned, it cut the mean distance to about 10, but it also dropped wars per sovereign to about 1.0 to 1.3 (against 3.0 to 3.4 unsteered) and was removed in favour of the natural brakes.

## Report

The detailed report records per window the shares of habitable provinces by status, the share of state-held provinces and of sovereigns in each size bucket against its target, the total-variation distance between them, and the settlements, absorptions and unmet demand. Snapshots at the start, 1066, 1444 and 1701 are kept separately; 1444 lines up with the EU4 table above. Every land snapshot also lists each unit-sized landmass (largest first) with its share of habitable provinces, the held share of its own land, its share of all held land, its cradle count and its median contact year. The `gaps` block, for the whole world and for each listed landmass, gives the median suitability (habitability per region) of held and of settled stateless provinces, and `goodStatelessShare`: the percentage of settled stateless provinces whose suitability is at least the world median of held land. A stateless province on land that good has no land-quality reason to be stateless, so this share measures gaps that are hard to justify. It also gives `heldCores`, the number of connected groups of held provinces, where provinces connect only if they are adjacent and on the same landmass.
