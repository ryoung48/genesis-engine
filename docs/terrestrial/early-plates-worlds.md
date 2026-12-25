# Early plate tectonics worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `earlyPlates` makes a world whose first true plates have just begun to move. A few very long, bowed trenches run past whole continents and on into arcs of small islands. The mountain belts beside them are broad but low, lands that have met are joined by thin ranges, wide shallow seas lie behind the arcs, and the coasts are drowned. The setting is the tenth choice of the switch in the Generate panel, **Early Plate Tectonics**.

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. [Mature](tectonics.md), [young](young-worlds.md), [drip-and-plume](drip-and-plume-worlds.md), [stagnant lid](stagnant-lid-worlds.md), [squishy lid](squishy-lid-worlds.md), [deformable lid](deformable-lid-worlds.md), [episodic mobile lid](episodic-lid-worlds.md), [sluggish lid](sluggish-lid-worlds.md) and [distributed deformation](distributed-deformation-worlds.md) worlds are not changed by any of this.

## Order of work

`EARLY_PLATES_WORLD.run` (`src/model/pipelines/early-plates-world`) takes the place of all the plate stages of a mature world. The ground is built in `geography/early-plates/ground`, in this order:

1. **Trench lines and continents** (`continents`, `shapes`, `chains`). Land Concentration alone sets the number of continents: one at full, three by default, eight at none. Size Variety alone sets how unequal they are: all alike at none, and the largest about five times the smallest at full. The best of 140 tries is kept for each step.
   - The first and largest continent and the second share one trench line. The line curves around each of them by 4 to 6 degrees every 1,000 km, turns back by 58 to 92 degrees in the gap between them, and runs on for 3,000 to 5,200 km past each end.
   - The first continent lies right behind the trench. A lobe leads inland from it, and beyond the lobe lies a second land with a hanging peninsula, joined on along a suture. The suture is part of another trench line, which leaves the land at its far end and bends around into an open arc of 9,000 to 13,000 km.
   - The second continent touches the trench only at its near end. The rest of it stands 2,000 to 2,800 km back, behind a back-arc sea.
   - The third continent has no trench. It is parting: a sea ridge starts inside it, in a narrowing gulf between two arms of land.
   - Any further continents take turns between one with its own shorter trench and one that is parting.
2. **Outline** (`outline`, with `distributed/outline`). Each continent gets its own share of the land, and a sea is kept between neighbours. Narrow inlets are cut into the coasts. The coast beside a trench stays about 330 km from it. When more than half the globe is land, the bodies are the seas instead, and thin sutures are fitted across the land.
3. **Ridges** (`spreading`). A ridge runs out of the gulf of a parting continent for up to 11,000 km and stops 1,000 km short of a trench. A second one is the longest of 420 tries at a winding line in open sea. Each is a pale band of shallower floor, up to 4,000 km wide, with torn edges.
4. **Islands** (`isles`). Uneven islands along every stretch of trench without a continent, a third of them with a smaller one behind, longer strips of land in front of the back-arc sea, and one or two trails of four to six shrinking islands left by a hotspot.
5. **Mountains** (`highlands`). The belt on the first continent runs nearly the whole length of its coast, up to 1,900 km wide and little over 1 km high, drawn out into streaks. A streaked upland stands alone on the lobe. The sutures carry ranges 400 to 550 km wide. Short, low streaks lie elsewhere.
6. **Grain** (`sluggish-lid/flow-guide`, `deformable-lid/flow`). One direction for every place, along the belts, trenches and arms of land and slanting across the ridges. Streaks on land and on the sea floor follow it.
7. **Heights** (`ground`). The coast, plains, highlands and sea floor each get the layered noise that mature worlds use (`episodic-lid/texture`), scaled by **Roughness**. It is held back on a coast beside a trench. The sea floor lies at one depth, about 4.2 km, with wide shelves and a shallow platform 800 to 1,900 km wide behind each arc.
8. **Straits** (`distributed/straits`). A sea with no way out is opened to the ocean along the shortest low path, on the plan and once more on the final heights, when half the globe or less is land.

After erosion (`scar` in the pipeline) the ground gets three quarters of its first shape back, because erosion had blurred the streaks. The whole ground is then raised or lowered by one amount so that the land is the share asked for, seas too small to count as sea are raised to a dry floor, and hollows on land are filled to their lowest outlet.

**Plates** (`sluggish-lid/plates`). Closed plates are drawn after the ground is finished. Their edges are the same trench lines and ridges, joined by quiet edges that slide past each other. So this kind's own trench lines do shape the land: they set where the trenches, arcs, coastal belts and the joined land lie. None of the plate stages of a mature world is run, and the **Plates** setting of the Generate panel has no effect here.

**Crust** (`early-plates/crust`, on `distributed/crust`). The continents are old craton, 3 billion years old, with lava plains. Coastal belts and arcs are arc crust, and hotspot islands are fresh basalt. Every belt carries a start and an end: coastal belts have been active for 140 to 220 million years and arcs for 90, sutures at a plate edge for 40 to 80, and the ranges inland date from one of three older rounds that ended 540, 360 or 190 million years ago. The height of the plain, the lift of the ranges and the thickening under them (7 km for each km of lift) are recorded with them. No step works these into sediments yet.

**Volcanoes** come from the trench lines, one every 900 to 2,000 km, from the ridges, one every 800 to 1,900 km, and from the first two islands of a hotspot trail.

## What later stages read

The plates have no motion and the plate fronts are empty. The boundary record is filled from the drawn lines: trenches are converging, ridges spreading, sutures converging on land, and quiet edges sliding. Its strength fades over 800 km, so earthquakes gather on all of them, at 0.7 of the rate of a mature world. The distance fields hold only the distance to the coast. The volcano hazard, eruptions, geysers and calderas come from the volcano sites.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of an early plate tectonics world supplied by the project's owner.

| Feature | In the model |
|---|---|
| Broad coastal orogenies | The belt along the first continent's coast, feature `Volcanic Arc` |
| Low topography | Belts little over 1 km high, and almost no ground above 3 km |
| Long supercontinent cycles | Old cores in every continent, 3 billion years old. It has no shape on the map |
| High sea level (possible) | Wide shelves and drowned inlets. Land Coverage and Sea Level alone set how much water there is |
| Drip-induced uplift (possible) | The streaked upland on the lobe, away from any plate edge |
| Thin collisional orogenies (possible) | The ranges on the sutures, feature `Fold Ridges` |
| Wide backarcs (possible) | The sea between the second continent and its strips of land, and the platforms behind the arcs |

## Constants

All are in `geography/early-plates/early-config`. They were tuned by eye and by the measurements below; none is a measured value for a real planet.

## Limits

Eight worlds at 30% land and default settings (seeds 2, 3, 5, 7, 9, 11, 14 and 77031), beside the picture:

| | Picture | Here |
|---|---|---|
| Land above 1 km | 25% | 21 to 24% |
| Land above 2 km | 3% | 2 to 3% |
| Land above 3 km | none | almost none |
| Largest highland | 12 million km² | 13 to 16 million km² |
| Second largest | 4.1 million km² | 2.1 to 4.7 million km² |
| Bend of the long trench in 1,000 km | 11° | 8 to 11° |
| Sharpest bend in 1,000 km | 43° | 30 to 52° |
| Long trench | 27,000 km, cut by the frame | 33,000 to 36,000 km |
| Second trench | 12,000 km | 9,000 to 12,000 km |
| Trench without a continent that has islands | 73% | 62 to 78% |
| Median island width across the arc | 200 km | 200 to 300 km |
| Share of the convex hull a main land fills | 66 to 74% | 63 to 83% |
| Coast length over smoothed coast | 2.0 | 2.3 to 2.5 |
| Shelf, share of the sea | 13% | 10 to 14% |
| Shallow sea floor, share of the sea | 28% | 25 to 29% |
| Volcanoes | 48 | 49 to 54 |

- The picture has 19% land and the default is 30%, so the continents are larger than in it. 19% comes closest.
- The second continent is still a little fuller than the picture's: it fills 73 to 83% of its convex hull, and the picture's main lands 66 to 74%.
- The noise makes coasts a little rougher than the picture's, and belts more broken into small highlands: a third or more of the high ground lies in patches under 1 million km², where the picture has a sixth.
- The sea right behind an arc is shallow for about 600 km and then deepens; in the picture the shallow floor is patchier.
- Sea Level acts strongly, because the land is low: on seed 2, 30% land becomes 42% at 0.9, with four small seas cut off, and 6% at 1.1.
- Above half the globe as land the picture gives no guide. The seas are then separate by design.
- At full concentration nearly all land is one continent, so Size Variety only changes the smaller islands.

## Checks

`src/test/tectonics/early-plates-world.smoke.test.ts`: land share at several coverages, the number of continents by concentration and their sizes by variety, rougher coasts with more Roughness, one long trench past two continents and clear of land, a broad and low coastal belt, a thin range where lands join, a ridge that starts in a gulf, no sea cut off from the ocean, closed plates, old cores with young belts, belt dates, settlement, earthquakes, and the same world twice for one seed whatever the plate count.
