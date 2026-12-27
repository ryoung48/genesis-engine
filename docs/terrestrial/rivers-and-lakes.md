# Rivers and lakes

Scope: terrain generation.

Rivers route runoff across the land mesh; lakes fill the depressions that routing finds. Procedural worlds also hold terminal lakes, salt or brackish by how much they seep, and pans in basins whose evaporation outruns their inflow. Earth imports keep their imported lakes and have no lake kinds.

Code: `src/model/geography/terrain/{drainage,rivers,endorheic,lakes}`, with `rivers/snowpack` and `rivers/regime` for each river's year and `lakes/season` for each lake's; constants in `groundwater-config` ([groundwater overview](groundwater/overview.md)). Routing works in normalised elevation; [height scale](height-scale.md) maps it to metres.

## Routing

`DRAINAGE.order({ mesh, elevation, isLand, sinks })` runs a priority flood from the sea. It returns each land region's `drainTarget` (the neighbour it drains to), the processing order, and `waterLevel`, the level the flood filled each region to. A region whose `waterLevel` is above its ground sits in a depression. `sinks` marks land regions that are drainage roots with no target; rivers pass none on their first flood and the floors of the terminal basins on their second, and groundwater passes the pans.

Rivers build `basinId` first: connected land regions with `waterLevel > elevation` share an id. A depression whose floor lies less than `MIN_BASIN_DEPTH_M` (1 m) below its spill level, both converted to metres by the height curve, is dropped: its regions get no basin and keep `waterLevel = elevation`. Lake Chad, among the shallowest large lakes, averages 1.5 m deep, so a shallower hollow would not hold standing water across a region. The height curve is nearly flat near sea level (0.04 of normalised elevation is about 8 cm), so without this coastal dips centimetres deep held lakes thousands of km² wide. Monthly discharge then accumulates down the drain order from each region's own runoff (rain minus actual evapotranspiration, boosted with elevation, timed by its snowpack) plus its groundwater baseflow, less a small pass-through loss that grows with PET and dryness, shrinks with discharge, and takes all the water of a reach frozen below −20 °C. The outlet of an open basin that holds a lake evens out the year it passes on (see [River regimes](#river-regimes)).

## Cut-off sea

The ocean flood that sets the land mask leaves pockets of sea it could not reach. A pocket smaller than 0.1% of the land (`INLETS.maxPocketRegions`) that lies one land region from the open sea reopens to it: `INLETS.breach` (in `sea-level/inlets`) turns the lowest land region touching both into sea at elevation 0, like a lagoon's inlet, so the pocket joins the ocean. Pockets further inland stay cut off; they count as land for routing (`riverLand`) so rivers cross them, and they take a lake kind from their basin's water balance like any lake.

## Open basins

A basin that is not terminal is handled as before. Basins whose mean rain is under 250 mm a year hold no lake (`ENDORHEIC.holdsOpenLake`, shared with the rivers' lake regulation). Otherwise a lake of `ceil(inflow / 1200 mm)` regions is grown over the basin's low ground (`selectConnectedLakeCells`) and its cells become water (`isLand` 0) at one surface level. Every such lake has `lakeKind` 1, fresh. Lake cells that were emerged land above sea level stay land.

Inland water below sea level that is not dry enough to become land has no basin, since routing treats it as an outlet. Its inflow is the river flow reaching its regions and its evaporation is their summed `A · deficit`; the same salinity rule as other open lakes makes it fresh, brackish or salt.

## Terminal basins

Water leaves a basin by its outlets: the basin regions whose `drainTarget` is outside the basin. The basin is terminal when annual inflow `Q` at its outlets is below the evaporation a full lake would lose:

```
E = Σ over basin regions  A · max(0, 1.2 · PET − rain) / 1000 / secondsPerYear     (m³/s)
terminal  ⇔  Q < E
```

`PET` and `rain` are annual sums, `A` the region area. The factor 1.2 is `LAKE_EVAP_SHARE`: open water evaporates more than a reference surface. A basin whose inflow equals `E` is open. Rain on the lake is netted in `E` and also counted in `Q` through the basin's own runoff; the double count is small.

A terminal outlet passes nothing on. That lowers the flow the downstream basins see, so one verdict can change another. Rivers therefore repeat accumulation with the current mask of terminal outlets, run the verdict on every basin, and add the newly terminal ones until no basin is added. A pass can only lower downstream inflow, so a terminal basin never reopens and the loop ends after at most one pass per basin in a chain.

The first priority flood drains every depression over its rim, so inside a terminal basin it still points toward the outlet. When any basin is terminal, rivers run the flood a second time with each terminal basin's lowest region as a sink and accumulate once more. Flow then ends at the basin floor instead of crossing the basin and climbing to the rim. `basinId`, `waterLevel`, the verdicts and `basinInflow` keep their first-flood values; discharge, drawn rivers and the `terminal*` flags follow the second drain order. A drawn river follows that order to the floor, so where a salt lake covers the floor the line runs through its water to the lowest region.

### Water bodies

For each terminal basin `ENDORHEIC.waterBodies` grows a candidate lake by priority growth: from the basin's lowest region, repeatedly add the lowest unselected basin neighbour (ties by region index), charging each region's `A · deficit` plus the whole lake's seepage at the new surface against `Q`, and stop before the budget is exceeded. A candidate of at least `SALT_MIN_REGIONS` (2) regions becomes a terminal lake: `isLand` 0, one surface level, and a `lakeKind` from its seepage salinity (below). A smaller one is dropped.

### Seepage

A terminal lake loses water to evaporation and to groundwater. Evaporation leaves its salt behind; seepage carries lake water, salt included, into the aquifer. At steady state inflow `Q` balances evaporation `E` plus seepage `S`, and the salt the rivers bring (`Q · c_river`, `c_river` 0.12 g/L) leaves only with the seepage, so

```
c_lake = c_river · Q / S
```

`SEEPAGE` in `endorheic/seepage` sets `S` by Darcy's law, `S = K · i · A_lake`:

- `i`, the hydraulic gradient: before growth, every region within `SEEP_RADIUS_KM` (300 km) of the basin's lowest region that is outside the basin is a possible drain, at its ground level, or at sea level for the sea. At each lake surface `h` the gradient is the steepest `(h − drain) / distance` over those drains, floored at 0 and capped at `SEEP_GRADIENT_MAX` (0.01). The 300 km is the scale of regional groundwater flow systems (Tóth 1963). The cap keeps a drain beside the shore from implying a steeper water table than regional slopes carry.
- `K`, the bed conductivity, `SEEP_K_MS` (1e-6 m/s), a silty-sand value in the middle of Freeze & Cherry's (1979) range for silty sand and silt. At a gentle gradient of 0.001 it leaks about 30 mm a year, about 2% of an arid lake's evaporation, which holds `c_lake` near 6 g/L, the salinity of Issyk-Kul.

So a lake at the bottom of its region, with no lower ground near it, cannot seep and turns salt, like the Dead Sea or Great Salt Lake; one sitting above lower ground nearby leaks and stays brackish, or even fresh. The kind follows the open-lake thresholds: brackish from 0.5 g/L, salt from 30 g/L. Seepage also makes the lake smaller, since it now balances `E + S`.

Seepage does not change open lakes: their salt leaves with both the outflow and the seepage, which together are `Q − E`, so `c = c_river · Q / (Q − E)` as before. The terminal verdict above still compares `Q` with evaporation alone, so routing and which basins are terminal do not change. Rock permeability (`logK`) would be the natural control on `K`, but rocks are classified after lakes and depend on river discharge, so `K` is one value everywhere.

The pan is the connected component containing the lowest region among basin regions at or below `z_min + PAN_FLOOR_FRACTION · (sill − z_min)` (0.5, in the normalised elevation unit). Its non-lake regions get `lakeKind` 3, are marked land, and keep `waterLevel = elevation`, so a salt lake can sit inside a pan, and a basin too dry for a lake still has a pan at its lowest region. This is a basin-floor proxy, not a prediction of salt deposits; the diagnostic reports its area at floor fractions 0.25, 0.5 and 0.75.

## Lake kinds

`GenesisRivers.lakeKind`, one byte per region: 0 none, 1 fresh lake, 2 salt lake, 3 pan, 4 brackish lake. Hover shows the kind. In the Topography classification map a flat pan (`CLASSIFICATION.isSaltFlat`) is painted white and hover calls it a salt flat; the model topography code stays flat, so nothing downstream sees a new class. In that map fresh lakes are slate blue, salt lakes white, and brackish lakes take the sea's colour. The groundwater stage treats pans as drainage roots and salt lakes as sources of inland salt marsh.

### Measured lake kinds

Three default worlds (seeds 14963991, 20251107, 77031), counting each connected water body of one kind once.

| Kind | Bodies | Share of bodies | Share of area |
|---|---|---|---|
| Fresh | 318 to 440 | 57 to 69% | 66 to 75% |
| Brackish | 16 to 17 | 2 to 3% | 3 to 4% |
| Salt | 17 to 22 | 3% | 5 to 13% |
| Pan | 162 to 214 | 26 to 37% | 16 to 22% |

## Lake seasons

`LAKE_SEASON.classify` (`lakes/season`) runs after `computeLakes` and labels each connected lake, fresh, brackish or salt, as permanent, seasonal or drying from a year of its water balance. Lakes keep their size on the map; only the label, hover and Topography colouring change. Pans and Earth imports have no season.

**Water in.** A lake's monthly inflow is the routed flow of its basin's whole catchment, so lakes no drawn river reaches are covered too: at the basin floor for a terminal basin, and at the basin's highest-flow region (its outlet) for an open one, with the outlet's lake regulation undone (`(Q_m − 0.6 · mean) / 0.4`). A lake in no basin uses its own highest-flow region. Rain on the lake minus `1.2 · PET` of each month is added.

**Level.** A terminal lake keeps every month's surplus or shortfall, so its level is the running sum of the month's net water less the year's mean, over its area. An open lake spills over its outlet as over a broad-crested weir, `Q = 1.7 · b · h^1.5`, with the outlet as wide as its river, `b = 13.4 · Q̄^0.46`. Its level `h` above the sill steps through 30 steps a month for five years plus one kept year. The swing is the highest month's level less the lowest's, and those two months are kept for hover. Seepage is constant through the year, so it moves no swing.

**Depth.** The mesh has no lake depth: most lake beds are one or two flat regions. An open lake's mean depth is `25 m · (A / 10,000 km²)^0.2`, about 19 m for one region and 47 m for the largest lakes; a lake with no outlet is 2 m deep.

**Label.** Permanent if the swing is under 1 m or under 20% of the depth. Drying if the swing is at least the depth. Seasonal otherwise. In a bowl whose area grows with the square of its depth, a fall of a fifth of the mean depth leaves about 13% of the bed dry, and a fall of the whole mean depth more than half.

**Map and hover.** In Topography a seasonal lake keeps its lake-kind colour (slate blue fresh, white salt, the sea's colour brackish) inside a sand ring along its shore. The ring is 0.3 of the mean region spacing wide, or half the lake's widest half-width if that is less. A drying lake's bed is sand, with water left only in the regions more than halfway in from the shore and a wider ring (0.42 of the spacing, or 0.7 of the half-width) around that pool; one with no interior regions keeps water in all of them behind the wider ring. The rings are drawn in the terrain shaders and add no outline, because the coastline and border overlays already outline lakes. Hover adds a "Lake season" row with the label, its high and low water months and its swing, wherever it shows the lake type.

## Floodplain rivers

Major rivers are the top 5% of land flow (a smaller share on worlds with more than 30% land), at least 100 m³/s, in systems of 500 km or more. Floodplain wetlands start at 50 m³/s, so many of them lie on rivers under those cutoffs. After groundwater, `FLOODPLAIN_RIVERS.draw` (`rivers/floodplain`) takes every region whose wetland kind is floodplain and follows its river down `drainTarget` to a river already drawn, the sea or its basin floor, then adds those lines and their regimes to the map. Floodplain ground that ends up as another kind, such as swamp forest, does not add a river: counting all of it would more than double the drawn rivers.

`GenesisRivers.drawn` marks every river on the map. Hover, province water and river access, habitability, population, farming and settlement sites read it. `visible` still marks major rivers alone, and trade, travel between cultures and river crossings in battle read that, since many of the added rivers are too small for boats.

On seed 14963991 the drawn regions go from 2,775 to 3,561. Letting the added rivers count for settlement and farming, at the default start:

| Seed | Provinces gaining a river | Their people | Provinces already on a river | Provinces off rivers | World population |
|---|---|---|---|---|---|
| 1884235247 (`v5tp7z`) | 366 | +78% | −4% | −7% | +0.7% |
| 14963991 | 384 | +79% | +5% | −12% | +0.5% |

Province shapes do not change. Spread and tech timing do, so the start year, realms and cultures differ on every procedural world. Of six 60,000-region worlds started in the Bronze Age, five kept their start year within about 300 years; seed 14963991 reached it about 1,000 years sooner, with 1,712 of 6,622 provinces inhabited instead of 6,293.

## River regimes

Each drawn river point gets a regime from its twelve monthly flows, after World Orogen's (`finish.js` `runoffMonths`, `finish-hydro.js` `riverYears`). A river can change regime along its course: a seasonal tributary can join a permanent river.

**Snow.** `SNOWPACK.timing` runs over each land region's monthly surface runoff (rain minus AET, before baseflow). Runoff in a month below 0 °C goes into the pack; a month above freezing melts up to 90 mm per °C. It runs three repeated years from an empty pack and keeps the last. The result is scaled back to the year's runoff, so snow only moves water between months; land that never thaws keeps its own timing. Groundwater baseflow (`HYDROLOGY.computeHydrologyFields`, 30% of runoff recharged, 5% of the store released a month) is added after, unchanged.

**Lakes.** Where an open basin holds a lake, each of its outlets passes on `0.4 · Q_m + 0.6 · mean(Q)` of the flow that reached it, so the lake keeps the year's water and evens out its months.

**Bed losses.** The existing pass-through loss already varies by month: it grows with the month's PET and dryness, so a dry season's low flow can fall to nothing before the outlet.

**Classes.** `RIVER_REGIME.classify` counts a month dry when its flow is under `max(0.5 m³/s, 3% of the mean)`, then applies, in order:

| Regime | Rule | "Rivers by regime" map style |
|---|---|---|
| Dry most of the year | 7 or more dry months | brown, dotted |
| Seasonal | 1 to 6 dry months | cyan, dashed |
| Yearly flood season | no dry month, peak at least 2.5 × mean | purple, solid |
| Permanent | no dry month, peak under 2.5 × mean | blue, solid |

A flood-season river's high water is the run of months around the peak that each carry at least 60% of it (`floodFrom`, `floodTo`, wrapping past December). A permanent or flood-season river is fed from far upstream (`farFed`) where the region's annual rain is under 35% of its annual PET; this is a heuristic for a river crossing dry land, not a measure of where its water came from.

`GenesisRivers.regime` holds one byte per region, 0 off the drawn rivers, otherwise `1 +` the index into `RIVER_REGIME.regimes`; each polyline vertex carries the same code as its fifth value. Earth imports draw real river lines with no simulated flow, so their code is 0 and they draw in the default style. With rivers drawn, hovering a river in any map mode shows its name, its flow by month, its length and its regime, with the flood months and the far-upstream mark.

These are a modeled typical year at monthly resolution. A dry month is flow under the threshold, not a channel without water, and a flood season is a seasonal peak, not overbank flooding; rain floods and snowmelt floods are not told apart.

### Measured regimes

Three default worlds (seeds 14963991, 20251107, 77031), from `src/test/river-regimes/shares.diagnostic.smoke.test.ts`. Drawn rivers here are the major rivers, without the floodplain rivers added after them: the top 5% of land flow, at least 100 m³/s, in systems of 500 km or more. Channels are every region at or above that flow, short systems included. Streams are every land region carrying 0.5 m³/s or more. Shares are of regions.

| Tier | Regions | Permanent | Flood season | Seasonal | Dry most of the year | Fed from far upstream |
|---|---|---|---|---|---|---|
| Drawn rivers | 2,559 to 2,796 | 48 to 55% | 24 to 39% | 12 to 23% | 1 to 4% | 7 to 14% |
| Channels | 3,021 to 3,100 | 49 to 53% | 24 to 39% | 11 to 22% | 1 to 3% | 6 to 12% |
| Streams | 37,987 to 46,518 | 21 to 27% | 62 to 65% | 5 to 8% | 6% | 4 to 7% |

Against the same classifier on flows without the snowpack and lake regulation, drawn rivers gain 4 to 19 points of permanent, mostly from flood season (lakes evening out the large rivers), and streams lose 7 to 21 points of permanent to flood season (snowmelt peaks in small cold catchments). Terminal depressions change by a few (172 to 167 and 216 to 214 on the first two seeds), probably because reaches near and below freezing lose a different share of a year whose melt has moved. The rivers stage takes about 0.5 to 0.6 s on these worlds, against about 0.76 s before; routing now keeps each region's twelve months together.

## Drawn course

The simulation knows a river only as a chain of region centres, and Earth imports only as Natural Earth's simplified lines. `RIVER_COURSE.trace` (`src/ui/genesis/renderer/river-course`) turns the lines into strips of water, which `overlay-builders/rivers.ts` draws on the globe and the map. It changes the picture alone: river regions, lengths and flows stay as routed. Lengths below are in river widths where they can be, since a bend looks right only against the width of its river.

- **Width.** 0.0004 to 0.0019 globe radii (2.5 to 12 km on an Earth-sized world), by the river's place in the drawn flow range on a log scale, swelling and narrowing by up to 28% on the way. That is a few times too wide, so that width and bends show at the closest zooms. From far away the shader keeps each river at least 0.6 to 1.4 pixels wide, times up to 2 with zoom.
- **One river from many pieces.** Pieces that meet end to end, as Earth's do, are joined first, the largest on each side continuing. A line that ends on the inside of another is its tributary: it is traced second, aimed at the nearest water of the bent river, and stops where it first reaches that water. Every river is one channel; parting them into arms around larger islands was tried and dropped.
- **Bends.** The line is smoothed, which removes the zigzag between regions, then swung left and right in bends of about 7.5 widths, 0.45 to 1.9 times that at random. Their swing shrinks as the river steepens, down to 0.3 of its size on level ground.
- **Islands.** Small ovals inside the channel, 1.2 to 2.6 widths long and 0.34 to 0.58 of the river across, with water on both sides. The river keeps its one winding shape. They are holes that the fragment shader leaves in the water, so they show the land's own colour in every map mode. The river is cut into cells 3.5 widths long; each holds at most one island, and runs of three cells share their odds, so islands gather in some stretches and leave others open. They fade in as the river grows from 8 to 13 pixels wide on screen, so small rivers show none even at the closest zoom. There are none where a river fades into a lake or the sea, nor on the dashed rivers of "Rivers by regime".
- **Lakes and the sea.** `RIVER_MOUTHS.trace` (`renderer/river-mouths`) finds the region under each point and opens the river where it meets standing water. Over the last 4 widths of land the river widens, to 1.6 times its width entering water and 1.25 times leaving a lake. Past the shore its colour fades out over 3.5 widths, sides first, so the mouth ends in a rounded tongue and nothing is drawn across the lake. A shorter lake fades from both shores to its middle. A crossing under 2.5 widths, where a bend clips the corner of a lake, stays whole. Earth's lines can stop just short of the water its regions show, so a mouth less than 0.45 of a region from it is carried in, and a source less than 0.15.

On the globe with 3D relief, each point sits on the ground under it, weighed from the three nearest regions, since a bend can swing over ground higher than the river's own regions. This also corrects Earth's rivers, whose points carry heights in kilometres and not in the terrain's normalised elevation.

The choices hash the river's index, so a world always draws the same rivers. The constants were set by eye on seed `v5tp7z` and the Amazon basin of the Earth import, against a map of the Amazon near the Japurá. Tracing runs once per world and is shared by the globe and the map.

## Constants

| Constant | Value | Source or reason |
|---|---|---|
| `LAKE_EVAP_SHARE` | 1.2 | Upstream; open-water evaporation is commonly 0.8 to 1.3 of a reference PET, so 1.2 sits in that band |
| `SALT_MIN_REGIONS` | 2 | Two regions at about 2,500 km² each are about 5,000 km², the Great Salt Lake's order |
| `PAN_FLOOR_FRACTION`, `PAN_DEPTH_M` | 0.5, 0.5 m | Choice: the lower half of the depression is a basin-relative floor proxy; upstream holds pan heads 0.5 m under the surface |
| open-basin `EVAP_RATE`, `openLakeMinRainMm` | 1200 mm, 250 mm | Existing |
| `MELT_MM_PER_C` | 90 mm per °C per month | World Orogen `snowMeltMmPerC`; about 3 mm/°C/day, inside the 2 to 6 mm/°C/day degree-day factors for snow (Hock 2003) |
| `LAKE_REGULATION` | 0.6 | World Orogen `lakeRegulation` |
| `DRY_M3S`, `DRY_SHARE`, `DRY_MONTHS` | 0.5 m³/s, 3%, 7 | World Orogen `dryM3s`, `dryShare`, `ephemeralMonths` |
| `FLOOD_RATIO`, `FLOOD_SHARE` | 2.5, 60% | World Orogen `floodRatio` and its flood-month rule |
| `FAR_FED_ARIDITY` | 0.35 | World Orogen `farFedAridity` |
| `MIN_SWING_M` | 1 m | Natural lakes swing about 0.22 m and reservoirs about 0.86 m from season to season (Cooley et al. 2021) |
| `SEASONAL_DEPTH_SHARE` | 0.2 | About 13% of a bowl-shaped bed left dry at low water, water there only some months (the Global Surface Water dataset's seasonal water); chosen over 0.1 and 0.15 |
| `DEPTH_AT_REF_M`, `DEPTH_REF_M2`, `DEPTH_EXPONENT` | 25 m, 10,000 km², 0.2 | Mean depth grows with area to the power 0.2 (Cael, Heathcote and Seekell 2017); puts Lake Victoria (about 60,000 km²) at 36 m against its 40 m |
| `NO_OUTLET_DEPTH_M` | 2 m | Lake Chad is at most about 2 m deep |
| `WEIR_COEFFICIENT` | 1.7 | Broad-crested weir in SI units |
| `WIDTH_COEFFICIENT`, `WIDTH_EXPONENT` | 13.4, 0.46 | Mississippi basin channel width against discharge (HESS 18, 4883, 2014) |
| `STEPS_PER_MONTH`, `SPIN_UP_YEARS` | 30, 5 | Daily steps; five years settle the level from its mean-flow start |

## Measured

Three default worlds (seeds 14963991, 20251107, 77031; 204,000 regions) from `shares.diagnostic.smoke.test.ts`. Earth figures are for reading against and are not used in the model.

| Metric | Ours |
|---|---|
| Depressions | 581 to 745 |
| Terminal | 170 to 217 (26 to 37% of depressions) |
| Terminal basins with a salt lake / with only a pan | 17 to 20 / 150 to 197 |
| Salt lake regions and area | 64 to 205 regions, 0.15 to 0.51 million km² |
| Pan regions and area | 327 to 384 regions, 0.71 to 0.85 million km² |
| Land downstream of a terminal outlet | 2.8 to 3.7% |
| Pan area at floor fraction 0.25 / 0.5 / 0.75 | 0.45 to 0.54 / 0.68 to 0.76 / 0.99 to 1.2 million km² |
| Rivers stage, lakes stage | 0.55 to 0.61 s, 0.14 to 0.24 s |
| Lakes permanent / seasonal / drying | 264 to 380 / 87 to 99 / 2 to 4 |
| Lake area seasonal / drying | 12 to 22% / 0 to 1% |
| Lake swing median / 90th percentile / largest | 1.6 to 1.9 m / 6.1 to 6.4 m / 13.8 to 15.4 m |

Differences from the expectations. Terminal depressions are a minority of all depressions but more than a handful. The pan footprint is sensitive to the floor-fraction proxy: widening it from 0.5 to 0.75 raises pan area by about 45 to 60%, and on seed 77031 the largest single pan from 11 to 59 regions, so the 0.5 setting is a mid-point of a wide range, not a measurement. The rivers stage costs about 0.55 to 0.6 s, inside the 0.2 to 0.6 s estimate. The diagnostic does not record the number of accumulation rounds, the share of regions whose flow changed or the rivers shortened.

## Checks

`src/test/river-regimes/`: `classify` (each rule, both dry thresholds, a flood season wrapping past December, fed from far upstream), `snowpack` (no frost unchanged, a winter released at the thaw, a slow thaw, never-thawing land, the year's total kept). `floodplain` (a floodplain's river followed to the sea, stopping at a drawn river, shared reaches drawn once). `shares.diagnostic.smoke.test.ts` asserts nothing; run it with `$env:RIVER_REGIME_SHARES = '1'` to write `stats/river-regimes/<UTC timestamp>-shares/`.

`src/test/lake-seasons/`: `classify` (an even river keeps a lake permanent, a short flood makes it seasonal with its high water in the flood, a terminal lake with a long dry season dries out, pans unlabelled). `shares.diagnostic.smoke.test.ts` asserts nothing; run it with `$env:LAKE_SEASON_SHARES = '1'` to write `stats/lake-seasons/<UTC timestamp>-shares/`.

`src/test/terminal-lakes/`: `balance` (the verdict and PET deficit), `water-body` (lake growth, pan floor, disconnected pockets), `routing` (a synthetic bowl on a sphere mesh: wet catchment open, dry terminal, flow below a terminal outlet drops, flow ending at a terminal floor, an open lake evening out a three-month wet season, determinism, kinds in 0 to 3). `shares.diagnostic.smoke.test.ts` asserts nothing; run it with `$env:TERMINAL_LAKE_SHARES = '1'` to write `stats/terminal-lakes/<UTC timestamp>-shares/`.
