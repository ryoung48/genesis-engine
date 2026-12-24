# Terrain icons

**Terrain icons** in the map settings (Layers, in any terrain view) draws small brown pen drawings of mountains, hills, dunes and plants over the land, in the manner of a hand-drawn atlas. The drawings are uncoloured, so the map shows through. Once on, the icons stay on in every map mode, on the globe, on the flat map and in PNG exports. This is separate from [Landforms](../terrestrial/landforms.md), which marks a short list of named places with badges.

## What each region shows

`src/ui/genesis/shared/terrain-icons` picks one kind of icon per land region, first match wins:

1. Mountain topography: a mountain, or a snowy peak in tundra, cold barren and ice climates.
2. An oasis in a warm or hot desert or semidesert: a palm.
3. Dune sand: a dune. Procedural worlds read the young-sediment layer (kind erg); Earth reads the `dune_wasteland` topography category.
4. Hill topography: a hill on 35% of regions, otherwise the plant for the climate.
5. The plant for the Pasta climate, with a second plant on 25% of regions.

| Pasta climates | Main plant | Mixed in | Cover |
|---|---|---|---|
| Tropical rainforest (TUr) | Rainforest tree | Palm | Forest |
| Tropical, quasitropical and supertropical forest (TUf, TQf, HTf) | Palm | Rainforest tree | Forest |
| Tropical, quasitropical and supertropical savanna, hot dry savanna (TUs, TUA, TQs, TQA, HTs, HAa) | Acacia | Grass | Open |
| Subtropical and extratropical forest (CTf, ETf) | Laurel | Palm | Forest |
| Subtropical and extratropical moist savanna (CTs, ETs) | Laurel | Grass | Open |
| Oceanic temperate (CDa) | Oak | none | Forest |
| Continental temperate, superseasonal extracontinental (CDb, EDa) | Oak | Spruce | Forest |
| Temperate and extracontinental rainforest (CDap, CDbp, EDap, EDbp) | Redwood | Spruce | Forest |
| Oceanic and continental boreal (CEa, CEb) | Spruce | none | Forest |
| Percontinental boreal, hyperseasonal extracontinental (CEc, EDb) | Larch | Spruce | Woodland |
| Submediterranean types (CM, HM, EM) | Cypress or umbrella pine | Oak | Woodland |
| Mediterranean types (CAM, HAM, EAM) | Cypress or umbrella pine | Scrub | Open |
| Swelter (HD) | Baobab | Acacia | Woodland |
| Cool and superseasonal dry savanna (CAa, EAa) | Grass | Oak | Open |
| Steppes (CAb, HAb, HAc, EAb) | Grass | Scrub | Open |
| Tundra, pulse, tropical twilight (CF, EF, TF) | Tundra shrub | none | Open |
| Parch (HF) | Dead tree | Scrub | Bare |
| Warm and hot semidesert (Ada, Adh) | Cactus | Scrub | Open |
| Cold and hyperseasonal semidesert (Adc, Ade) | Scrub | Sand speckles | Open |
| Deserts (Ah) | Sand speckles | none | Bare |
| Barren, ice, tropical dark (CG, HG, EG, CI, TG) | none | none | none |

Monsoon, pluvial and hyperpluvial variants (the `p` suffix) follow their base climate unless listed. The pairings, shares and spacings are artistic choices, not data.

Earth imports use the observed Pasta climate, except in a map mode that offers modelled and observed data, where the icons follow the variant on screen.

A region holds up to four icons of its kind (`perRegion`), scattered toward its neighbours, so forests and ranges stay packed close up. Forests and woodland leave clearings, set by a wave pattern over the globe. Each icon also gets its own size: most peaks are small, and a few stand well above their range.

## Drawing

`src/ui/genesis/renderer/terrain-icon-overlay` draws all icons in one instanced draw call per view, from a texture atlas painted once on a canvas. `glyphs/` holds the shapes, one to three per kind. `pen/` draws each shape six times with different wobble, line weight and hatching. Shading always falls on the right. Ink, sizes and spacings are the `uiTerrainIcons` tokens.

Icons overlap without any fill colour. Each drawing's silhouette is stored in the atlas as faint ink, which the shader leaves invisible but writes to the stencil buffer. Icons draw nearest first, so each one hides the lines of those behind it. The renderer and the PNG export target both need a stencil buffer for this.

Icons keep a constant size on screen. `layout/` places them once per world: it steps the icon size down from the whole-planet view to the mesh spacing, and at each step adds the icons that fit without crowding those already placed, mountains first and the biggest peaks before smaller ones. Each icon stores the largest size at which it fits, and the shader hides it above that, so zooming in only ever adds icons and needs no new layout. Once every icon is shown, icons grow with the map, up to `maxGrowth` times.

The flat map has its own layout, measured in map distance, so high latitudes fill evenly. It is rebuilt when the projection latitude changes; the globe layout is rebuilt when 3D relief is switched. Only the view on screen is laid out; the other is laid out when first shown or exported. One layout of 256,000 icons on Earth took about 1.1 to 1.3 seconds in headless Chrome on a 4-core cloud machine.
