# Terrain icons

**Terrain icons** in the map settings (Layers, in any terrain view) draws small brown pen drawings of mountains, hills, dunes, dried lakes, marshes and plants over the land, in the manner of a hand-drawn atlas. The drawings are uncoloured, so the map shows through. Once on, the icons stay on in every map mode, on the globe, on the flat map and in PNG exports. This is separate from [Landforms](../terrestrial/landforms.md), which marks a short list of named places with badges.

## Coast waves

The same switch draws short, slightly wavy pen strokes on the sea along every ocean coast. Lakes have none. The code is `src/ui/genesis/renderer/coast-waves`, and the look is `uiCoastWaves` in `src/ui/components/tokens.ts`.

- The strokes are part of the terrain shader, so they stop exactly at the shore. Each sea vertex holds its distance to the nearest coast, found by passing the nearest coast point from region to region.
- Stroke size and the width of the band are set in screen pixels for the whole-world view. Closer in they grow, at half the pace of the coast, up to four times that size. The spacing changes in half-octave steps with zoom, so strokes don't slide while zooming.
- On the flat map strokes follow the page. On the globe they lie level with the screen, like the upright icons, and are laid out again once the globe has turned far enough for them to look tilted.

## What each region shows

`src/ui/genesis/shared/terrain-icons` picks one kind of icon per land region, first match wins:

1. An active volcano: a smoking cone (see [Volcanoes](#volcanoes)).
2. Mountain topography: a mountain, or a snowy peak in tundra, cold barren and ice climates.
3. An oasis in a warm or hot desert or semidesert: a palm.
4. A dried lake bed: cracked mud (see [Dried lakes](#dried-lakes)).
5. Marsh: reeds over short water lines (see [Marshes](#marshes)). In forest and woodland climates half of the marsh regions keep their trees.
6. Dune sand: a dune. Procedural worlds read the young-sediment layer (kind erg); Earth reads the `dune_wasteland` topography category.
7. Hill topography: a hill on 35% of regions, otherwise the plant for the climate.
8. The plant for the Pasta climate, with a second plant on 25% of regions (18% in open country).

| Pasta climates | Main plant | Mixed in | Cover |
|---|---|---|---|
| Tropical rainforest (TUr) | Rainforest tree | Palm | Forest |
| Tropical, quasitropical and supertropical forest (TUf, TQf, HTf) | Palm | Rainforest tree | Forest |
| Tropical, quasitropical and supertropical savanna, hot dry savanna (TUs, TUA, TQs, TQA, HTs, HAa) | Grass | Acacia | Open |
| Subtropical and extratropical forest (CTf, ETf) | Laurel | Palm | Forest |
| Subtropical and extratropical moist savanna (CTs, ETs) | Grass | Laurel | Open |
| Oceanic temperate (CDa) | Oak | none | Forest |
| Continental temperate, superseasonal extracontinental (CDb, EDa) | Oak | Spruce | Forest |
| Temperate and extracontinental rainforest (CDap, CDbp, EDap, EDbp) | Redwood | Spruce | Forest |
| Oceanic and continental boreal (CEa, CEb) | Spruce | none | Forest |
| Percontinental boreal, hyperseasonal extracontinental (CEc, EDb) | Larch | Spruce | Woodland |
| Submediterranean types (CM, HM, EM) | Cypress or umbrella pine | Oak | Woodland |
| Mediterranean types (CAM, HAM, EAM) | Scrub | Cypress or umbrella pine | Open |
| Swelter (HD) | Baobab | Acacia | Woodland |
| Cool and superseasonal dry savanna (CAa, EAa) | Grass | Oak | Open |
| Steppes (CAb, HAb, HAc, EAb) | Grass | Scrub | Open |
| Tundra, pulse, tropical twilight (CF, EF, TF) | Tundra shrub | Sand speckles | Open |
| Parch (HF) | Scrub | Dead tree | Bare |
| Warm and hot semidesert (Ada, Adh) | Scrub | Cactus | Open |
| Cold and hyperseasonal semidesert (Adc, Ade) | Scrub | Sand speckles | Open |
| Deserts (Ah) | Sand speckles | none | Bare |
| Barren, ice, tropical dark (CG, HG, EG, CI, TG) | none | none | none |

Monsoon, pluvial and hyperpluvial variants (the `p` suffix) follow their base climate unless listed. The pairings, shares and spacings are artistic choices, not data.

Earth imports use the observed Pasta climate, except in a map mode that offers modelled and observed data, where the icons follow the variant on screen.

Grass, tundra shrubs, scrub and sand speckles are drawn as patches: one icon is a ragged patch of small tufts, humps or dots that thins toward its edge, in three sizes. They use a fainter ink than trees. Large patches stand close enough to run together into meadows and dotted drifts, and the trees of open country stand in clumps among them.

A region holds up to three icons of its kind (`perRegion`), scattered toward its neighbours, so ranges and forests stay full close up. Each icon also gets its own size. A mountain's size follows its place among all mountain regions, half by elevation and half by how far it rises above its surroundings, with a little chance mixed in. So the tallest peaks run along the crest of a range and small ones trail off as foothills, and a lower range still has a visible crest.

One plant icon can show a single plant, a clump of two to four, or a grove of four to ten. Forests are mostly groves with some clumps between them, woodland is clumps, and trees in open country are clumps and single plants. A clump or grove waits until it fits on its side of the coast; single trees fill the two regions next to the sea. Forest groves stand close enough to merge into large masses. Clearings come from a wave pattern over the globe (`CLEARINGS`): ragged and medium-sized in forest, small and frequent in woodland. The forest pattern has no broad wave and `DRIFTS` keeps its broad wave weak, because a strong one leaves holes the size of a country. Open country, desert and dunes share one pattern (`DRIFTS`), so sparse icons gather and leave empty ground between them.

## Dried lakes

Dried lakes are the regions whose `lakeKind` is a pan, plus the `salt_pans` topography category on Earth. Lakes that still hold water, drying ones included, keep their own look. The cracks are the edges between scattered points (a Voronoi diagram), squashed to lie flat, with more of them missing toward the edge of the patch.

Dried lakes are laid out after the mountains and before the sand and shrubs, which would otherwise fill these small places first.

## Marshes

Generated worlds draw marsh on every region of marsh topography, where at least a third of the land is wet. Wetlands along rivers and shores (floodplain, mangrove, coastal and inland salt marsh) are narrow, so there 15% is enough. Earth has no groundwater layer and reads the `wetlands` topography categories instead.

Marshes are drawn as patches like grass, but closer together, with no clearings and in the darker plant ink. They are laid out after the mountains and before the forests, which would otherwise fill the small wet spots first.

## Volcanoes

`world.volcanism.volcanoes` lists the land regions that hold an active volcano. Generated worlds take them from the vents the terrain was built with ([volcanism](../terrestrial/volcanism.md)), leaving out extinct ones and supervolcanoes, which are broad calderas. Earth has no vent data, so `src/model/pipelines/import-heightmap/earth-volcanoes` holds a hand-written list of well-known volcanoes that are active or could erupt again. Their positions are from memory; each was checked against the Earth elevation grid to lie on land. A volcano whose nearest region is sea moves to a neighbouring land region, or is left out.

Volcanoes are laid out ahead of the mountains and may stand among peaks that settled first (`rank` in the layout), so ranges don't crowd them out. Neighbouring volcanoes still keep clear of each other, so more appear as you zoom in.

## Close up

As icons grow past their usual size, fuller drawings fade in over the plain ones (`detailGrowth` in `uiTerrainIcons`). They come from a second, sharper atlas and stand exactly where the plain ones did, so nothing moves.

- Trees (`glyphs/detail`) gain roots, boughs, bark and leaves, and some turn into a related species: elm and birch among the oaks, fir and pine among the spruces, olive among the laurels.
- Mountains keep their outline and gain spurs, gullies and boulders at the foot.
- Some patches of scrub, tundra and sand show a few rocks.
- Mountains, volcanoes, calderas and other landforms swell as you zoom in (`closeSwell`), until peaks tower over the trees. Most mountain icons drop out as the rest grow (`closePeakShare`), so a range stays readable. The large peaks are drawn from a third atlas.

## Landforms

Generated worlds also draw their named [landforms](../terrestrial/landforms.md) with this switch: canyons, gorges, waterfalls, sea cliffs, tower karst, stone forests, sinkholes, caves, badlands, geysers, craters, calderas and lava lakes (`glyphs/landforms`). A landform's region gets no other icon, and the drawing shows once the view is close enough (`LANDFORM_SPACINGS`), over whatever stands around it. Earth imports have no landforms. Mesas are left undrawn. Volcanoes, peaks, sand seas and salt flats already have icons of their own, and landforms at sea are not drawn.

A waterfall is drawn on the river itself, so only where a river line crosses its region and only while Rivers is shown.

## Caves and wet ground

Up close, every cave on land is drawn by its type (`glyphs/caves`): solution cave, sinkhole, grotto, lava tube, sea cave, talus cave and glacier cave. They lie over whatever is there.

Wet ground also takes on its type (`glyphs/wetlands`): reeds, bog, fen, salt marsh, floodplain, mangrove, swamp forest and forested peatland. From afar all of it looks like marsh; up close it is drawn with its own plants, about the size of forest trees. Regions that show no marsh from afar, but are at least `CLOSE_WETLAND_SHARE` wet, get one patch that appears only up close. Earth has no wetland types or caves, so its wetlands show reeds.

## Hills

All hills look alike from afar. Up close each shows what covers it (`glyphs/hills`): broadleaf woods, pines, terraced fields, broken rock, or plain humps. Terraces go on hills in farming provinces with steep land they can win, once the world is advanced enough to build them; rock on bare and tundra ground and on some others.

## Drawing

`src/ui/genesis/renderer/terrain-icon-overlay` draws the icons as instanced quads, from texture atlases that `sheets/` has a web worker paint once, so the app stays responsive. The atlas seen from afar comes first, and icons show as soon as it is ready. The sharper ones follow, and the plain drawings stand in until then. `glyphs/` holds the shapes and paints sixteen tiles per kind. Relief tiles hold one drawing each; plant tiles hold one plant, a clump, a grove or a patch of ground cover. `pen/` measures their paths with `svg-path-properties`, which needs no page, and draws the lines, with a different wobble and weight each time. Shading always falls on the right. Ink, sizes and spacings are the `uiTerrainIcons` tokens.

Shading copies how old engraved maps do it, in three layers. The lit left side stays empty. The shaded side gets a soft tone that is darkest at the summit and fades out toward the foot, so a mountain has no hard base. Fine slanted lines lie over the tone and thin out the same way. Tree crowns get the tone only, from the lower right. Small relief is also drawn fainter than large (`faintestInk`), so the big peaks lead the eye.

Icons overlap without any fill colour. Each drawing's silhouette is stored in the atlas as faint ink, which the shader leaves invisible but writes to the stencil buffer. Icons draw nearest first, so each one hides the lines of those behind it. The renderer and the PNG export target both need a stencil buffer for this.

Icons keep a constant size on screen. `layout/` places them once per world: it steps the icon size down from the whole-planet view to the mesh spacing, and at each step adds the icons that fit without crowding those already placed, mountains first and the biggest peaks before smaller ones. Each icon stores the largest size at which it fits, and the shader hides it above that, so zooming in only ever adds icons and needs no new layout. Once every icon is shown, icons grow with the map, up to `maxGrowth` times.

Most icons are hidden when zoomed out: on Earth about 1,500 of 107,000 show on the whole flat map. `placement/` therefore also makes smaller sets, each holding only the icons shown at a given size and up, and the overlay draws the smallest set that covers the current zoom.

The flat map has its own layout, measured in map distance, so high latitudes fill evenly. It is rebuilt when the projection latitude changes; the globe layout is rebuilt when 3D relief is switched. Only the view on screen is laid out; the other is laid out when first shown or exported.

Choosing and placing the icons runs in a web worker (`worker/`), which takes about two seconds on Earth on a 4-core cloud machine. The layout never moves an icon it has placed, so each set is final once the layout has passed its size. The worker sends it then, and the icons come in batches, the largest first. `overlay-controllers/terrain-icons.ts` asks for a redraw after each batch. The PNG export waits for all of them. Finished icons are kept while the layer is off, until the world changes, so turning it back on costs nothing.
