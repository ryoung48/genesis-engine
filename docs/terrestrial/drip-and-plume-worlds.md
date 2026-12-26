# Drip-and-plume worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `dripPlume` makes a world whose crust is one unbroken lid. Hot plumes raise volcanic highlands from below, and cold drips pull patches of the sea floor down. The setting is the third choice of the **Mature Plates / Young World / Drip and Plume / [Stagnant Lid](stagnant-lid-worlds.md) / [Squishy Lid](squishy-lid-worlds.md) / [Deformable Lid](deformable-lid-worlds.md) / [Episodic Mobile Lid](episodic-lid-worlds.md) / [Sluggish Lid](sluggish-lid-worlds.md) / [Distributed Deformation](distributed-deformation-worlds.md) / [Early Plate Tectonics](early-plates-worlds.md) / [Heat Pipes](heat-pipe-worlds.md)** switch in the Generate panel.

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. [Mature](tectonics.md) and [young](young-worlds.md) worlds are not changed by any of this.

## Order of work

`DRIP_PLUME_WORLD.run` (`src/model/pipelines/drip-plume-world`) takes the place of all the plate stages. No plate is made or read.

1. **Uplands** (`geography/drip-plume/uplands`). Land is drawn with the same swells as a young world (`geography/lid/swells`) from its own seed streams, so the three kinds of world share no coastline on one seed. The outline has more fine noise, which makes ragged coasts and small offshore islands. Nine to fifteen volcanic islands (fewer with little land) of 130 to 460 km radius stand apart in the sea and take at most 12% of the land. Land Coverage, Land Concentration and Size Variety act as on a young world.
2. **Domes** (also `uplands`). Each plume raises one stretched dome: a peak of 1.1 to 3.3 km that falls away over 200 to 1,300 km and reaches nothing at the coast. Domes are placed one at a time on the land point with the most room, so each large landmass gets one or a few and they do not line up in chains. There are more of them with more land and with more landmasses. Around them lies a plain that rises to about 0.5 km.
3. **Sea floor**. A shelf of 380 km, a floor near 2.5 km deep and large patches up to 1.6 km deeper.
   The coast, plains, domes and sea floor are roughened with the [layered noise](world-texture.md) that mature worlds use. Islands and domes are placed before it, so it does not move them. After erosion the ground gets half of its first shape back, enclosed seas of fewer than 600 regions are raised to a dry floor, and hollows on land are filled to their lowest outlet. They are filled once more after coronae and craters are cut, except inside those, so a ring does not dam a valley.
4. **Coronae** (`coronae`). Five to nine rings of 480 to 900 km on low land and shallow sea: a broken outer rim, a weaker inner one, a slight rise inside and a moat outside. They are raised after erosion.
5. **Impacts** (`geography/young/impacts`). 70 tries at a crater of 190 to 620 km, against 800 on a young world, all partly worn. There are no great basins. Three quarters of those in the sea are left out.
6. **Crust** (`crust`). Highlands, islands and scattered lava plains are basalt. The rest is old craton that reads as shield granite and greenstone. The [shared sediment step](tectonics-record.md#sediment-on-the-other-world-kinds-lidsediment) then covers the sags between domes, the shelves and the crater floors.
7. **Volcanoes** (`vents`). One at the top of every dome and island, up to two more on the flanks of a large dome, and one on the rim of about a third of the coronae. The lid does not move, so there are no island chains.

`geography/lid` and `pipelines/lid-world` hold what the kinds without plates share: swells, islands, sea floor, discs, walks, the waterline, the crust record, and the empty plate records that later stages expect.

## What later stages read

`plates`, the plate fronts and the boundary record are empty, so the world has no earthquakes. The volcano hazard, eruptions, geysers and calderas come from the volcano sites. The distance fields hold only the distance to the coast.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of a drip-and-plume world supplied by the project's owner.

| Feature | In the model |
|---|---|
| Concentrated volcanic highlands | Domes, with the feature `Volcanic Highland` |
| Gradual, eroded slopes | Dome shape and the plain around it, then the ordinary erosion |
| Some impact craters | Impacts, with the feature `Impact Crater` |
| Small coronae (marked possible) | Coronae, with the feature `Corona` |

## Constants

All are in `geography/drip-plume/drip-plume-config`. They were tuned by eye against the drawing on seeds 14963991, 77031 and 20251107; none is a measured value.

## Limits

- Land comes out 1 to 4 points above the coverage asked for, because volcanoes and rims add ground in shallow water.
- There are more volcanoes than in the drawing: 40 to 45, against about two dozen.
- The history simulation, climate and air are those of a mature world.

## Checks

`src/test/tectonics/drip-plume-world.smoke.test.ts`: land share at several coverages, the features present and absent, volcanoes on high ground, rocks, settlement, no plates or earthquakes, and the same world twice for one seed whatever the plate count.
