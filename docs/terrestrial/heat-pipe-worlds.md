# Heat pipe worlds

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

`GenesisParams.worldAge` set to `heatPipe` makes a world that loses its heat through volcanoes. They keep covering the ground with new lava and ash, so the surface is young, and no plates move. The lands are low, wide volcanic shields. One long ridge belt, broken into pieces, crosses its own land, small round volcanic islands stand all over a shallow sea, and about one world in three has a lava lake. It is the type **Heat Pipes** on the Seismology line of the planet card; see [tectonic types](../celestial/tectonic-types.md).

Everything after the ground is made (climate, rivers, lakes, rocks, landforms, provinces, society) is the same code for every kind of world. The other ten kinds are not changed by any of this.

## Background

On a heat pipe planet, melt rises through narrow channels, spreads over the surface and pushes the older crust down. The sinking crust has less and less room, so it is squeezed, and blocks of it are thrust up. Moore and Webb proposed this for the early Earth, at about 1 to 2 mm of new surface a year. Jupiter's moon Io works this way today. Its mountains are single blocks and not long chains, so the long belt here comes from the reference drawing and not from Io.

## Order of work

`HEAT_PIPE_WORLD.run` (`src/model/pipelines/heat-pipe-world`) takes the place of all the plate stages of a mature world. The ground is built in `geography/heat-pipe/ground`, in this order:

1. **Lands** (`lands`). Land Concentration alone sets the number of lands: one at full, four by default, twelve at none. Size Variety alone sets how unequal they are: nearly alike at none, and the largest about twelve times the smallest at full. Each is given a part:
   - A shield is a wide core with two to four lobes, and up to two short capes.
   - A belt is long and narrow, 2,400 to 16,000 km, and winds by about 10 degrees around a gentle bow. In 35% of cases it has a small shield at one end.
   - Every world with two lands or more has at least one belt, and it can be the largest land or one of the next two. A world with a single land has a shield and a belt joined.
2. **Hotspot islands** (`hotspots`). Four to seven large and eight to twelve small ones, then drowned volcanoes and bare shoals, each at least 1,150 km from the next. They are spread evenly on purpose: heat pipes have no plumes to line them up. Fewer fit when there is less sea.
3. **Outline** (`distributed/outline`). Each land gets its own share of the land area, and a sea is kept between neighbours. When more than half the globe is land, the bodies are the seas instead, and a ridge belt of up to 14,000 km is fitted across the land.
4. **Shields** (`hotspots`, `lid/domes`). Volcanoes stand on the shields, about one for every 10 million km², at least 900 km apart. The leading one of each shield is 1.1 to 2.6 km high and up to 2,000 km wide. There are none on a belt.
5. **Ridges** (`ridges`). The belt carries pieces 3,400 to 4,700 km apart, all leaning 12 to 28 degrees the same way against the belt, so that they follow each other like steps, with short spurs and an occasional low sliver beside them.
6. **Lava lakes** (`lava-lakes`). Two worlds in three have none, two in nine have one, and one in nine has room for two. A lake is 900 to 1,600 km long and stands on low ground of a shield, away from volcanoes and belts, inside a broken ring of low hills. Its floor keeps a third of its relief and a slight crown, so that water runs off it.
7. **Heights** (`ground`). The coast, plains, highlands and sea floor each get the [layered noise](world-texture.md) that mature worlds use, scaled by **Roughness** and kept low so that slopes stay shallow. The sea floor lies at about 2 km, with a deeper floor of about 4 km in patches.

After erosion (`scar` in the pipeline) the ground gets 70% of its first shape back. It is then raised or lowered by one amount so that the land is the share asked for. When half the globe or less is land, seas too small to count as sea are raised to a dry floor and a sea with no way out is opened to the ocean. Hollows on land are filled to their lowest outlet.

There are no plates and no trenches, and the **Plates** setting of the Generate panel has no effect here.

**Crust** (`heat-pipe/crust`). The ground is lava 2 million years old. Within 800 to 2,700 km of a volcano it lies under ash 50,000 years old, which shows as volcanic rock and ash soil. Lava seldom reaches ground further out than 1.2 times that, so it is 40 million years old there. The ridges bring up older crust, 120 million years old, from 4 to 20 km down.

**Sediment** comes from the [step every kind shares](tectonics-record.md#sediment-on-the-other-world-kinds-lidsediment), with this kind's own amounts. New lava keeps burying it, so it only shows where lava seldom comes: as sandstone, shale and some limestone beside the ridges, and in thin patches on coasts far from a volcano. It covers 10 to 13% of the land, besides the 9 to 12% under loose river sediment and glacial till. Ash is just over half of the land and bare lava about a fifth (seeds 5, 7, 14 and 33).

**Volcanoes** are the ones placed on shields and islands. A lava lake has a few low vents of its own.

## What later stages read

The boundary record holds one thing, a converging line along each belt, so earthquakes gather there, at a quarter of the rate of a mature world. The distance fields hold only the distance to the coast. The volcano hazard, eruptions, geysers and calderas come from the volcano sites.

The lava lake is a terrain feature of its own (`LAVA_LAKE`, red on the features map) and a [landform marker](landforms.md). It is land to every other stage: roads, provinces and farms do not avoid it, and it gives no heat to the climate.

Sizes are angles written as kilometres on a globe of 6,371 km, so a small planet has the same pattern.

## What the picture asks for

The model follows a reference drawing of a heat pipe world supplied by the project's owner.

| Feature | In the model |
|---|---|
| Shallow slopes | Wide shields, about a third of the land above 1 km and almost none above 3 km |
| Scattered hotspots | Evenly spread volcanoes and round islands, each with its own shelf |
| Uplifted ridges | The belt in pieces, feature `Fold Ridges` |
| Young, ash-covered surface | Ash near volcanoes and fresh lava elsewhere. It shows in rocks and soils, not in the shape of the land |
| Thinly-crusted lava lakes (possible) | Lava lakes in about one world in three |

## Constants

All are in `geography/heat-pipe/heat-pipe-config`. They were tuned by eye and by the measurements below; none is a measured value for a real planet.

## Limits

Twelve worlds at 30% land and default settings (seeds 2, 3, 5, 7, 9, 11, 14, 21, 33, 48, 101 and 77031), beside the picture:

| | Picture | Here |
|---|---|---|
| Land above 1 km | 36% | 31 to 39% |
| Land above 2 km | 7% | 3 to 8% |
| Land above 3 km | none | almost none |
| Shelf, share of the sea | 26% | 23 to 27% |
| Deep floor, share of the sea | 18% | 12 to 19% |
| Volcanoes | 32 | 31 to 37 |
| Distance to the nearest volcano, median | 2,300 km | 2,400 to 2,800 km |
| Length of the belt | 11,700 to 13,000 km, cut by the frame | 11,300 to 16,600 km |
| Width of the belt's land | 2,000 to 2,700 km | 1,800 to 3,500 km |
| Width of its ground above 1 km | 800 km | 700 to 1,500 km |
| Width of its ground above 2 km | 450 km | 150 to 600 km |
| Belt length over the straight distance | 1.22 | 1.13 to 1.30 |
| Winding of the belt around its bow | 12° | 7 to 13° |
| Middle-sized islands (0.5 to 5 million km²) | 5 | 4 to 6 |
| Small islands (0.05 to 0.5 million km²) | 13 | 8 to 12 |
| Share of the convex hull a main land fills | 63 to 92% | 60 to 91% |
| Coast length over smoothed coast | 1.13 | 1.25 to 1.32 |

- The picture has 24.5% land and the default is 30%, so the lands are larger than in it.
- The noise makes coasts and height lines rougher than the picture's smooth ones.
- In some worlds the belt runs past a pole, where the flat map stretches it across the whole bottom or top.
- Sea Level acts strongly, because the land is low: on seed 2, 30% land becomes 52% at 0.9 and 10% at 1.1.
- Above half the globe as land the picture gives no guide. The seas are then separate by design.
- At full concentration nearly all land is one body, so Size Variety only changes the smaller islands.
- The lava lakes are far larger than Io's, which are 10 to 100 km across, because the picture's is about 1,500 km long.

## Checks

`src/test/tectonics/heat-pipe-world.smoke.test.ts`: land share at several coverages, the number of lands by concentration and their sizes by variety, layouts that differ from seed to seed, rougher coasts with more Roughness, shallow slopes, a belt in pieces without volcanoes, volcanoes that are spread out, a dry and low lava lake and most worlds without one, no plate forms, fresh ash and lava with older rock on the ridges and little sediment, no sea cut off from the ocean, settlement, earthquakes, and the same world twice for one seed whatever the plate count.
