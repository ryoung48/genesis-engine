# Young worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` picks how the ground is made. `mature`, the default, is the plate world described in [tectonics.md](tectonics.md). `young` is a world whose crust has not broken into moving plates: old cratered highlands, basalt lowlands under shallow seas, and heat that leaves through plumes and one long belt of rifts. It is the type **Young World** on the Seismology line of the planet card (see [tectonic types](../celestial/tectonic-types.md)), beside [Drip and Plume](drip-and-plume-worlds.md), [Stagnant Lid](stagnant-lid-worlds.md), [Squishy Lid](squishy-lid-worlds.md), [Deformable Lid](deformable-lid-worlds.md), [Episodic Mobile Lid](episodic-lid-worlds.md), [Sluggish Lid](sluggish-lid-worlds.md), [Distributed Deformation](distributed-deformation-worlds.md), [Early Plate Tectonics](early-plates-worlds.md) and [Heat Pipes](heat-pipe-worlds.md). An imported heightmap is always `mature`.

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every age. A mature world is not changed by any of this: the same seed and parameters give the same world as before.

## Order of work

`YOUNG_WORLD.run` (`src/model/pipelines/young-world`) takes the place of all the plate stages, from the first plate step on.

1. **Highlands** (`geography/young/highlands`). Land starts as separate swells, each a broad core with three to five smaller lobes, spread over the globe away from each other. No plate is made or read, so a young world shares no coastline with the mature world of the same seed. Concentration sets how many swells there are (1 to 12, 4 by default), Size Variety how unequal they are, and Land Coverage how much of the globe stands above the sea. Over half land, the swells are the seas instead, as with plates. The outline is bent with noise and cut where the wanted share is land. Highlands rise from the coast to about 2 km; the sea is a shelf of 550 km, a floor near 1.75 km deep and a few deeper patches. The coast, the highlands and the sea floor are roughened with the [layered noise](world-texture.md) that mature worlds use, lightly on land so that craters still show.
2. **Rift belt** (`rift-belt`, `rift-mouths`). One winding line of 15,000 to 20,000 km with one or two branches. Broken ridges run along it with a valley down the middle. They are raised after erosion, so they keep their edges. On land the valley floor stays dry, 0.12 km above the sea at the lowest. Where the belt meets the sea, after the impacts, its valley is cut below sea level as an inlet: wide at the mouth, narrowing and shallowing inland for up to 900 km, and stopping at ground over 0.7 km or at a crater. Any flooded valley still cut off from the sea is raised to the dry floor.
3. **Impacts** (`impacts`). One great basin of 4,200 to 5,400 km out at sea and one or two smaller ones, each with three broken rings, then 800 tries at a crater of 190 to 1,500 km, small ones far more common. Lowlands and basins keep a quarter of theirs, because younger lava buried the rest. Craters are cut after erosion; wear is part of each crater's own shape. Just before them the ground gets 35% of its first shape back, because erosion had blurred the noise. Hollows outside craters, ridges and rift valleys are filled to their lowest outlet, so the noise adds no pools.
4. **Crust** (`crust`). The same crust record that a plate world has: highlands are craton flagged as anorthosite, the rift belt is a 20 Myr old rift, basin and large crater floors hold flood basalt (`LIP`), and all other low land is basalt. The [shared sediment step](tectonics-record.md#sediment-on-the-other-world-kinds-lidsediment) then fills the rift belt and crater floors and lays thin shelves.
5. **Volcanoes** (`vents`). Rift volcanoes along the belt, vents on the basin rings, and the ordinary plumes of [volcanism.md](volcanism.md). The whole crust creeps over the plumes at 0.3 cm a year, so a plume builds one large volcano and no long island chain. There are no arcs and no Andean ranges.

Later stages (hazards, earthquakes, rocks) read records that were first made for plates. A young world fills them in from its own ground: `plates` is empty, the boundary record holds only the rift belt, the distance fields hold only the distance to the coast, and the motion record holds one creep for the whole crust, which only the plumes read.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of a young world supplied by the project's owner. Its features, and where they are made:

| Feature | In the model |
|---|---|
| Heavy cratering | Impacts, with the feature `Impact Crater` |
| Early hotspots | Plumes under a nearly still crust |
| Basalt lowlands | Low land is basalt rock |
| Impact-induced flood volcanism | Lava floors in basins and in craters over 620 km |
| Expansion rifts (marked possible) | The rift belt, with the feature `Expansion Ridge` |
| Anorthosite highlands (marked possible) | Rock kind `anorthosite` and the feature `Anorthosite Highland` |
| Shallow oceans (marked possible) | 37 to 42% of the sea is under 1 km deep, about 3% or less is over 3 km |

## Constants

All are in `geography/young/young-config`. They were tuned by eye against the drawing on seeds 14963991, 77031 and 20251107; none is a measured value. Rock and soil values for anorthosite (fertility 0.35, 10% of it shown as greenstone) are also choices, not measurements.

## Limits

- A volcano, or a Sea Level setting above the default, can still leave a small pool of sea in a rift.
- Very coarse meshes (5,000 points) draw more land than asked, because crater rims stand on few cells.
- The history simulation, climate and air are those of a mature world. A young world is not given a thinner or different atmosphere.

## Checks

`src/test/tectonics/young-world.smoke.test.ts`: land share, shallow sea, craters and rifts without arcs, the two rocks, settlement, no flooded rift cut off from the sea, no plates, and the same world twice for one seed whatever the plate count.
