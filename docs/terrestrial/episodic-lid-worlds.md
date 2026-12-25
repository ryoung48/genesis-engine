# Episodic mobile lid worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `episodicLid` makes a world whose plates start and stop. Some edges look like those of a plate world: a trench, a mountain front, an arc of islands. They come and go along their length and end in open sea, and the rest of the crust is one still lid with a few early continents. The setting is the seventh choice of the switch in the Generate panel, **Episodic Mobile Lid**.

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. [Mature](tectonics.md), [young](young-worlds.md), [drip-and-plume](drip-and-plume-worlds.md), [stagnant lid](stagnant-lid-worlds.md), [squishy lid](squishy-lid-worlds.md) and [deformable lid](deformable-lid-worlds.md) worlds are not changed by any of this.

## Order of work

`EPISODIC_LID_WORLD.run` (`src/model/pipelines/episodic-lid-world`) takes the place of all the plate stages. No plate is made or read: the plate-like edges are lines drawn for this kind of world alone. The ground is built in `geography/episodic-lid/ground`, in this order:

1. **Land outline** (`continents`). Land, or the seas when more than half the globe is land. `SWELLS.place` gives the number and the sizes: 1 to 9 bodies, 3 by default. Each body is a polygon of five to eight uneven corners scaled to its size. One or two bent bays are cut into its sides, up to three tapering points are drawn out from its corners, and one to four long slivers of land stand off its coast or beyond a point. The shape is then bent at 4,600 and 1,700 km, and the coast is roughened at 620 and 240 km by an amount that changes along the shore, so smooth stretches lie beside ragged ones.
2. **Fronts** (`margins`). One or two long lines, each the best of 420 tries at a nearly straight line with land along one side and open sea on the other. The part beside land is up to about 9,000 km long. Beyond it the line runs on into open sea, 2,800 to 5,200 km at one end and less at the other, and stops there. A line keeps 2,600 km from another.
3. **Coasts of the fronts** (`shores`). The coast is moved to about 520 km behind the line, so trench, coast and mountains always run side by side. At one end the land becomes a narrow strip, 330 km wide and broken in places, with a channel of sea behind it that opens to the ocean.
4. **Curled arcs** (also `margins`). One or two lines that turn through 225 to 305 degrees around a point in the emptiest sea, tighter at one end than at the other. Their radius starts at 2,700 km and shrinks where there is no room.
5. **Arc islands**. Wherever a line runs through open sea, separate islands stand behind it, 430 to 1,900 km apart and more often close together than far. They are 160 to 1,100 km long, most of them short. One more stands inside each curled arc.
6. **Islands** (`isles`, placed by `geography/lid/islands`). Five to eight that take at most 17% of the land. Each is a bent stroke of uneven width, two to three times as long as wide, with up to two arms and often a smaller island beside it. The shelf around them, like that of the continents, is wide in some places and narrow in others.
7. **Spreading swell** (`spreading`). One broad rise of the sea floor, 12,500 to 18,500 km long where there is room, that winds through the open sea away from the trenches. It is about 2,500 km wide at one end and 900 km at the other, its edges are notched across its length, and its narrow end breaks up into nine to fourteen scattered patches.
8. **Basins**. Sea floor 1.75 km deeper over 44% of the sea outside the swell, with ragged edges. They gather on both sides of the swell and on the ocean side of the trenches, and stay away from the sea behind an arc.
9. **Trenches** (`trenches`). A groove along every line, up to 4.4 km deeper than the floor beside it. Stretches of it are active and deep, and others are quiet.
10. **Sutures** (`sutures`). One long range for every 220 million km² of land, and at least one, with one or two branches at 50 to 78 degrees and streaked foothills on both sides. They keep 1,500 km from the fronts.
11. **Mountains of the fronts** (`ranges`). A narrow coastal plain, then a crest of 1.5 to 2.9 km, then a plateau that is 300 km wide at the ends and up to 2,000 km wide in the middle, with a lower inner ridge. The narrow strips carry a crest of their own.
12. **Uplands** (`offshoots`). One for every 13 million km² of free land, and one on every island with room. They are the ridges of `geography/squishy-lid/folds`, drawn longer, wider at one end, and with one or two arms that leave them at 20 to 60 degrees.

An enclosed sea of fewer than 600 regions is filled before the mountains are placed.

After erosion (`scar` in the pipeline) the raised ground and the sea floor get three quarters of their first shape back, because erosion had blurred them. The whole ground is then raised or lowered by one amount so that the land is the share asked for, seas too small to count as sea are raised to a dry floor, and hollows on land are filled to their lowest outlet (`WATERLINE.level`, shared with deformable lid worlds).

**Crust** (`crust`). The continents are old craton with lava plains. The fronts are an active Andean belt and the arc islands are arc crust, so they read as andesite, granite and slate. Sutures are old collision belts, and uplands are fresh basalt.

**Volcanoes** (`ranges`, `spreading`, `vents`). Along the crest of a front every 950 to 1,700 km, with a few on the inner ridge; on about two fifths of the arc islands; along the swell every 950 to 1,750 km and on most of its patches; and on most uplands.

## What later stages read

`plates`, the plate motion and the plate fronts are empty. The boundary record is filled from the lines: the strip between a trench and its coast is a converging edge with sea on one side, the crest of the swell is a spreading edge, and the high parts of the sutures are converging edges on land. So the trenches have great earthquakes, at half the rate of a plate world. The distance fields hold only the distance to the coast. The volcano hazard, eruptions, geysers and calderas come from the volcano sites.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of an episodic mobile lid world supplied by the project's owner.

| Feature | In the model |
|---|---|
| Intermittent subduction | Trenches that are deep in stretches, with the feature `Trench` |
| Failed or rapid subduction | The curled arcs, with the feature `Oceanic Island Arc` |
| Early continents | Compact continents on old craton |
| Partially bounded plates | Fronts and trenches that end in open sea |
| Mix of mobile and stagnant or squishy features | Uplands away from any edge, with the feature `Volcanic Highland` |
| Rapid supercontinent assembly (possible) | Sutures, with the feature `Fold Ridges` |
| Distributed divergence (possible) | The spreading swell and its patches, with the feature `Mid-Ocean Ridge` |

## Constants

All are in `geography/episodic-lid/episodic-config`. They were tuned by eye and by the measurements below; none is a measured value for a real planet.

## Limits

- Shapes, measured on equal-area cut-outs of the source picture and of 8 worlds with the default 30% of land (medians of the worlds, and of the first version of this kind in brackets). Roundness of a continent, where a circle is 1: 0.55 in the picture, 0.57 here (0.70). Coast length at 25 km over 200 km: 1.41, 1.36 (1.21). Length over width of the islands: 2.2, 2.9 (1.3), and of ground above 1 km: 1.9, 1.9 (1.8). Size of a piece of ground above 1 km: 3.2 million km², 1.6 million (0.7). The widest tenth of the shelves reaches 680 km out in the picture and 480 here (400).
- The picture's trench line is 15,600 km long, runs 1.036 times its straight length and strays 14 degrees from a steady curve; the 13 fronts here have medians of 11,400 km, 1.027 and 12 degrees. The part beside land is about 8,000 km in the picture and 7,900 km here.
- Its curled trench is 10,800 km long and turns through 228 degrees. The 11 here have medians of 11,500 km and 215 degrees.
- Its ridge runs 1.155 times its straight length and is 19,700 km long; the 8 here have medians of 1.140 and 13,000 km, because the open sea ends sooner.
- Ground above 1 km covers 25% of the picture's land and 20 to 28% here, and ground above 2 km 5.7% and 4 to 7%. Basins and trenches cover 38% of its sea and 37 to 41% here. It has 53 volcanoes, and the default worlds have 39 to 64.
- Land comes out as asked from 10% to 85%. Land Concentration alone sets the number of continents: with Size Variety left at its default, seeds 2 and 5 have one mass with 98% of the land at full, three by default and eight at none. Size Variety alone sets how unequal they are: at half concentration the largest goes from 20% to 67% of the land. At full concentration Size Variety changes nothing, because there is one mass. On seed 2, 30% of land becomes 8% with Sea Level at 1.1 and 41% at 0.9.
- When most of the globe is land, a front keeps to one shore of a sea, a curled arc shrinks to fit, and the swell can be short.
- On eight worlds at 30% land every sea is joined to the ocean. At 10% and 15% land one of four worlds had a small lagoon cut off from it. At 60% and more the seas are separate by design, as on other kinds.
- A 30% land world takes 34 to 46 seconds to generate with four running at once, and an 85% one 57 to 72.
- The history simulation, climate and air are those of a mature world.

## Checks

`src/test/tectonics/episodic-lid-world.smoke.test.ts`: land share at several coverages, the features present and absent, trench, coast and mountains side by side along every front, curled arcs of separate islands, no sea cut off from the ocean, volcanoes of every setting, old and young crust, settlement, great earthquakes without plates, and the same world twice for one seed whatever the plate count.
