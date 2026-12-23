# Landform markers

A procedural world gets a list of notable natural places: canyons, atolls, waterfalls, tower karst and 30 more types. The map shows them as badges, like the eruption and quake badges, when **Landforms** is ticked in any terrain view. Code: `src/model/geography/terrain/landforms` (the rules are in `rules/`, the derived relief fields in `relief/`, the constants in `landform-config`).

The stage runs in `generate-world` right after the post-elevation pipeline (stage `landforms`, about 200 ms at 204,000 regions), because it reads the shore, seabed, karst and cave layers and the volcano vents, which only exist there. It writes `world.landformSites` (`region`, `type`, `rank`, `sizeCells`) and `world.landformStats`; the sites go to the UI through the worker transfer list. Earth imports have none (they have no rock, shore, karst or seabed layers).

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

## Counts

Seeds 14963991, 20251107 and 77031 at default settings, from `src/test/landforms/counts.diagnostic.smoke.test.ts` (run with `LANDFORM_COUNTS=1`, about 60 s for three worlds; it writes `stats/landforms/<UTC timestamp>-counts/report.md`). Each cell is markers kept (features that qualified).

| Type | 14963991 | 20251107 | 77031 |
|---|---|---|---|
| Atoll | 7 (13) | 3 (4) | 9 (12) |
| Barrier reef | 6 (41) | 6 (59) | 6 (30) |
| Fjords | 20 (79) | 20 (86) | 20 (112) |
| Sea cliffs | 20 (118) | 20 (179) | 20 (124) |
| Barrier islands | 20 (84) | 20 (58) | 20 (51) |
| River delta | 20 (32) | 20 (26) | 20 (25) |
| Black sand beach | 10 (67) | 10 (75) | 10 (74) |
| Blue holes | 6 (129) | 6 (165) | 6 (180) |
| Great waterfall | 4 (5) | 6 (15) | 6 (39) |
| Waterfall | 40 (777) | 40 (820) | 40 (877) |
| Canyon | 3 (4) | 11 (20) | 9 (12) |
| Gorge | 4 (6) | 10 (23) | 12 (23) |
| Inland delta | 6 (97) | 6 (80) | 6 (85) |
| Rift lake | 6 (90) | 6 (27) | 6 (74) |
| Salt flat | 8 (26) | 8 (23) | 8 (26) |
| Salt lake | 8 (21) | 8 (22) | 8 (26) |
| Below sea level | 4 (30) | 4 (35) | 4 (40) |
| Tower karst | 8 (99) | 8 (106) | 8 (135) |
| Stone forest | 4 (137) | 4 (171) | 4 (160) |
| Sinkholes | 6 (107) | 6 (106) | 6 (122) |
| Great cave | 5 (863) | 5 (719) | 5 (869) |
| Travertine terraces | 3 (16) | 3 (15) | 3 (24) |
| Sand sea | 10 (28) | 15 (46) | 15 (45) |
| Mesas | 8 (79) | 8 (133) | 8 (99) |
| Badlands | 8 (290) | 8 (281) | 8 (290) |
| Inselberg | 15 (101) | 15 (143) | 15 (66) |
| Great peak | 30 (448) | 30 (555) | 30 (534) |
| Rift valley | 3 (8) | 4 (8) | 6 (25) |
| Caldera | 3 (3) | 2 (2) | 3 (3) |
| Flood basalt | 3 (3) | 1 (1) | 3 (4) |
| Geysers | 5 (136) | 5 (153) | 5 (167) |
| Glacier | 1 (1) | 2 (2) | 1 (4) |
| Tidewater glacier | 3 (12) | 3 (8) | 4 (18) |
| Ocean trench | 10 (347) | 10 (328) | 10 (356) |
| Total | 317 | 333 | 344 |

Most types fill their cap, so the cap sets how many show. The rare ones are limited by the world itself: atolls by the few extinct oceanic hotspot vents in warm water, calderas by the three supervolcanoes, flood basalts by the large igneous provinces on land, and glaciers because nearly all present ice sits in ice sheets.

## Not modelled

- Atoll lagoons, barrier-island and dune geometry, and impact crater positions: markers stand in for them, and craters have none.
- Past ice extent is not kept on the world, so fjords use steep high-latitude coasts as a stand-in.
- At about 55 km between regions, a waterfall or canyon marks a river reach, not a drawn feature.
- Badges have no icons yet; the swatch colour shows the group (coast, rivers and lakes, karst, dry lands, mountains and plates).
