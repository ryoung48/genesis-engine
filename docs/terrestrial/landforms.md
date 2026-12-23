# Landform markers

A procedural world gets a list of notable natural places: canyons, atolls, waterfalls, tower karst, impact craters and 30 more types. The map shows them as badges, like the eruption and quake badges, when **Landforms** is ticked in any terrain view. Code: `src/model/geography/terrain/landforms` (the rules are in `rules/`, the derived relief fields in `relief/`, the constants in `landform-config`).

The stage runs in `generate-world` right after the post-elevation pipeline (stage `landforms`, about 250 to 350 ms at 204,000 regions), because it reads the shore, seabed, karst and cave layers and the volcano vents, which only exist there. It writes `world.landformSites` (`region`, `type`, `rank`, `sizeCells`) and `world.landformStats`; the sites go to the UI through the worker transfer list. Earth imports have none (they have no rock, shore, karst or seabed layers).

## How a site is chosen

1. Each rule scores every region (0 means it doesn't qualify).
2. Connected regions with a score above 0 form one feature. A feature smaller than the rule's `minCells`, or larger than `maxCells`, is dropped.
3. A feature's marker goes on its highest-scoring region, and the feature is ranked by its summed score (so a sand sea ranks by size, a waterfall by its drop).
4. Features are taken best first, skipping any within the rule's spacing of one already kept, up to the rule's cap.

`rank` is the position within its type, so the renderer's greedy de-clutter keeps each type's best marker first when zoomed out.

Derived fields (`relief/`): the coldest monthly mean temperature, absolute latitude, the mean elevation of land regions within two mesh rings (for canyon depth and inselberg rise), and a downstream neighbour for river cells (the lowest land neighbour carrying at least as much flow).

## Rules

All thresholds are design choices unless a source is named. Spacing is great-circle distance between markers of the same type.

| Type | Qualifies when | Min cells | Spacing km | Cap |
|---|---|---|---|---|
| Atoll | Extinct oceanic hotspot vent with its top between −2 and +0.5 km, coldest month ≥ 18 °C (the seabed coral gate) | 1 | 400 | 40 |
| Barrier reef | Coral seabed with share ≥ 4% | 8 | 1500 | 6 |
| Fjords | Shore setting fjord, or a steep coast poleward of 45° on hard rock (a stand-in for past ice, which the world doesn't keep; fjord regions lie poleward of about 42°, World Ocean Assessment) | 1 | 600 | 20 |
| Sea cliffs | Cliff shore in the top 10% of open-water exposure, not on soft rock | 1 | 800 | 20 |
| Barrier islands | Sandy beach, low relief, tidal range under 4 m (Stutz and Pilkey 2011 found chains with 7 m spring tides where sand is plentiful) | 5 | 1000 | 20 |
| River delta | River mouth carrying ≥ 1,000 m³/s with a delta setting or label | 1 | 500 | 20 |
| Black sand beach | Black sand shore label | 1 | 800 | 10 |
| Blue holes | Coastal exposed carbonate karst, active, flat, coldest month ≥ 18 °C | 1 | 1500 | 6 |
| Great waterfall | Waterfall rule with flow ≥ 1,000 m³/s | 1 | 500 | 6 |
| Waterfall | River cell (≥ 30 m³/s, not young, shale or salt rock) whose drop to its downstream cell is ≥ 0.25 km and at least 3 times the drops just above and below it (a lip, not a steady slope); waterfalls don't persist on soft rock (Waterfalls review, Quaestiones Geographicae 2020) | 1 | 300 | 40 |
| Canyon | River ≥ 100 m³/s cut ≥ 0.6 km below the two-ring mean, rain under 600 mm, on sandstone, limestone or shale | 2 | 800 | 12 |
| Gorge | Same cut with rain ≥ 800 mm on hard rock | 2 | 800 | 12 |
| Inland delta | Floodplain, marsh or swamp-forest wetland carrying ≥ 200 m³/s, not touching the sea | 6 | 1000 | 6 |
| Rift lake | Fresh lake cell in the rift-valley terrain feature | 1 | 500 | 6 |
| Salt flat | Pan lake cells | 3 | 800 | 8 |
| Salt lake | Salt lake cells | 2 | 800 | 8 |
| Below sea level | Land at least 20 m below sea level | 1 | 1000 | 4 |
| Tower karst | Limestone, long karst, not relict, coldest month ≥ 15 °C, rain ≥ 1,200 mm, below 1.5 km (carbonate covers 15.2% of ice-free land but only 13.1% of it is tropical, Goldscheider et al. 2020) | 2 | 1000 | 8 |
| Stone forest | Limestone, not relict, coldest month ≥ 10 °C, rain 600 to 1,200 mm, slope score ≥ 0.3 | 1 | 1500 | 4 |
| Sinkholes | Region holding a sinkhole cave site, flat, coldest month ≥ 15 °C | 1 | 1000 | 6 |
| Great cave | Longest solution or lava cave sites | 1 | 500 | 5 |
| Travertine terraces | Karst spring where the volcano field is ≥ 0.1 | 1 | 1500 | 3 |
| Sand sea | Dune sand (young kind erg); 85% of moving sand sits in ergs over 32,000 km², about 13 cells (Wikipedia, Erg) | 10 | 1000 | 15 |
| Mesas | Sandstone or limestone, rain under 400 mm, ≥ 0.8 km high, slope score 0.15 to 0.6 | 3 | 1000 | 8 |
| Badlands | Shale or young non-dune rock, rain 150 to 500 mm, slope score ≥ 0.35 | 2 | 1000 | 8 |
| Inselberg | Granite, gneiss, shield or sandstone local high standing ≥ 0.3 km above the two-ring mean, rain under 1,200 mm, coldest month ≥ 5 °C (mostly savanna and dry country, Wikipedia, Inselberg) | 1 | 600 | 15 |
| Great peak | Local high at least 2.5 km | 1 | 800 | 30 |
| Rift valley | Land in the rift-valley terrain feature | 3 | 1500 | 6 |
| Caldera | Supervolcano vent on land | 1 | 500 | 5 |
| Flood basalt | Basalt land in the large igneous province feature | 5 | 1000 | 6 |
| Geysers | Active land vent (not an oceanic hotspot) with rain ≥ 500 mm; supervolcano first, then land hotspot, then arc (about half of Earth's geysers are at Yellowstone, NPS) | 1 | 1500 | 5 |
| Glacier | Glaciated land at least 1.5 km high, in an ice body of at most 400 cells (so ice sheets are left out) | 2 | 800 | 15 |
| Tidewater glacier | Glaciated coastal land | 1 | 800 | 10 |
| Ocean trench | Ocean in the trench feature, marked at its deepest cell | 3 | 1500 | 10 |
| Impact crater | A crater at least 5 km across, ranked by diameter (see below) | 1 | 300 | 12 |

## Impact craters

Two sources feed the impact crater rule (`impacts/`):

1. **Stamped craters.** When the `craters` parameter is above 0, `CRATERS.applyCraters` now returns each crater's centre region and diameter, and those count as craters. The parameter is 0 by default, and its craters are the large, heavily cratered kind (hundreds of km across) meant for airless worlds.
2. **Surviving impact structures.** Every procedural world also gets a seeded record of old impact structures with no terrain change, like the cave sites. The count is Earth's 190 confirmed impact structures (Earth Impact Database) scaled by the world's land area against Earth's 148.9 million km². Each is placed on a land region with weight by how well its rock keeps craters: 3 on old craton rock (shield, greenstone, gneiss, granite), 1 on sedimentary rock and slate, 0.5 on volcanic rock and salt, 0.25 on young cover; doubled where rain is under 250 mm; none under present ice. These weights are choices, set from where Earth's known craters cluster (old shields and deserts, from memory). Diameters follow a Pareto tail, 1 km × u^(−1/0.7) capped at 300 km, so about a fifth exceed 10 km and a few exceed 100 km (a choice, from memory of the confirmed record's sizes, not fitted).

Markers take the largest craters of 5 km or more.

## Icons

Each badge carries a white glyph for its type (`src/ui/components/primitives/icons/landform-icon-paths.ts`, 24-unit filled paths like the weather and holy-site icons), and the swatch colour shows its group (coast, rivers and lakes, karst, dry lands, mountains and plates).

## Counts

Seeds 14963991, 20251107 and 77031 at default settings, from `src/test/landforms/counts.diagnostic.smoke.test.ts` (run with `LANDFORM_COUNTS=1`, about 60 s for three worlds; it writes `stats/landforms/<UTC timestamp>-counts/report.md`). Each cell is markers kept (features that qualified).

| Type | 14963991 | 20251107 | 77031 |
|---|---|---|---|
| Atoll | 7 (13) | 3 (4) | 9 (12) |
| Barrier reef | 6 (45) | 6 (59) | 6 (30) |
| Fjords | 20 (102) | 20 (105) | 20 (147) |
| Sea cliffs | 20 (144) | 20 (211) | 20 (158) |
| Barrier islands | 20 (59) | 18 (31) | 18 (37) |
| River delta | 17 (20) | 13 (14) | 16 (17) |
| Black sand beach | 10 (67) | 10 (76) | 10 (75) |
| Blue holes | 6 (146) | 6 (183) | 6 (193) |
| Great waterfall | 5 (6) | 6 (17) | 6 (41) |
| Waterfall | 40 (810) | 40 (859) | 40 (919) |
| Canyon | 3 (4) | 11 (20) | 10 (14) |
| Gorge | 6 (8) | 9 (22) | 12 (25) |
| Inland delta | 6 (98) | 6 (81) | 6 (86) |
| Rift lake | 6 (74) | 6 (27) | 6 (58) |
| Salt flat | 8 (23) | 8 (17) | 8 (20) |
| Salt lake | 6 (8) | 6 (6) | 8 (13) |
| Below sea level | 4 (11) | 4 (11) | 4 (8) |
| Tower karst | 8 (100) | 8 (105) | 8 (124) |
| Stone forest | 4 (135) | 4 (163) | 4 (160) |
| Sinkholes | 6 (110) | 6 (97) | 6 (128) |
| Great cave | 5 (856) | 5 (716) | 5 (860) |
| Travertine terraces | 3 (18) | 3 (14) | 3 (26) |
| Sand sea | 12 (33) | 15 (44) | 15 (46) |
| Mesas | 8 (84) | 8 (146) | 8 (110) |
| Badlands | 8 (284) | 8 (279) | 8 (273) |
| Inselberg | 15 (100) | 15 (145) | 15 (68) |
| Great peak | 30 (465) | 30 (588) | 30 (561) |
| Rift valley | 3 (8) | 4 (8) | 6 (25) |
| Caldera | 3 (3) | 2 (2) | 3 (3) |
| Flood basalt | 3 (3) | 0 (0) | 3 (4) |
| Geysers | 5 (135) | 5 (152) | 5 (167) |
| Glacier | 1 (1) | 2 (3) | 2 (3) |
| Tidewater glacier | 3 (12) | 3 (9) | 4 (18) |
| Ocean trench | 10 (347) | 10 (326) | 10 (356) |
| Impact crater | 12 (66) | 12 (67) | 12 (68) |
| Total | 329 | 332 | 352 |

Most types fill their cap, so the cap sets how many show. The rare ones are limited by the world itself: atolls by the few extinct oceanic hotspot vents in warm water, calderas by the three supervolcanoes, flood basalts by the large igneous provinces on land (none on 20251107), and glaciers because nearly all present ice sits in ice sheets.

## Not modelled

- Atoll lagoons and barrier-island and dune geometry: markers stand in for them. Surviving impact structures don't change the terrain.
- Past ice extent is not kept on the world, so fjords use steep high-latitude coasts as a stand-in.
- At about 55 km between regions, a waterfall or canyon marks a river reach, not a drawn feature.
