# Young worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` picks how the ground is made. `mature`, the default, is the plate world described in [tectonics.md](tectonics.md). `young` is a world whose crust has not broken into moving plates: old cratered highlands, basalt lowlands under shallow seas, and heat that leaves through plumes and one long belt of rifts. The setting is the **Mature Plates / Young World** switch of the Generate panel. An imported heightmap is always `mature`.

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for both ages. A mature world is not changed by any of this: the same seed and parameters give the same world as before.

## Order of work

`YOUNG_WORLD.run` (`src/model/pipelines/young-world`) takes the place of the plate stages and returns the same record.

1. **Highlands** (`geography/young/highlands`). The land and ocean pieces of the coarse plate step give the outline, so Land Coverage, Concentration and Size Variety still act. The distance to the coast is smoothed until the outline is round, bent with noise, and cut where the wanted share of the globe is land. Highlands rise from the coast to about 2 km; the sea is a shelf of 550 km, a floor near 1.75 km deep and a few deeper patches.
2. **Rift belt** (`rift-belt`). One winding line of 15,000 to 20,000 km with one or two branches. Broken ridges run along it with a valley down the middle. They are raised after erosion, so they keep their edges.
3. **Impacts** (`impacts`). One great basin of 4,200 to 5,400 km out at sea and one or two smaller ones, each with three broken rings, then 800 tries at a crater of 190 to 1,500 km, small ones far more common. Lowlands and basins keep a quarter of theirs, because younger lava buried the rest. Craters are cut after erosion; wear is part of each crater's own shape.
4. **Crust** (`crust`). The same crust record that a plate world has, with one still plate: highlands are craton flagged as anorthosite, the rift belt is a 20 Myr old rift, basin and large crater floors hold flood basalt (`LIP`), and all other low land is basalt.
5. **Volcanoes** (`vents`). Rift volcanoes along the belt, vents on the basin rings, and the ordinary plumes of [volcanism.md](volcanism.md). The plate creeps at 0.3 cm a year, so a plume builds one large volcano and no long island chain. There are no arcs and no Andean ranges.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of a young world supplied by the project's owner. Its features, and where they are made:

| Feature | In the model |
|---|---|
| Heavy cratering | Impacts, with the feature `Impact Crater` |
| Early hotspots | Plumes over a nearly still plate |
| Basalt lowlands | Low land is basalt rock |
| Impact-induced flood volcanism | Lava floors in basins and in craters over 620 km |
| Expansion rifts (marked possible) | The rift belt, with the feature `Expansion Ridge` |
| Anorthosite highlands (marked possible) | Rock kind `anorthosite` and the feature `Anorthosite Highland` |
| Shallow oceans (marked possible) | 39 to 43% of the sea is under 1 km deep, under 3% is over 3 km |

## Constants

All are in `geography/young/young-config`. They were tuned by eye against the drawing on seeds 14963991, 77031 and 20251107; none is a measured value. Rock and soil values for anorthosite (fertility 0.35, 10% of it shown as greenstone) are also choices, not measurements.

## Limits

- Very coarse meshes (5,000 points) draw more land than asked, because crater rims stand on few cells.
- The history simulation, climate and air are those of a mature world. A young world is not given a thinner or different atmosphere.

## Checks

`src/test/tectonics/young-world.smoke.test.ts`: land share, shallow sea, craters and rifts without arcs, the two rocks, settlement, and the same world twice for one seed.
