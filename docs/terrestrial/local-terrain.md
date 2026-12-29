# Local terrain

The globe holds one height every 54 km on a default world. `LOCAL_TERRAIN` (`src/model/geography/terrain/local-terrain`) makes the ground of one small area, about 0.2 km between points, by running erosion over what the globe says about it. It reads the world and never writes to it, so the globe, its rivers and everything built on them stay as they are. Only generated worlds are supported.

## How an area is made

1. **Survey** (`LOCAL_TERRAIN.survey`, once a world, about 1 s). Turns the globe into what the later steps read: land and sea heights whose blend passes through each region's own height, the relief a region should hold, lake levels, runoff, and the middle line and bed of every river. The result is plain arrays, so it can be handed to any worker.
2. **Ground** (`ground/`). Blends the regions around a point into a target height, a coastline, lakes and a stream slope. The point is moved by noise first, so no region's outline shows.
3. **Valleys** (`valleys/`). Water cuts the target. A stream's slope falls with the 0.45 power of the ground it drains, no slope is steeper than about 37 degrees, and the mean height over about 11 km is held to the target. The sea, lakes and the globe's rivers are the levels everything drains to.
4. **Finish**. Valley floors, river beds and the world's greatest height. Streams of at least 0.3 m³/s are then traced down the finished ground, with the beds of drier valleys of 9 km² or more.

`LOCAL_TERRAIN.open(survey)` returns the maker: `place` picks the grid around a point, `plan` lists the windows it needs, `window` makes one, `keep` takes one made elsewhere, and `area` puts them together.

## The same ground every time

Points lie on six cube faces with equal angles between them (`lattice/`). A face has as many tiles of 512 points as bring the spacing closest to 0.2 km, 96 on an Earth-sized world.

Valleys are cut in windows fixed to that grid, first wide ones (1.6 km, then 0.8 km between points) and then close ones (down to 0.2 km) that start from the wide ones. Neighbouring windows overlap and fade into each other with shares that add up to 1 (`blend/`), and so do the two faces at an edge of the cube. A window reads only the survey and the windows under it. So the order areas are opened in makes no difference, two areas side by side have the same heights along the edge they share, and an area across two faces is as good as any other.

## Rivers

A river the globe draws keeps the globe's course (`DRAWN_RIVERS`, `src/ui/genesis/local-terrain/drawn-rivers`). Rivers from 40 m³/s that the globe leaves out follow its drainage from region to region. On top of its course each river gets:

- **Width.** 7.2 Q^0.5 m for a discharge of Q m³/s, the bankfull relation usually quoted from Moody and Troutman (2002): 228 m at 1,000 m³/s. The globe draws rivers several times wider so that they can be seen.
- **Bends.** The angle between river and valley is a sine of the distance along the river (Langbein and Leopold 1966), about 11 widths to a bend, with length and swing drawn at random along the way. Winding reaches and nearly straight ones take turns. On level ground the swing reaches 93 degrees; at a fall of 1.2 m per km it is about half that. Bends keep to a quarter of their swing at the shore and grow free further inland. Where a loop comes back to touch its own river, it is cut off. A river ends where it first meets the one it flows into.
- **Bed.** The valley floor, which lies below the mean height by 42% of the local relief, and never rises downstream.

- **Start and end.** A river starts with the water its feeders bring, or as a brook, and swells to the globe's flow over 28 km. It ends where its course first meets the sea near its mouth, and the land around its mouth never lies below 1.2 m, so the sea only comes in where the globe's coast lets it.

A river can lie some 5 km from the globe's line, which is within the width the globe draws it with.

## Landforms

Four of the globe's [landform markers](landforms.md) change the shape of the ground around them (`landmarks/`). Nothing is added where the globe has no marker, and the markers and the globe's heights stay as they are. Sizes are design choices.

| Marker | Shape |
|---|---|
| Volcano | A concave cone 25 km across with ravines and a crater 1.5 km across. It rises 1.7 to 3 km from the mean height of the regions around it to 0.9 km above its own region, and never past 93% of the world's greatest height. The hills around it are worn low out to about 30 km, and rivers go around it |
| Caldera | A rim 15 to 21 km across, some 0.6 km high, around a sunken floor |
| Mesas | Flat tables 0.6 km high over a plain, 2 to 12 km across and longer one way than the other, each with a cliff above a rubble slope, and some with a second step of 0.2 km. They stand in groups over the ground the marker covers and at most 130 km from it |
| River delta | Low, level ground out to 40 km from where the marked region's water meets the sea, and up to five arms (`waterways/deltas/`) that leave the greatest river there 7 to 30 km above its mouth, by turns to either side, with 6 to 20% of its flow each. An arm that finds no way to the sea clear of every other river is left out |

Cones, rims and tables are put in after the valleys are cut, because running water would wear them down to the hills around them.

Dunes stand wherever the rock layer has a sand sea, marker or not. They are drawn with the finer ground: ridges up to some 250 m high about 2.7 km apart, with a gentle side and a steep one, and smaller ones on their backs. Streams too small for the globe's drainage leave no trace on them.

## The view from above

**View local terrain** on a province's page opens the area around the province over the globe (`src/ui/genesis/local-terrain`). Heights are true to scale. Imported Earth has no such button.

- **Making it.** `client/` keeps up to six workers, two on phones and tablets, and always leaves a processor free. One surveys the world, all share out the windows of the area, and one puts the area together with its surroundings: 75 km more on each side at 0.8 km between points, from the wide windows the area rests on anyway. Closing the view ends the workers. They use no shared memory, so the page's isolation headers make no difference.
- **Levels.** `scene/levels` draws the ground as squares inside each other: the surroundings, the area, and up to two smaller squares that follow the camera, the finest about 6 km wide and 3 m to a texel. Each is drawn on the graphics card in three passes: distance to the nearest river bank, height with finer gullies and roughness, and how much sun and sky each point sees. Levels are redrawn only when the camera rests.
- **Finer ground.** Gullies run down the slope the erosion left, so they follow the valleys. Their noise sits on the same lattice as the windows, so a place looks the same from every area.
- **Cover.** Ground colour from the satellite map, share of trees by vegetation, rock colour, sand seas, temperature and rain are blended between regions (`cover/`). Woods stop at 7.5 to 10 °C in the warmest month and on steep rock. Snow lies where a rather warm month stays below about freezing. Temperatures fall 6 °C for each km of height.
- **Plants.** Trees stand one by one up to 1.2 km from the middle of the view and as clumps up to 4 km, once the camera is within 12 km (`scene/plants`). Each plant has its own small cell of the lattice, and its luck comes from that cell, so the same trees stand there on every visit. What stands in each cell is worked out on the graphics card when the view moves on. Conifers grow where the warmest month stays below about 17 °C, flat-topped trees where it is hot with less than about 800 mm of rain, and tall ones in rain forest.
- **Moving on.** N, E, S and W open the area three quarters of a width further on, which shares most of its windows with the last.

## The view from the ground

**Stand here** goes down to the eyes of someone 1.7 m tall at the middle of the view, or on level, dry ground within 1.6 km of it, farther only over water, and then picks an open spot within about 100 m. Dragging looks around, the arrow keys, W A S D or the arrows on the screen walk, and scrolling or pinching zooms. A walk starts at 6 m/s and doubles its speed every 1.6 s up to 160 m/s, since the area is 100 km wide. **Back up** returns to the view from above over the same place.

Two more levels, 1.6 km and 0.4 km wide, bring the ground to 0.4 m to a texel. The finest one's heights are read back from the graphics card, so one stands on the ground as it is drawn. Bushes, stones and grass are drawn here only.

## Limits

- Glacier valleys, canyons, karst, craters and the other landform markers have no shape of their own. That land is cut by running water.
- Trees cast no shadows on the ground.
- Mean heights sit a few percent above the globe's in most places. Small, steep islands of a few regions are the worst, about 20% too low.
- Towns and roads are not placed.

## Tests

`src/test/local-terrain` makes a 20,000-region world and checks repeatability in any order, the edge two areas share, the edge of two cube faces, land and sea, mean height and river width, a volcano's cone, a delta's arms, then the surroundings, the scene's frame, the ground cover and the compass steps. About 100 s.
