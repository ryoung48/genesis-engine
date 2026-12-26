# Ridge-only sluggish lid worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `ridgeOnly` makes a world whose plates spread apart at sea ridges and never sink. The lid moves slowly, so the crust that the ridges push outward is squeezed into land: plateaus with long, sweeping arms, high where the arms meet, drawn out into fine streaks that follow the arms. There are no trenches, no island arcs and no volcanoes on the continents. It is the type **Ridge-Only Sluggish Lid** on the Seismology line of the planet card; see [tectonic types](../celestial/tectonic-types.md).

[Rozel and others (2015)](../../README.md#references) found this state in models of a convecting mantle, between a stagnant and a mobile lid: one or two ridges form in a lid that stays whole, with no subduction, and the lid around them is under compression and moves about ten times more slowly than the mantle below. The model here takes the ridges, the lack of trenches and the compressed land from that. The shapes come from the picture below, and nothing is simulated.

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. The other kinds, the [sluggish lid](sluggish-lid-worlds.md) among them, are not changed by any of this.

## Order of work

`RIDGE_ONLY_WORLD.run` (`src/model/pipelines/ridge-only-world`) takes the place of all the plate stages of a mature world. The ground is built in `geography/ridge-only/ground`, in this order:

1. **Arms** (`arms`). Land Concentration alone sets the number of continents: one at full, three by default, eight at none. Size Variety alone sets how unequal they are: all alike at none, and the largest about five times the smallest at full. Each continent has two to five arms (20, 42, 26 and 12 worlds in a hundred for the largest continent), at uneven angles and of uneven length. They bend by up to 51 degrees, mostly the same way round. A continent smaller than 4,200 km across has at most three.
2. **Outline** (`outline`). The arms blend into one body with hollow sides between them. Each body is raised or lowered until it holds its share of the land, and a strait is kept between two bodies. When more than half the globe is land, the bodies are the seas instead: long, full ones, each with its own ridge.
3. **Ridges** (`lid/sea-lines`). The best of 520 tries at a winding line of 15,000 to 21,000 km in open sea, and in 55% of worlds a second of 6,000 to 11,000 km. They are shorter where there is no room. Where no such line fits, up to five short ones are laid in the seas there are.
4. **Grain** (`sluggish-lid/flow-guide`, with `deformable-lid/flow`). One direction for every place, blended from all arms at once. Between two arms it runs along the hollow coast, and it parts where the arms meet. Near a ridge it runs across the ridge.
5. **Slivers** (`outline`). One to three thin, broken lands lie 700 to 1,700 km off each larger continent, along the grain.
6. **Coast**. Bent at two sizes that follow the size of the continent, averaged along the grain over 900 km, and drawn out into tongues.
7. **Plateaus** (`plateaus`). The ground rises with the distance inland, measured against the width of the continent. A high core stands where the arms meet, and up to two smaller ones on each arm.
8. **Fold belts** (`plateaus`). See below.
9. **Sea floor** (`sluggish-lid/rises`). A ridge is a swell about 2,700 km wide with notched flanks. Its crest stays below the sea, with shoals along a third to a half of it. The rest of the floor lies at about 3.75 km.
10. **Island chains** (`trails`). One to three volcanoes away from ridge and land, each with three to five sinking islands behind it, leading away from the nearest ridge as the plate would carry them.

The coasts, plains, plateaus and sea floor are roughened with the [layered noise](world-texture.md) that mature worlds use, scaled by Roughness. On land it is first averaged along the grain, over 300 km at the coast and 420 km inland, so it lengthens the streaks instead of breaking them up.

An enclosed sea of less than 2.6 million km² is filled. At half land or less, a larger one is opened to the ocean along the shortest low path (`distributed/straits`).

After erosion the ground gets 80% of its first shape back, because erosion blurs the streaks. The whole ground is then raised or lowered by one amount so that the land is the share asked for.

**Plates** (`sluggish-lid/plates`). Closed plates are drawn after the ground is finished, so they do not shape the land. Their edges are the ridges and one line of squeezing through each continent, along its two longest arms, joined by quiet edges that slide past each other. The **Plates** setting has no effect here, and none of the plate stages of a mature world is run.

**Crust** (`crust`). Low ground is old craton. High plateaus are old collision crust, 900 to 120 million years old, worn deep. Fold belts are young. Island chains are fresh basalt. The [shared sediment step](tectonics-record.md#sediment-on-the-other-world-kinds-lidsediment) then lays sandstone, shale and limestone on the low ground and the coasts, with the settings in `sediment`. It reads the heights and leaves them as they are.

**Volcanoes** stand on the crest of the ridges every 380 to 1,850 km, and one at the head of each island chain.

## Fold belts

The picture marks broad fold-and-thrust belts as possible, with a question mark, so they are kept low and are not everywhere. On each continent the side that faces the nearest ridge carries one, and in 40% of continents the next side does too. A belt is a broad band behind the coast with long rows of low hills, 0.3 km higher on average, and it fades in and out along the coast. It covers 11 to 40% of the land and carries the feature `Fold Ridges`. On worlds that are mostly land the belts lie along one side of the lines of squeezing.

## What later stages read

The plates have no motion and the plate fronts are empty. The boundary record is filled from the drawn edges: ridges spreading, the lines of squeezing converging on land, and quiet edges sliding. Earthquakes gather on them at 0.45 of the rate of a plate world, and none comes from subduction.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of a ridge-only sluggish lid world supplied by the project's owner.

| Feature | In the model |
|---|---|
| No subduction | No trenches, arcs or arc crust |
| Slow plate motion | Few closed plates, few earthquakes, short island chains |
| Compacted plateaus | The armed plateaus, feature `Plateau Uplift` |
| Broad fold-and-thrust belts (possible) | The low belts on the sides facing a ridge, feature `Fold Ridges` |

## Constants

All are in `geography/ridge-only/ridge-only-config`. They were tuned by eye and by the measurements below; none is a measured value for a real planet.

## Limits

Four worlds at 30% land and full Land Concentration (seeds 2, 8, 11 and 14), beside the picture, which has one continent:

| | Picture | Here |
|---|---|---|
| Land | 32% | 30% |
| Land above 1 km | 48% | 40 to 51% |
| Land above 2 km | 15% | 12 to 18% |
| Land above 3 km | 2.1% | 1.6 to 2.6% |
| Share of the convex hull the continent fills | 71% | 57 to 69% |
| Coast length over smoothed coast | 1.74 | 1.62 to 1.71 |
| Edge of the ground above 1 km, the same | 2.6 | 2.3 to 2.6 |
| Edge of the ground above 2 km, the same | 2.7 | 2.9 to 4.1 |
| Reach of a streak along and across the grain, at the coast | 450 and 100 km | 350 to 400 and 100 to 150 km |
| The same at the edge of the ground above 1 km | 300 and 100 km | 300 to 350 and 100 km |
| Smaller lands of 0.05 to 3 million km² | 15, 3.7 million km² | 11 to 18, 1.7 to 5.3 million km² |
| Shelf, share of the sea | 16% | 13 to 14% |
| Shallow sea floor, share of the sea | 31% | 29 to 33% |
| Longest ridge | 20,000 km | 18,000 to 21,000 km |
| Length of that ridge over its straight length | 1.13 | 1.07 to 1.11 |
| Bend of that ridge in 1,000 km | 9° | 11 to 13° |
| Ridge crest with shoals | 51% | 30 to 46% |
| Volcanoes | 19 | 21 to 26 |

- The default Land Concentration of 0.75 gives three continents. Full concentration gives one, as in the picture.
- The ground above 2 km is more ragged than in the picture, where the highest core is nearly solid.
- With several continents there is more shelf, 22 to 26% of the sea, and the ridges are shorter, 11,000 to 25,000 km in all.
- At a few points a ridge volcano breaks the surface as a small island. In the picture none does.
- Land comes out as asked from 0 to 100%. At default concentration the largest continent holds 35% of the land with no Size Variety and 59% at full. At full concentration Size Variety does nothing, because there is one continent. Two continents now and then touch: in 1 of 16 trial worlds with three, none of 16 with five and 2 of 16 with eight.
- Sea Level moves the coast a long way: on seed 2, 30% of land becomes 14% at 1.1 and 53% at 0.9, where one small sea is cut off.
- On twelve worlds at 30% land, four with one continent and one each at 10 and 15% every sea is joined to the ocean. At 60% and more the seas are separate by design.
- A 30% land world takes 33 to 46 seconds to generate with four running at once, and an 85% one 64.
- The history simulation, climate and air are those of a mature world.

## Checks

`src/test/tectonics/ridge-only-world.smoke.test.ts`: land share at several coverages, the number of continents by concentration and their sizes by variety, two to five arms across seeds, the highest ground where the arms meet, a ridge at every land coverage, no trench, arc or arc crust, no volcano on a continent, no sea cut off from the ocean, closed plates, no subduction earthquakes, settlement, and the same world twice for one seed whatever the plate count.
