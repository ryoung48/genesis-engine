# Stagnant lid worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `stagnantLid` makes an old, cooling world whose crust is one unbroken lid. Its inside has nearly gone quiet, so little new ground is made: a few huge volcanic bulges stand over wide low plains, long rifts run past them, and old craters are worn but not erased. It is the type **Stagnant Lid** on the Seismology line of the planet card; see [tectonic types](../celestial/tectonic-types.md).

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. [Mature](tectonics.md), [young](young-worlds.md) and [drip-and-plume](drip-and-plume-worlds.md) worlds are not changed by any of this.

## Order of work

`STAGNANT_LID_WORLD.run` (`src/model/pipelines/stagnant-lid-world`) takes the place of all the plate stages. No plate is made or read.

1. **Shoreline** (`geography/stagnant-lid/ground`). Land, or the seas when more than half the globe is land, is drawn with the swells of `geography/lid/swells` from its own seed streams. There are 1 to 8 of them, 3 by default. Round bites of 120 to 520 km radius are then taken out along the shore, which gives it a scalloped edge.
2. **Bulges** (`bulges`). Two or three on a default world, each placed on the land point with the most room, up to 2,600 km in reach. Later ones are smaller than the first. A bulge is a flat-topped rise of 0.7 to 1.35 km that carries one to four broad shields. The two middle shields of a large bulge stand side by side; the others stand near its edge.
3. **Plains and uplands** (also `ground`). 42% of the land is upland, about 0.9 km above plains that lie near 0.5 km. Which land is upland depends on distance from the sea, noise and the bulges.
4. **Rifts and valleys** (`cracks`). One rift for each of the three largest bulges runs from the sea past the side of the bulge and beyond it, kept clear of the shields. It starts 700 km out from a shore with open sea behind it, heads away from the coast rather than along it, and narrows inland from a wide mouth. Its floor climbs from 0.5 km below the sea to 0.5 km above it, so its seaward part is flooded. Where no such shore is in reach the rift is a dry valley with its floor above the sea. On its way it swings gently from side to side and widens and narrows a little; four such paths are drawn and the one that stays furthest from the coast is cut. A few long cracks split off at low angles, closer together near the sea and near the inland end, and stop short of the shields. Smaller branching valleys climb from the plains into the uplands and from the shore into the land.
   Bulges, rifts and valleys are planned on the smooth shoreline. The shore, plains, uplands, bulges and sea floor are roughened after that with the [layered noise](world-texture.md) that mature worlds use, about half as strongly on land as on other kinds, so that old craters still show.
5. **Impacts** (`geography/young/impacts`). 420 tries at a crater of 240 to 1,500 km, all worn: a nearly level floor and a rim with gaps. Three quarters of those in the sea are left out, and none lands on a bulge.
6. **After erosion** (`scar` in the pipeline). The ground gets three quarters of its first shape back, because erosion had blurred the noise, and enclosed seas of fewer than 600 regions are raised to a dry floor. Craters are stamped, then rifts and valleys cut. The whole ground is then raised or lowered by one amount so that the land is the share asked for, river valleys one cell wide that this would drown are kept dry, any part of a rift or valley that lies below the sea without reaching it is raised to a dry floor, and hollows on land are filled to their lowest outlet. Without the filling, 2 to 4% of the land was small lakes; with it, 1% or less.
7. **Crust** (`crust`). Bulges are basalt. Uplands are old craton that reads as shield granite and greenstone. Plains are the same craton with scattered lava plains, under the thickest cover of any kind without plates, laid by the [shared sediment step](tectonics-record.md#sediment-on-the-other-world-kinds-lidsediment). It also fills the rifts and crater floors. Rifts are flagged as failed rifts for the mineral deposits.
8. **Volcanoes** (`vents`). One on each shield, sometimes two: 3 to 9 on the worlds checked. There are none elsewhere.

## What later stages read

`plates`, the plate motion, the plate fronts and the boundary record are empty, so the world has no earthquakes. The distance fields hold only the distance to the coast. The volcano hazard, eruptions, geysers and calderas come from the volcano sites.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of a cooling stagnant lid world supplied by the project's owner.

| Feature | In the model |
|---|---|
| Ancient volcanic bulges | Bulges and shields, with the feature `Volcanic Highland` |
| Expansion rifts | Rifts, with the feature `Rift Valley`; the smaller valleys are `Valley Network` |
| Cold, unstable climate | Not part of this setting. Temperature follows the orbit and pressure settings |
| Heavy cratering (marked possible) | Impacts, with the feature `Impact Crater` |
| Shrinking oceans (marked possible) | Left out on purpose. Land Coverage and Sea Level alone set the water |

## Constants

All are in `geography/stagnant-lid/stagnant-config`. They were tuned by eye against the drawing on seeds 14963991, 77031 and 20251107; none is a measured value.

## Limits

- Rifts bend and branch like the one in the source picture. Traced at 50 km a pixel and sampled every 200 km, its path is 1.034 times its straight length, its heading strays 14 degrees (root mean square), and it carries about 1.2 cracks per 1,000 km. Over 64 rifts the medians are 1.033 and 15 degrees, with 1.3 cracks per 1,000 km.
- On 32 worlds at 30% and 85% land no flooded rift is cut off from the sea. With Sea Level at its lowest none of the 9 flooded ones on 8 worlds is, though a dried shelf could still cut one off.
- The drawing is about 85% land. At the default 30% the same forms stand on two or three continents in a wide sea.
- The history simulation, climate and air are those of a mature world.

## Checks

`src/test/tectonics/stagnant-lid-world.smoke.test.ts`: land share at several coverages, the features present and absent, few volcanoes and all of them high, few lakes, flooded rifts that reach the sea, rocks, settlement, no plates or earthquakes, and the same world twice for one seed whatever the plate count.
