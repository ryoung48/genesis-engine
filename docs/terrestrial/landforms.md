# Landform markers

A procedural world gets a list of notable natural places: canyons, atolls, waterfalls, tower karst, impact craters and 22 more types. The map shows them as badges, like the eruption and quake badges, when **Landforms** is ticked in any terrain view. Code: `src/model/geography/terrain/landforms` (the rules are in `rules/`, the derived relief fields in `relief/`, the constants in `landform-config`).

The stage runs in `generate-world` right after the post-elevation pipeline (stage `landforms`, about 250 to 350 ms at 204,000 regions), because it reads the shore, seabed, karst and cave layers and the volcano vents, which only exist there. It writes `world.landformSites` (`region`, `type`, `rank`, `sizeCells`) and `world.landformStats`; the sites go to the UI through the worker transfer list. Earth imports have none (they have no rock, shore, karst or seabed layers).

## How a site is chosen

1. Each rule scores every region (0 means it doesn't qualify).
2. Connected regions with a score above 0 form one feature. A feature smaller than the rule's `minCells`, or larger than `maxCells`, is dropped.
3. A feature's marker goes on its highest-scoring region, and the feature is ranked by its summed score (so a sand sea ranks by size, a waterfall by its drop).
4. Features are taken best first, skipping any within the rule's spacing of one already kept, up to the rule's cap.

`rank` is the position within its type, so the renderer's greedy de-clutter keeps each type's best marker first when zoomed out.

Derived fields (`relief/`): the coldest monthly mean temperature, absolute latitude, the mean elevation of land regions within two mesh rings (for canyon and gorge depth), how many mesh steps away the nearest cell classed mountains is (0, 1, 2, or 3 for farther), and a downstream neighbour for river cells (the lowest land neighbour carrying at least as much flow).

## Rules

All thresholds are design choices unless a source is named. Spacing is great-circle distance between markers of the same type.

| Type | Qualifies when | Min cells | Spacing km | Cap |
|---|---|---|---|---|
| Atoll | Extinct oceanic hotspot vent on an ocean cell with its top between −2 and +0.5 km, coldest month ≥ 18 °C (the seabed coral gate) | 1 | 400 | 40 |
| Barrier reef | Coral seabed with share ≥ 4% | 8 | 1500 | 6 |
| Fjords | Shore setting fjord, or a steep coast poleward of 45° on hard rock (a stand-in for past ice, which the world doesn't keep; fjord regions lie poleward of about 42°, World Ocean Assessment) | 1 | 600 | 20 |
| Sea cliffs | Cliff shore in the top 10% of open-water exposure, not on soft rock | 1 | 800 | 20 |
| River delta | River mouth carrying ≥ 1,000 m³/s with a delta setting or label | 1 | 500 | 20 |
| Blue holes | Ocean at most 120 m deep beside exposed, active carbonate karst on land, coldest month ≥ 18 °C (blue holes sit in shallow carbonate platforms and formed while the sea was 100 to 120 m lower) | 1 | 1500 | 6 |
| Great waterfall | Waterfall rule with flow ≥ 1,000 m³/s | 1 | 500 | 6 |
| Waterfall | River cell (≥ 30 m³/s, not young, shale or salt rock) whose drop to its downstream cell is ≥ 0.25 km and at least 3 times the drops just above and below it (a lip, not a steady slope); waterfalls don't persist on soft rock (Waterfalls review, Quaestiones Geographicae 2020) | 1 | 300 | 40 |
| Canyon | River ≥ 100 m³/s cut ≥ 0.6 km below the two-ring mean, rain under 600 mm, on sandstone, limestone or shale | 2 | 800 | 12 |
| Gorge | Same cut with rain ≥ 800 mm on hard rock | 2 | 800 | 12 |
| Salt flat | Pan lake cells | 3 | 800 | 8 |
| Salt lake | Salt lake cells | 2 | 800 | 8 |
| Tower karst | Limestone, long karst, not relict, coldest month ≥ 15 °C, rain ≥ 1,200 mm, below 1.5 km (carbonate covers 15.2% of ice-free land but only 13.1% of it is tropical, Goldscheider et al. 2020) | 2 | 1000 | 8 |
| Stone forest | Limestone, not relict, coldest month ≥ 10 °C, rain 600 to 1,200 mm, slope score ≥ 0.3 | 1 | 1500 | 4 |
| Sinkholes | Region holding a sinkhole cave site, flat, coldest month ≥ 15 °C | 1 | 1000 | 6 |
| Great cave | Longest solution or lava cave sites | 1 | 500 | 5 |
| Sand sea | Dune sand (young kind erg); 85% of moving sand sits in ergs over 32,000 km², about 13 cells (Wikipedia, Erg) | 10 | 1000 | 15 |
| Mesas | Sandstone or limestone classed hill or plateau with no neighbour classed mountains (a mesa stands above a surrounding plain), rain under 400 mm, ≥ 0.8 km high, slope score 0.15 to 0.6 | 3 | 1000 | 8 |
| Badlands | Shale or young non-dune rock classed hill or plateau, rain 150 to 500 mm, slope score 0.2 to 0.6, at most 2 km high, no neighbour classed mountains; scores double two steps from a mountain cell (see below) | 2 | 1000 | 8 |
| Great peak | Local high at least 2.5 km, classed mountains, not on or beside a volcano marker | 1 | 800 | 30 |
| Rift valley | Land in the rift-valley terrain feature | 3 | 1500 | 6 |
| Caldera | Supervolcano vent on land | 1 | 500 | 5 |
| Volcano | Any other land vent, active or extinct, classed mountains and standing ≥ 1 km above the mean of the cells within two mesh rings (sea counts as 0), ranked by that rise; not on or beside a caldera marker | 1 | 800 | 20 |
| Geysers | Active land vent (not an oceanic hotspot) with rain ≥ 500 mm; supervolcano first, then land hotspot, then arc (about half of Earth's geysers are at Yellowstone, NPS) | 1 | 1500 | 5 |
| Glacier | Glaciated land at least 1.5 km high, in an ice body of at most 400 cells (so ice sheets are left out) | 2 | 800 | 15 |
| Ocean trench | Ocean in the trench feature, marked at its deepest cell | 3 | 1500 | 10 |
| Impact crater | A crater at least 5 km across, ranked by diameter (see below) | 1 | 300 | 12 |
| Lava lake | Land in the lava lake feature. Only [heat pipe worlds](heat-pipe-worlds.md) have any | 3 | 1500 | 5 |

## Markers and the topography class

These rules go by the topography class the map shows (`CLASSIFICATION.classifyTopography`), so a marker never contradicts the ground under it.

- **Badlands** form where soft, clay-rich rock is cut into gullies: on plains and plateaus, and in the basins beside ranges. The South Dakota badlands are cut into mudstone, claystone and ash washed out of the Black Hills and top out at 1,020 m; the Painted Desert badlands lie on the Colorado Plateau at 1,630 to 1,900 m. That sets the 2 km ceiling. The lowest slope score, 0.2, is the one the classifier uses for hills, and the highest, 0.6, is the one that makes ground above 0.5 km a mountain. Flat and marsh cells are left out, because their only ground this steep is coast below 0.1 km. Doubling the score at two steps (about 100 km) from a range is a choice.
- **Great peaks** must be classed mountains. A volcano standing alone counts when its own cell is classed so; a high point on a level plateau doesn't.

Over six worlds (seeds 14963991, 20251107, 77031, 424242, v5tp7z and k3n8qa), 41 of 48 badlands sat on mountain cells before these checks and none do now (47 on hills, 1 on a plateau). For great peaks, 10 of 180 sat on plateau cells and none do now.

- **Mesas** need the same open hill or plateau ground as badlands. Of 48 over the same six worlds, 8 sat on mountains before.
- **Atolls and blue holes** must be ocean. All 36 blue holes and 12 of 38 atolls sat on land before; 27 atolls remain, because a warm world can have few drowned volcanoes near the surface (seed 20251107 keeps one).
- **Volcanoes** are the land vents the terrain really shows as high ground. Supervolcanoes keep the caldera marker and drowned volcanoes the atoll one. Where a volcano is also a great peak, only the volcano is marked, so one place gets one badge. The 1 km rise is a choice; the cap, not the rise, limits how many show.

## Impact craters

Two sources feed the impact crater rule (`impacts/`):

1. **Stamped craters.** On a [young](young-worlds.md), [drip-and-plume](drip-and-plume-worlds.md) or [stagnant lid](stagnant-lid-worlds.md) world, and when the `craters` parameter is above 0, `CRATERS.applyCraters` now returns each crater's centre region and diameter, and those count as craters. The parameter is 0 by default, and its craters are the large, heavily cratered kind (hundreds of km across) meant for airless worlds.
2. **Surviving impact structures.** Every procedural world also gets a seeded record of old impact structures with no terrain change, like the cave sites. The count is Earth's 190 confirmed impact structures (Earth Impact Database) scaled by the world's land area against Earth's 148.9 million km². Each is placed on a land region with weight by how well its rock keeps craters: 3 on old craton rock (shield, greenstone, gneiss, granite), 1 on sedimentary rock and slate, 0.5 on volcanic rock and salt, 0.25 on young cover; doubled where rain is under 250 mm; none under present ice. These weights are choices, set from where Earth's known craters cluster (old shields and deserts, from memory). Diameters follow a Pareto tail, 1 km × u^(−1/0.7) capped at 300 km, so about a fifth exceed 10 km and a few exceed 100 km (a choice, from memory of the confirmed record's sizes, not fitted).

Markers take the largest craters of 5 km or more.

## Icons

Each badge carries a white glyph for its type (`src/ui/components/primitives/icons/landform-icon-paths.ts`, 24-unit filled paths like the weather and holy-site icons), and the swatch colour shows its group (coast, rivers and lakes, karst, dry lands, mountains and plates).

## Counts

Seeds 14963991, 20251107 and 77031 at default settings, from `src/test/landforms/counts.diagnostic.smoke.test.ts` (run with `LANDFORM_COUNTS=1`, about 60 s for three worlds; it writes `stats/landforms/<UTC timestamp>-counts/report.md`). Each cell is markers kept (features that qualified).

| Type | 14963991 | 20251107 | 77031 |
|---|---|---|---|
| Atoll | 4 (9) | 1 (1) | 9 (11) |
| Barrier reef | 6 (45) | 6 (59) | 6 (30) |
| Fjords | 20 (102) | 20 (105) | 20 (147) |
| Sea cliffs | 20 (144) | 20 (211) | 20 (158) |
| River delta | 17 (20) | 13 (14) | 16 (17) |
| Blue holes | 6 (47) | 6 (60) | 6 (76) |
| Great waterfall | 5 (6) | 6 (17) | 6 (41) |
| Waterfall | 40 (810) | 40 (859) | 40 (919) |
| Canyon | 3 (4) | 11 (20) | 10 (14) |
| Gorge | 6 (8) | 9 (22) | 12 (25) |
| Salt flat | 8 (23) | 8 (17) | 8 (20) |
| Salt lake | 6 (8) | 6 (6) | 8 (13) |
| Tower karst | 8 (100) | 8 (105) | 8 (124) |
| Stone forest | 4 (135) | 4 (163) | 4 (160) |
| Sinkholes | 6 (110) | 6 (97) | 6 (128) |
| Great cave | 5 (856) | 5 (716) | 5 (860) |
| Sand sea | 12 (33) | 15 (44) | 15 (46) |
| Mesas | 8 (57) | 8 (87) | 8 (81) |
| Badlands | 8 (206) | 8 (197) | 8 (201) |
| Great peak | 30 (437) | 30 (519) | 30 (537) |
| Rift valley | 3 (8) | 4 (8) | 6 (25) |
| Caldera | 3 (3) | 2 (2) | 3 (3) |
| Volcano | 20 (92) | 20 (92) | 20 (116) |
| Geysers | 5 (135) | 5 (152) | 5 (167) |
| Glacier | 1 (1) | 2 (3) | 2 (3) |
| Ocean trench | 10 (347) | 10 (326) | 10 (356) |
| Impact crater | 12 (66) | 12 (67) | 12 (68) |
| Total | 276 | 285 | 303 |

Most types fill their cap, so the cap sets how many show. The rare ones are limited by the world itself: atolls by the few extinct oceanic hotspot vents in warm water, calderas by the three supervolcanoes, and glaciers because nearly all present ice sits in ice sheets.

## Not modelled

- Atoll lagoons and dune geometry: markers stand in for them. Surviving impact structures don't change the terrain.
- Past ice extent is not kept on the world, so fjords use steep high-latitude coasts as a stand-in.
- At about 55 km between regions, a waterfall or canyon marks a river reach, not a drawn feature.
