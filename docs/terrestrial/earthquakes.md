# Earthquakes and the quake history

Scope: terrain generation outputs and the genesis map. The smooth earthquake danger field is in [volcanism.md](volcanism.md#hazards). Code: `src/model/geography/terrain/earthquakes`, `hazards` and `src/model/shared/random/poisson`.

Tsunamis from these quakes are in [tsunamis.md](tsunamis.md). `EARTHQUAKES.lookback({ segments, planetRadiusKm, seed, windows })` draws the same stream with caller-chosen class windows; `EARTHQUAKES.history` is `lookback` with the windows below, and a longer lookback only adds later events (the stream is unchanged).

Display only. Nothing here changes the history simulation, elevation or `hazards.earthquake` and `hazards.danger`, which stay bit-identical.

## Quake history

`world.seismicity.quakes` lists every M7 and larger quake inside its class window (M7 10 years, M8 50, M9 200), sorted by `years` (years before the present). An entry is `{ segment, region, setting, years, magnitude }`: `region` is the epicenter's mesh region (land or sea), `setting` the fault type. Earth imports store an empty list. Default-world runs give about 200 quakes (201 on `0uhxys` at 204,000 points).

## Fault segments

`HAZARDS.quakeSeeds` returns the strong plate-boundary regions. With `oceanic: "damped"` it is the rule the earthquake danger field has always used (it damps ocean-ocean convergent boundaries by 2.3 times the stress cutoff and seldom seeds ocean-ocean ridges, because it rates danger to land). The catalog uses `oceanic: "full"`: only the stress cutoff decides (cutoff times 0.96 convergent, 1.18 transform, 1.0 divergent, land or sea) and the `seed > 0.2` gate is dropped, so trenches, island arcs and ridges are included.

`EARTHQUAKES.segments` cuts these regions into fault segments: take the unassigned seed with the highest strength (ties by lowest region index), claim every unassigned seed within `round(300 km / 2 / mesh edge)` hops, repeat. Setting from the first region: convergent with any ocean is `subduction`, without is `continentalCollision`; transform is `oceanicTransform` (both sides ocean) or `continentalTransform`; divergent is `ridge` (any ocean) or `continentalRift`. The segment's length is its region count times the mesh edge. Segments are not shown; they carry the rate.

The default world's plate model produces almost no transform boundaries (11 regions on seed `0uhxys`, all offshore and weak), so nearly all segments are subduction or collision. That comes from how plate boundaries are classified, not from the catalog.

## Rates and draws

Global annual rates are scaled by `(planetRadiusKm / 6371)²`: M7 15, M8 0.96, M9 0.04 (M8 and larger sum to the USGS 1 a year). Each class rate is split among its eligible segments in proportion to length. Eligible settings: M7 all but `ridge`; M8 `subduction`, `continentalCollision`, `continentalTransform`; M9 `subduction`.

Per segment, from a stream seeded by the world seed, a salt and the segment id, exponential waits at the segment's total rate run backward from the present until 200 years are passed (the longest class window). Each quake draws its class in proportion to the class rates, a magnitude inside the class from a Gutenberg-Richter density (`b = 1`) truncated at the class top and at the setting's maximum, floored to 0.1, and an epicenter region uniformly from the segment. A quake is kept only if its age is within its class window; because classes are independent Poisson streams, thinning by class leaves each class exactly Poisson. The process is memoryless, as for volcanoes: real faults are quasi-periodic and cluster.

## Map display

In the danger map's earthquake sub-mode every quake is a dot. Five half-unit magnitude bins (7.0, 7.5, 8.0, 8.5, 9.0 and above) each have a colour and a radius scale (2.0, 2.75, 3.5, 4.25, 5.0 times the site-symbol radius, violet to black so they stand out from the orange danger tint). There is no legend. Hover on an epicenter region lists the magnitude with its label, the setting and the years ago (rounded to whole years from 100 on). Bigger dots come from longer windows, so the biggest quakes also show when they last happened. The ocean is not tinted.

## Constants

| Constant | Value | Basis |
|---|---|---|
| `segmentKm` | 300 | design choice: about the rupture length of a great quake; Wells and Coppersmith 1994 relates magnitude to rupture length, but its coefficients were not retrieved |
| rates M7 / M8 / M9 | 15 / 0.96 / 0.04 per year | USGS statistics: about 15 a year of M7 to 7.9 and 1 a year of M8 and larger; five M9 or larger since 1900 (Kamchatka 1952, Chile 1960, Alaska 1964, Sumatra 2004, Tohoku 2011) over about 126 years |
| maximum magnitude | subduction 9.5, continental collision 8.6, continental transform 8.0, continental rift 7.6, oceanic transform 7.9, ridge 6.9 | rounded design choices at or under the Bird and Kagan 2004 corner magnitudes (9.58, 8.46, 8.01, 7.64); the oceanic transform and ridge values are not from the paper |
| `b` | 1 | Gutenberg and Richter 1944 (not checked) |
| class windows M7 / M8 / M9 | 10 / 50 / 200 years | sized for about 150, 48 and 8 expected dots on an Earth-sized planet, so the map stays readable while great quakes reach further back; design choices, not historical catalogue lengths |
| dot radius scales | 2.0 to 5.0 | linear in magnitude (1.5 per magnitude unit); the site-symbol radius alone is under a pixel on the flat map at 204,000 points, so the smallest dot is already twice it; a design choice |
| `streamSalt` | 0x51e3 | arbitrary |

## Not modeled

Damage footprints, aftershocks, elastic-rebound recurrence, intraplate quakes, quakes below M7, a time-window control, per-segment last and next quakes, and Earth heightmap imports.
