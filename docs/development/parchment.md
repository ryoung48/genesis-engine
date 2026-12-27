# Parchment look

The "Parchment" switch (Settings > Layers, any Terrain view) draws the globe and
the flat map as ink on old paper. It stays on in every map mode and in PNG
exports. The code is `src/ui/genesis/renderer/paper`, and the colours are
`uiParchment` in `src/ui/components/tokens.ts`.

- **Elevation:** the terrain colours are replaced. Land is parchment that browns
  with height, and sea is grey-green that darkens with depth.
- **Every other map mode:** the mode's colours are slightly faded and multiplied
  over the paper, so the map stays readable but no longer matches its legend
  exactly.
- **Coastlines and rivers**, when shown, are drawn in ink colours. "Rivers by
  regime" keeps its own colours because they carry meaning.
- **Roads and routes:** major roads are dark red ink, minor roads brown, and sea
  routes dashed slate. Migration arrows run from dark to light brown. Trade
  flows keep each good's colour, faded toward ink.
- **Heraldry:** shields are painted as usual, then aged (`HERALDRY_AGING` in
  `heraldry-overlay/aging`): muted, tinted by the paper, worn in specks, black
  softened to brown ink, and hatched on the right.
- **Settlements:** the dots become pen drawings (`SETTLEMENT_ICONS`). They are
  larger than the dots, so settlement names are lifted to clear them.
  They grow when zoomed in, so a large icon can hide a close, less important
  neighbour until you zoom further.

## Settlement styles

There are 12 building styles, each with a town and a capital, open or walled.
`SETTLEMENT_STYLES` in `src/ui/genesis/shared/settlement-styles` picks one per
settlement. The drawings, in `settlement-icons`, come in two kinds:

- **Towns seen from above** (`gabled`, `mediterranean`, `domed`, `pagoda`):
  `towns` lays out houses, a road and a ring of walls built from the shared
  parts in `solids`. Each has a simple drawing with a few buildings and a full
  one that replaces it close up. Capitals have a grander main building with a
  flag. To convert another style, add its builders.
- **Front-on buildings** (the other eight): single drawings in `architecture`.

All of them follow the terrain icons: brown ink, a wash on the side away from
the light, few details, and paper thin enough (`cover`) that the map shows
through.

Trees, mountains and other terrain icons that would touch a visible town are
left out whole, and coast waves stop short of it. `TOWN_CLEARINGS` rebuilds a
small texture of distances to the nearest town each frame, which the icon and
wave shaders read. Exports choose their towns for the whole map first; their
waves are not cleared, because they are drawn in tiles.

How a style is picked:

- **Earth:** the style follows the heritage (culture group) of the province's
  culture on the shown date. All cultures of a heritage share one style.
- **Generated worlds:** a heritage takes the climate most of its provinces have,
  and the seed picks one of the two or three styles that suit that climate. All
  its cultures share the style, colonies included.
- **Walls:** towns from 12,000 townspeople and capitals from 5,000. Walls come
  and go as the population changes. These sizes are chosen so that both walled
  and open places are common on a map, not taken from a source.

Stains and grain are noise on the unit sphere, so the globe and the flat map
show the same paper with no seam. Grain frequency follows the pixel size, so it
looks equally fine at every zoom.
