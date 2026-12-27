# Heraldry overlay

Enable **Society > Heraldry** in the map controls. Shields can appear with nation or dynasty names, or on their own. They appear on the globe, flat map, and PNG map exports. Earth history also receives generated shields; these are decorative identifiers, not authentic historical coats of arms.

Each name deterministically selects a design from the flag generator's map-safe pattern subset (see [flag-generator.md](flag-generator.md)). Its palette is rotated to the nation's map colour (rounded to 15° buckets; near-grey colours fall back to a random palette), and it is drawn in the shared shield shape with a black outline. Changing the displayed dynasty name does not change the nation's shield. Historical names come from the selected history frame. No heraldry state is stored in the simulation or worker protocol.

Shield height is twice the nation-label font size computed from owned province count, without the label's name-length penalty. It uses the existing procedural or Earth-history scale curve and its minimum and maximum limits. Province count measures territory in the simulation, not physical land area or population. Placement follows the existing capital/settlement anchor; shields appear below names when names are enabled.

`src/ui/genesis/renderer/heraldry-overlay/` attaches shield planes to pooled nation labels. The canvas renderer lives in `src/ui/heraldry/simple/`, with shared geometry in `src/ui/heraldry/shield/`; the [flag generator](flag-generator.md) uses this same renderer. This reuses globe billboarding, horizon visibility, map projection and repeated map copies. Geometry is shared; 128-pixel-wide textures with proportional height are cached by nation name, hue, shape and paper style, and shared across globe/map copies. Meshes and materials are reused on subsequent updates. Drawing happens when a shield first enters the cache, not on camera movement. Names absent from a later update are removed from the texture cache; controller disposal releases all shield resources.

## Loading

Shields are drawn in a web worker (`painter/`) and appear in batches, the largest nations first, with a redraw after each. The first batch is small so something shows at once; later ones grow, because every batch costs a redraw of the whole map. The next batch is sent only when the last one is back, so a change of date, world or map style replaces whatever was still waiting. Results nobody needs any more are dropped. A nation whose hue or paper style changes keeps its last shield until the new one is ready. The PNG export waits for all shields.

The canvas is created with `willReadFrequently`, which keeps it in main memory. [Parchment](parchment.md) ages every shield pixel by pixel, and reading those pixels back from a canvas on the graphics card used to freeze the page for seconds. A browser without a worker canvas, or one where the worker fails, draws on the main thread in slices of eight shields.

## Cost

Each visible shield adds one draw call and two triangles. Instancing and a texture atlas are possible future improvements if measured draw-call overhead warrants them. The current implementation does not batch shields into a single draw call.

Attachment creation, texture sharing, and resource disposal use `src/ui/genesis/renderer/label-symbol-overlay/`, shared with the [religion sigil overlay](sigil-generator.md#religion-map-overlay). Heraldry retains its existing design, sizing, and placement rules.
