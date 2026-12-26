# Sluggish lid worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `sluggishLid` makes a world with full, closed plates that move slowly over a soft interior. The land is squeezed into very broad, streaked highland belts, the sea floor sinks on both sides of a trench at once, and the sea ridges stand so high that they break the surface as islands. It is the type **Sluggish Lid** on the Seismology line of the planet card; see [tectonic types](../celestial/tectonic-types.md).

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. [Mature](tectonics.md), [young](young-worlds.md), [drip-and-plume](drip-and-plume-worlds.md), [stagnant lid](stagnant-lid-worlds.md), [squishy lid](squishy-lid-worlds.md), [deformable lid](deformable-lid-worlds.md) and [episodic mobile lid](episodic-lid-worlds.md) worlds are not changed by any of this.

## Order of work

`SLUGGISH_LID_WORLD.run` (`src/model/pipelines/sluggish-lid-world`) takes the place of all the plate stages. The ground is built in `geography/sluggish-lid/ground`, in this order:

1. **Land outline** (`continents`). Land Concentration alone sets the number of continents: one at full, three by default, eight at none. Size Variety alone sets how unequal they are: all alike at none, and the largest five times the smallest at full. Each continent is one long winding body with a broad shoulder on one side. The next is placed at a wanted gap from the others, 2,000 km at full concentration and 8,000 km at none. Coasts are bent at 3,000 km and roughened at 900 km, more strongly on a large continent than on a small one. When more than half the globe is land, the bodies are the seas instead.
2. **Belts** (`highlands`). A highland belt runs nearly the whole length of every continent, 360 to 3,300 km wide by the size of the land. It carries high cores about 2,500 km apart that lie a little askew to it. The shoulder carries a second, lower and more broken upland. On worlds that are mostly land the belts are fitted to the land instead, one for every 90 million km².
3. **Lines** (`lines`). One or two trenches of 9,000 to 13,500 km and one or two ridges of 11,000 to 16,500 km, each the best of 520 tries at a gently winding line in open sea. They are shorter where there is no room.
4. **Arcs** (`arcs`). Shoals along both sides of every trench, 400 to 680 km from it and 1,300 to 3,000 km apart. The two sides are drawn apart from one another, so they do not mirror. Some shoals break the surface.
5. **Volcanic lands** (`isles`). Four to seven islands away from any plate edge that take at most 12% of the land, each with one to three volcanoes. A small one is a stretched lens and a larger one has two or three arms. Size Variety also sets how unequal these are.
6. **Grain** (`flow-guide`, with `deformable-lid/flow`). One direction for every place: along the belts and trenches, and across the ridges. All streaks follow it, on land and on the sea floor.
7. **Heights** (`rises`, `episodic-lid/trenches`, `ground`). A ridge is up to 4,100 km wide at one end and 1,500 km at the other, its flanks are notched across its length, and its high half stands above the sea in places. The rest of the sea floor lies at one depth, about 3.75 km, with a shelf of uneven width around the land.

An enclosed sea of less than 2.6 million km² is filled.

The coasts, plains, belts and sea floor are roughened with the [layered noise](world-texture.md) that mature worlds use. On land the noise is first averaged along the grain over 260 km, so it lengthens the streaks instead of breaking them into patches. Coasts of the volcanic lands move by 45% of what a continent's do.

After erosion (`scar` in the pipeline) the ground gets three quarters of its first shape back, because erosion had blurred the streaks. The whole ground is then raised or lowered by one amount so that the land is the share asked for, seas too small to count as sea are raised to a dry floor, and hollows on land are filled to their lowest outlet (`WATERLINE.level`, shared with the deformable and episodic mobile lid worlds).

**Plates** (`plates`). Six to nine closed plates are drawn after the ground is finished, so they do not shape the land. Their edges are the trenches, the ridges and the main belts, joined by quiet edges that slide past each other. They fill the world's plate map and the boundary record. The **Plates** setting of the Generate panel has no effect here, and none of the plate stages of a mature world is run.

**Crust** (`crust`). The continents are old craton with lava plains, and the belts are young collision belts. Arc islands are arc crust. Ridge islands and volcanic lands are fresh basalt. The [shared sediment step](tectonics-record.md#sediment-on-the-other-world-kinds-lidsediment) covers the shelves and fills basins beside the belts.

**Volcanoes** come from the arcs, the crest of the ridges every 900 to 2,100 km, and the volcanic lands. None stands on a continent.

## What later stages read

The plates have no motion and the plate fronts are empty. The boundary record is filled from the drawn edges: trenches are converging, ridges spreading, belts converging on land, and quiet edges sliding. Its strength fades over 800 km, so earthquakes gather on all of them, at 0.6 of the rate of a plate world. The distance fields hold only the distance to the coast. The volcano hazard, eruptions, geysers and calderas come from the volcano sites.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of a sluggish lid world supplied by the project's owner.

| Feature | In the model |
|---|---|
| Double-sided subduction | Trenches with an island arc on each side, features `Trench` and `Oceanic Island Arc` |
| Full, bounded tectonic plates | Six to nine closed plates |
| Broader convergent zones (possible) | The highland belts, with the feature `Fold Ridges` |
| Higher divergent zones (possible) | The ridges and their islands, with the feature `Mid-Ocean Ridge` |
| Remaining stagnant or squishy regions (possible) | The volcanic lands away from any edge, with the feature `Volcanic Highland` |

## Constants

All are in `geography/sluggish-lid/sluggish-config`. They were tuned by eye and by the measurements below; none is a measured value for a real planet.

## Limits

- The picture has one continent, which the default Land Concentration of 0.75 does not give: it gives three. Full concentration gives one.
- Ground above 1 km covers 38% of the picture's land and 36 to 42% here, above 2 km 9% and 9 to 12%, and above 3 km 0.6% and 0.2 to 1.4%. Its belt is 14,500 km long and 2,900 km wide; with one continent ours are 15,000 to 15,700 km by 3,300 km.
- Its continent is 1.67 times as long as wide, fills 0.86 of its hull and has a roundness of 0.38, where a circle is 1. Ours are 1.4 to 2.1, 0.80 to 0.91 and 0.32 to 0.50.
- Its trench runs 1.028 times its straight length and strays 13 degrees from a straight course; ours 1.022 to 1.033 and 7 to 13 degrees. Its ridge runs 1.016 times and strays 8 degrees; ours 1.013 to 1.020 and 7 to 11 degrees.
- Its small islands are 2.6 times as long as wide, and ours 1.4 to 2.1. Its trench forks at one end, its shelf is drawn out further at the ends of the continent, and its high cores stay apart where some of ours run together.
- It has 21 volcanoes, and ours 24 to 35.
- Land comes out as asked from 10% to 85%. At default concentration the largest continent holds 32% of the land with no Size Variety and 51% at full. At full concentration Size Variety changes only the volcanic lands, because there is one continent. At low concentration two continents now and then touch, so the count can be one short.
- Sea Level moves the coast a long way on a kind of world with this much low ground: on seed 2, 30% of land becomes about 13% at 1.1 and 44% at 0.9.
- On nine worlds at 30% land every sea is joined to the ocean. At 60% and more the seas are separate by design, as on other kinds.
- A 30% land world takes 51 to 63 seconds to generate with four running at once, a 60% one 67 and an 85% one 82.
- The history simulation, climate and air are those of a mature world.

## Checks

`src/test/tectonics/sluggish-lid-world.smoke.test.ts`: land share at several coverages, the number of continents by concentration and their sizes by variety, islands on both sides of a trench, broad belts and ridge islands, closed plates, no sea cut off from the ocean, few volcanoes and none on a continent, old cores with young folds, settlement, earthquakes, and the same world twice for one seed whatever the plate count.
