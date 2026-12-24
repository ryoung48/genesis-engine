# Squishy lid worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `squishyLid` makes a world whose crust is one warm, soft lid. It stretches and folds instead of breaking into plates: wide rifts cross each other on the sea floor, squeezed ground piles up into long plateaus, and hot blobs under the lid leave huge rings. The setting is the fifth choice of the switch in the Generate panel, **Squishy Lid**.

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. [Mature](tectonics.md), [young](young-worlds.md), [drip-and-plume](drip-and-plume-worlds.md) and [stagnant lid](stagnant-lid-worlds.md) worlds are not changed by any of this.

## Order of work

`SQUISHY_LID_WORLD.run` (`src/model/pipelines/squishy-lid-world`) takes the place of all the plate stages. No plate is made or read. The ground is built in `geography/squishy-lid/ground`, in this order:

1. **Land outline**. Land, or the seas when more than half the globe is land, is drawn with the swells of `geography/lid/swells` from its own seed streams. There are 1 to 9 of them, 3 by default.
2. **Rifts** (`rifts`). Three or four bands of 9,500 to 17,000 km, about 2,000 to 2,900 km wide. The first is the best of 70 tries at a line that stays off the high land. Each later one crosses an earlier band at 40 to 80 degrees and runs on beyond it, so all of them join. They bend gently, their edges fray along their own direction, and both ends taper. The land outline is pushed down along them, so continents tend to stand beside rifts.
3. **Large coronae** (`coronae`). One or two rings of 1,700 to 2,850 km radius and one or two of 850 to 1,350 km, each where the sea has the most room. Land is kept out of them.
4. **Islands** (`geography/lid/islands`, shared with drip-and-plume worlds). Six to nine of 380 to 1,150 km radius that take at most 20% of the land.
5. **New rifts** (also `rifts`). Two to four narrower bands run from a main rift to a coast and 1,500 to 3,600 km on into the land. They come ashore at least 2,400 km apart, so each has its own gulf. Wherever any rift meets a coast, a gulf is cut along it, 450 to 1,150 km long and narrowing inland. A neck of land under 700 km is cut through.
6. **Plateaus and highlands** (`folds`). Each of the three largest lands over 7 million km² gets one plateau: a line that follows the coast some 500 to 1,250 km inland, away from the new rifts, with a flat top of 2.9 to 3.5 km above the plain, a steeper side toward the sea, and folds that run along its length. Shorter ridges of 0.6 to 3 km stand on the free land and on the islands, about one for every 5 million km².
7. **Sea floor**. A shelf of 350 km, a floor near 2.1 km deep, and the rift bands 1.6 km deeper. Most rift volcanoes at sea stand on a shoal drawn out along the rift.

After erosion (`scar` in the pipeline) the folds and the sea floor get three quarters of their first shape back, because erosion had blurred them. The rings are raised: a broken rim that is open on one side, a trough outside it and a faint outer swell. The rifts get a narrow dry valley on land. The whole ground is then raised or lowered by one amount so that the land is the share asked for, any part of a rift that lies below the sea without reaching it is raised to a dry floor, and hollows on land are filled to their lowest outlet (`geography/lid/waterline`, shared with stagnant lid worlds).

**Crust** (`crust`). Plateaus are squeezed belts (`INTRAPLATE`) that read as gneiss, slate and granite. Highlands, islands' ridges and scattered lava plains are basalt. Ground within 170 km of a rift is a young rift. The rest is old craton that reads as shield granite and greenstone, with a thin apron of sediment by the coast.

**Volcanoes** (`vents`). Along the rifts at sea every 2,100 to 4,000 km, along the rifts on land every 1,000 to 1,900 km and beside the valley, on about half of the highlands, on the rims of the coronae and on the island inside the larger ones.

## What later stages read

`plates`, the plate motion and the plate fronts are empty. The boundary record holds only the rift lines, as on a young world (`LID_WORLD.riftBoundary`), so rifts have a few earthquakes. The distance fields hold only the distance to the coast. The volcano hazard, eruptions, geysers and calderas come from the volcano sites.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of a squishy lid world supplied by the project's owner.

| Feature | In the model |
|---|---|
| Large coronae | Coronae, with the feature `Corona` |
| Compressed plateaus | Plateaus, with the feature `Plateau Uplift`; the shorter ridges are `Volcanic Highland` |
| Overlapping rifts | The main rifts |
| Frequent new rifting | The new rifts, with the feature `Rift Valley` where they cut land |

## Constants

All are in `geography/squishy-lid/squishy-config`. They were tuned by eye and by the measurements below; none is a measured value for a real planet.

## Limits

- Measured on the source picture at 50 km a pixel and sampled every 400 km, its two long rifts run 1.016 and 1.022 times their straight length, their heading strays 10 and 12 degrees (root mean square), and they are 2,100 and 2,700 km wide. Over 107 rifts on 29 worlds the medians are 1.017, 11.2 degrees and 2,200 km.
- On 16 worlds at 30% and 85% land no flooded rift is cut off from the sea, and none is with Sea Level at 0.9, 1.03 or 1.1 on seed 2. Land comes out within half a point of Land Coverage.
- The picture has 44 volcanoes and 18% of its sea in the deep bands. Four default worlds have 46 to 52 and 18 to 21%. Ground between 1 and 2 km covers 19% of the picture's land and 10 to 12% here.
- Above about 80% land there is no room for a large corona, so only small ones appear. At 85% land the migration stage takes about two minutes on one thread, because people must be routed around one great desolate region. Stagnant lid worlds have the same cost.
- Each large land gets its own plateau, so a world with several continents has two or three where the picture has one.
- The history simulation, climate and air are those of a mature world.

## Checks

`src/test/tectonics/squishy-lid-world.smoke.test.ts`: land share at several coverages, the features present and absent, deep rifts in a shallower sea, flooded rifts that reach the sea, new rifts that land apart, volcanoes of three settings, rocks, settlement, earthquakes without plates, and the same world twice for one seed whatever the plate count.
