# Deformable lid worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `deformableLid` makes a world whose crust is too weak to break into plates or to hold anything high. It is dragged along by the slow flow under it, so everything on the map is drawn out into streaks: low land in broad fold belts, thin curved island arcs, and coronae that the streaks curl around. It is the type **Deformable Lid** on the Seismology line of the planet card; see [tectonic types](../celestial/tectonic-types.md).

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. [Mature](tectonics.md), [young](young-worlds.md), [drip-and-plume](drip-and-plume-worlds.md), [stagnant lid](stagnant-lid-worlds.md) and [squishy lid](squishy-lid-worlds.md) worlds are not changed by any of this.

## Order of work

`DEFORMABLE_LID_WORLD.run` (`src/model/pipelines/deformable-lid-world`) takes the place of all the plate stages. No plate is made or read. The ground is built in `geography/deformable-lid/ground`, in this order:

1. **Fold belts** (`belts`). The land, or the seas when more than half the globe is land, is shared out by the swells of `geography/lid/swells`, so Land Concentration and Size Variety set how many belts there are and how unequal they are. Each share becomes one to six strands, 3 to 6 times as long as they are wide, that bend gently and leave each other at 15 to 45 degrees. About a fifth goes to four to seven smaller belts of their own, or as little as 3% when Land Concentration is full.
2. **Coronae** (`coronae`). Nine to thirteen, 700 to 1,800 km in radius, in the sea where there is room and on land otherwise. Land is kept out of the ones at sea.
3. **Flow** (`flow`). Every region gets one direction: along the nearest belt, around the nearest corona at a slant of up to 26 degrees, and along the level lines of a smooth noise field elsewhere. A path is then followed both ways from every region.
4. **Streaks**. Noise is averaged along those paths, which draws it out along the flow and leaves it uneven across it (line integral convolution). Thin streaks, wide streaks, tongues of land, ridge crests and deeper patches of sea all come from this, at different widths. The land outline is drawn out the same way, so belts end in fingers rather than in round ends.
5. **Height**. Land stands about 0.4 km high with streaks of about 0.24 km, and the crests add up to 1.3 km. Shallow sea lies about 0.5 km down with streaks that break the surface as thin islands. Patches that cover about a third of the sea are 1.2 km deeper, and their edges are drawn out along the flow too.
6. **Rings**. A corona has two broken rims, at its radius and at 0.58 of it, on a shoal, with a trough outside them.
7. **Volcanoes** (`vents`). One near the middle of every corona and one to three on its rims, one for every 7 million km² of land, on crests where it can, and one for every 11 million km² of sea. Those at sea stand on a shoal drawn out along the flow, and most of the shoals are islands.

With more than half the globe as land, `BELTS.inlandFolds` adds one more strand for every 20 million km² of land. These raise no new land. They only turn the flow and raise crests, so wide land has long fold belts too.

After erosion (`scar` in the pipeline) the ground gets three quarters of its first shape back, because erosion had blurred the streaks. Seas too small to count as sea are raised to a dry floor, the whole ground is raised or lowered by one amount so that the land is the share asked for, and hollows on land are filled to their lowest outlet (`WATERLINE.level` in `geography/lid/waterline`).

**Crust** (`crust`). All of it formed 350 million years ago, land and sea floor alike, and there is no old shield. This is how the model shows a crust that is replaced from time to time. Crests and about half of the lower land are squeezed belts (`INTRAPLATE`, 60 million years) that read as slate and granite. The rest is basalt. The [shared sediment step](tectonics-record.md#sediment-on-the-other-world-kinds-lidsediment) then lays thin cover in the dips.

## What later stages read

`plates`, the plate motion and the plate fronts are empty. The boundary record marks only the higher crests on land, as squeezed ground, so fold belts have a few earthquakes and the sea has none. The distance fields hold only the distance to the coast. The volcano hazard, eruptions, geysers and calderas come from the volcano sites.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern. `belts` uses the tracks of `geography/squishy-lid/tracks`.

## What the picture asks for

The model follows a reference drawing of a deformable lid world supplied by the project's owner.

| Feature | In the model |
|---|---|
| Low but rugged topography | Low streaked land, with the feature `Fold Ridges` |
| Broad fold belts | The belts, and the inland folds on worlds that are mostly land |
| Coronae | Coronae, with the feature `Corona` |
| Periodic crust replacement | Crust of one age everywhere |

## Constants

All are in `geography/deformable-lid/deformable-config`. They were tuned by eye and by the measurements below; none is a measured value for a real planet.

## Limits

- Measured on the source picture at 50 km a pixel, against six worlds with the same 20% of land or the default 30% (seeds 77031, 20251107, 2 and 5): folds run 1.036 times their straight length over 2,400 km (1.02 to 1.08 here), and their heading strays 15 degrees (12 to 22). Ground between 1 and 2 km covers 13% of the picture's land (8 to 13% here), and sea deeper than 1 km covers 32% of its sea (28 to 37%). The six largest lands hold 67% of its land (71 to 83%). It has 80 volcanoes (75 to 91).
- Streaks at sea are less regular than in the picture: neighboring streaks point the same way with a score of 0.35 to 0.38, against 0.51 there. On land it is 0.41 to 0.46 against 0.50.
- Coronae are rounder than in the picture, and there are nine to thirteen where it shows about eight.
- Land comes out within one point of Land Coverage from 20% to 85%. The seas are so shallow that Sea Level acts strongly: on seed 2, 30% of land becomes about 4% at 1.1 and about 81% at 0.9.
- With Land Concentration full, one mass holds 64 to 78% of the land on four seeds, against 25 to 28% at the default. Size Variety moves the largest from 33% to 43% on average, less than on other kinds, because belts often touch.
- An 85% land world takes about 72 seconds to generate and a 30% one about 45, without the slow migration step of stagnant and squishy lid worlds.
- The history simulation, climate and air are those of a mature world.

## Checks

`src/test/tectonics/deformable-lid-world.smoke.test.ts`: land share at several coverages, the features present and absent, low land and a shallow sea, height that changes more across the folds than along them, volcanoes on land and at sea, crust of one age, settlement, earthquakes without plates, and the same world twice for one seed whatever the plate count.
