# Episodic mobile lid worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `episodicLid` makes a world whose plates start and stop. Some edges look like those of a plate world: a trench, a mountain front, an arc of islands. They come and go along their length and end in open sea, and the rest of the crust is one still lid with a few early continents. The setting is the seventh choice of the switch in the Generate panel, **Episodic Mobile Lid**.

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. [Mature](tectonics.md), [young](young-worlds.md), [drip-and-plume](drip-and-plume-worlds.md), [stagnant lid](stagnant-lid-worlds.md), [squishy lid](squishy-lid-worlds.md) and [deformable lid](deformable-lid-worlds.md) worlds are not changed by any of this.

## Order of work

`EPISODIC_LID_WORLD.run` (`src/model/pipelines/episodic-lid-world`) takes the place of all the plate stages. No plate is made or read: the plate-like edges are lines drawn for this kind of world alone. The ground is built in `geography/episodic-lid/ground`, in this order:

1. **Land outline**. Land, or the seas when more than half the globe is land, is drawn with the swells of `geography/lid/swells`, compact and with two to four lobes each. There are 1 to 9 of them, 3 by default.
2. **Fronts** (`margins`). One or two long lines, each the best of 420 tries at a nearly straight line with land along one side and open sea on the other. The part beside land is up to about 9,000 km long. Beyond it the line runs on into open sea, 2,800 to 5,200 km at one end and less at the other, and stops there. A line keeps 2,600 km from another.
3. **Coasts of the fronts** (`shores`). The coast is moved to about 520 km behind the line, so trench, coast and mountains always run side by side. At one end the land becomes a narrow strip, 330 km wide and broken in places, with a channel of sea behind it that opens to the ocean.
4. **Curled arcs** (also `margins`). One or two lines that turn through 200 to 265 degrees around a point in the emptiest sea. Their radius starts at 2,700 km and shrinks where there is no room.
5. **Arc islands**. Wherever a line runs through open sea, separate islands stand behind it every 620 to 1,250 km. One more stands inside each curled arc.
6. **Islands** (`geography/lid/islands`). Five to eight that take at most 14% of the land.
7. **Spreading swell** (`spreading`). One broad rise of the sea floor, 12,500 to 18,500 km long where there is room, that winds through the open sea away from the trenches. It is about 2,500 km wide at one end and 900 km at the other, its edges are notched across its length, and its narrow end breaks up into nine to fourteen scattered patches.
8. **Basins**. Sea floor 1.75 km deeper over 44% of the sea outside the swell. They gather on both sides of the swell and on the ocean side of the trenches, and stay away from the sea behind an arc.
9. **Trenches** (`trenches`). A groove along every line, up to 3.1 km deeper than the floor beside it. Stretches of it are active and deep, and others are quiet.
10. **Sutures** (`sutures`). One long range for every 220 million km² of land, and at least one, with one or two branches at 50 to 78 degrees and streaked foothills on both sides. They keep 1,500 km from the fronts.
11. **Mountains of the fronts** (`ranges`). A narrow coastal plain, then a crest of 1.5 to 2.9 km, then a plateau that is 300 km wide at the ends and up to 2,000 km wide in the middle, with a lower inner ridge. The narrow strips carry a crest of their own.
12. **Uplands**. One for every 9.5 million km² of free land, and one on every island with room. They are the ridges of `geography/squishy-lid/folds`, with sizes of their own.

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

- Measured on the source picture at 50 km a pixel and sampled every 300 km, against 12 worlds with the default 30% of land. The picture's trench line is 15,600 km long, runs 1.036 times its straight length and strays 14 degrees from a steady curve; the 19 fronts here have medians of 13,200 km, 1.030 and 13 degrees. The part beside land is about 8,000 km in the picture and 8,100 km here.
- Its curled trench is 10,800 km long and turns through 228 degrees. The 18 here have medians of 9,400 km and 181 degrees. Fewer than half of them close as far as the one in the picture.
- Its ridge runs 1.155 times its straight length and is 19,700 km long; the 12 here have medians of 1.143 and 14,200 km, because the open sea ends sooner.
- Ground above 1 km covers 25% of the picture's land and 17 to 22% here, and ground above 2 km 5.7% and 3 to 6%. Basins and trenches cover 39% of its sea and 37 to 40% here. It has 53 volcanoes, and the default worlds have 43 to 63.
- Coasts have more small notches than in the picture, and fewer large bays and peninsulas.
- Land comes out as asked from 10% to 85%. With Land Concentration full, one mass holds 97% of the land, against 27% for the largest at none. Size Variety moves the largest from 36% to 73% on seed 5. On seed 2, 30% of land becomes 6% with Sea Level at 1.1 and 38% at 0.9.
- When most of the globe is land, a front keeps to one shore of a sea, a curled arc shrinks to fit, and the swell can be short.
- On nine worlds at 20% and 30% land every sea is joined to the ocean. At 85% the seas are separate by design, as on other kinds.
- A 30% land world takes 38 to 48 seconds to generate with three or four running at once, and an 85% one 49 to 80.
- The history simulation, climate and air are those of a mature world.

## Checks

`src/test/tectonics/episodic-lid-world.smoke.test.ts`: land share at several coverages, the features present and absent, trench, coast and mountains side by side along every front, curled arcs of separate islands, no sea cut off from the ocean, volcanoes of every setting, old and young crust, settlement, great earthquakes without plates, and the same world twice for one seed whatever the plate count.
