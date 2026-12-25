# Distributed deformation worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `distributed` makes a world broken into many small plates. Long, linked island arcs run around the plates, each with a trench on its outer side. The continents are few and slanting, with one high mountain knot, and their backs are pulled apart into long strips of land with narrow seas between them. Volcanoes and low streaked swells are scattered over the open sea in place of one clear ridge. The setting is the ninth choice of the switch in the Generate panel, **Distributed Deformation**.

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. [Mature](tectonics.md), [young](young-worlds.md), [drip-and-plume](drip-and-plume-worlds.md), [stagnant lid](stagnant-lid-worlds.md), [squishy lid](squishy-lid-worlds.md), [deformable lid](deformable-lid-worlds.md), [episodic mobile lid](episodic-lid-worlds.md) and [sluggish lid](sluggish-lid-worlds.md) worlds are not changed by any of this.

## Order of work

`DISTRIBUTED_WORLD.run` (`src/model/pipelines/distributed-world`) takes the place of all the plate stages of a mature world. The ground is built in `geography/distributed/ground`, in this order:

1. **Plate net** (`net`). 27 to 32 points are spread over the globe and the borders between their cells are found. Arcs totalling 90,000 to 108,000 km are walked along those borders. The first four start far apart and most later ones start from an arc already drawn, so the arcs join into a net. Each is smoothed into a bowed curve with its trench on the outer side. A border that no arc uses is quiet: the plates part there.
2. **Continents** (`bodies`, `outline`). Land Concentration alone sets the number of continents: one at full, three by default, eight at none. Size Variety alone sets how unequal they are: all alike at none, and the largest about five times the smallest at full. Each continent lies along the inner side of one arc, its front, and leans away from it at one end. It has a long body, a lobe, a spur and a narrow gulf. On its back one broad strip starts inside the coast near the knot and peels away along the body, so the sea between them opens like a wedge. One or two thin broken strips lie in that wedge and two or three more lie outside the broad one. Each continent gets its own share of land, and a sea is kept between neighbours. When more than half the globe is land, the bodies are the seas instead.
3. **Islands** (`isles`). Islands of uneven length and spacing along the crest of every arc, and up to 26 slivers of land behind the arcs, some in pairs. Where an arc runs under a continent it is cut off at the coast, and its buried part becomes a mountain belt with low passes in it.
4. **Swells** (`upwellings`). About 58 small swells away from the arcs, three in five of them near a quiet border. Most carry a volcano and a few break the surface.
5. **Mountains** (`highlands`). Each continent has one knot of high ground near its wide end, a lower range along its front coast, a short inland range, and ranges down its spur and lobe. Their edges are drawn out into ribs along the grain of the land.
6. **Heights** (`ground`). The coast, plains, highlands and sea floor each get the layered noise that mature worlds use (`episodic-lid/texture`), scaled by **Roughness**. The sea floor lies at one depth, about 4.3 km, with a shelf of uneven width. Trenches cut up to 3.6 km into it.
7. **Straits** (`straits`). A sea with no way out is opened to the ocean along the shortest low path of up to 1,800 km. This is done on the plan, and once more on the final heights when half the globe or less is land.

After erosion (`scar` in the pipeline) the ground gets three quarters of its first shape back, because erosion had blurred the streaks. The whole ground is then raised or lowered by one amount so that the land is the share asked for, seas too small to count as sea are raised to a dry floor, and hollows on land are filled to their lowest outlet.

**Plates** (`plates`). The plate map is drawn after the ground is finished, from the same points and arcs. So the small-plate net does shape this kind: its arcs set where the trenches, the island chains and the front of every continent lie. None of the plate stages of a mature world is run, and the **Plates** setting of the Generate panel has no effect here.

**Crust** (`crust`). The continents are old craton with lava plains. Arc islands and coastal ranges are arc crust, the other ranges are young folds, and swells are fresh basalt.

**Volcanoes** come from the arcs, one every 900 to 2,300 km, and from the swells.

## What later stages read

The plates have no motion and the plate fronts are empty. The boundary record is filled from the net: arcs are converging, quiet borders spreading, and buried arcs converging on land. Its strength fades over 800 km, so earthquakes gather on all of them, at 0.7 of the rate of a plate world. The distance fields hold only the distance to the coast. The volcano hazard, eruptions, geysers and calderas come from the volcano sites.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of a distributed deformation world supplied by the project's owner.

| Feature | In the model |
|---|---|
| Small plates | 27 to 32 plates, parted by the arcs and the quiet borders |
| True subduction zones | Arcs with a trench on the outer side, features `Trench` and `Oceanic Island Arc` |
| Intraplate stretching | The strips behind each continent and the slivers behind the arcs, with drowned rifts between them, feature `Rift Valley` |
| Broad convergent zones (possible) | The mountain knot of each continent, with the feature `Fold Ridges` |
| Distributed divergence (possible) | Scattered swells and volcanoes, with the feature `Hotspot Volcano`, in place of a mid-ocean ridge |

## Constants

All are in `geography/distributed/distributed-config`. They were tuned by eye and by the measurements below; none is a measured value for a real planet.

## Limits

The figures for this kind are from six worlds at 30% land and default settings, unless they say otherwise.

- The picture has 14% land and one main continent. The defaults give 30% and three. 15% land at full concentration comes closest.
- Ground above 1 km covers 31% of the picture's land and 26 to 30% here, above 2 km 11% and 10 to 12%, and above 3 km 4% and 4 to 5%. Its knot above 3 km covers 2.2 million km² and is 640 km wide on average; our largest cover 2.6 to 3.9 million and are 610 to 820 km wide.
- Its 14 arcs add up to 86,000 km, and our 10 to 15 to 87,000 to 103,000 km. Half of its arcs are longer than 5,100 km; ours are longer, at 5,700 to 9,900 km. They run 1.10 times their straight length in the picture and 1.09 to 1.19 times here. Ours bend more gently: 3 to 15 degrees in 1,000 km, most often about 7, where the picture has 13.
- Land stands along 31% of its arcs and 37 to 41% of ours, and shoal or land along 65% and 63 to 70%.
- A line across the back of its continent crosses 1.1 strips on average, and 1.4 to 2.5 here. Its strips are 200 km wide and ours 225 to 275 km. The seas between them are 250 km wide there and 275 to 425 km here.
- The sea behind its continent is 125 km wide at the knot end, 425 km in the middle and 150 km at the far end. Ours is 150, 475 and 175 km.
- Shoals and shelves cover 28% of its sea and 37 to 52% of ours, and trenches 4% and 3 to 4%.
- It has 92 volcanoes, and ours 95 to 104.
- The coast is 1.9 times as long as the same coast smoothed at 170 km in the picture, 2.1 to 2.4 times here, and 3.5 times on a mature world of the same seed. With the layered noise off it is 2.1 times.
- Land comes out as asked from 10% to 85%. At default concentration the largest continent holds 30% of the land with no Size Variety and 54% at full. At full concentration Size Variety changes only the smaller lands, because there is one continent. At low concentration two continents now and then touch.
- Sea Level moves the coast a long way: on seed 2, 30% of land becomes 8% at 1.1 and 48% at 0.9, and at 0.9 some seas between the strips are cut off from the ocean.
- On six worlds at 30% land, two at 15% and one at 10%, every sea is joined to the ocean. At 60% and more the seas are separate by design, as on other kinds.
- A 30% land world takes 45 to 55 seconds to generate with four running at once, a 60% one 52 and an 85% one 60.
- The history simulation, climate and air are those of a mature world.

## Checks

`src/test/tectonics/distributed-world.smoke.test.ts`: land share at several coverages, the number of continents by concentration and their sizes by variety, rougher coasts with more Roughness, arcs that touch one another with a trench outside and a raised line inside, strips behind the continents, a high knot on each, whole small plates, no sea cut off from the ocean, volcanoes on the arcs and in the open sea, old cores with arcs and folds, settlement, earthquakes, and the same world twice for one seed whatever the plate count.
