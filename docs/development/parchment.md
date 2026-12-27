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
- **Settlements and locations:** the plain shapes become pen drawings
  (`SETTLEMENT_ICONS`). Towns, capitals and small towns are drawn in their
  culture's building style, as below. The other
  [location types](../terrestrial/population/location-types.md) have one drawing
  each (`settlement-icons/sites`): castles and forts that grow with their level,
  tents, a palisade, a temple, a monastery, a shrine, a house, a hut and piled
  stones. A sacred town has a disc on a pole. The drawings are larger than the
  shapes, so settlement names are lifted to clear them. They grow when zoomed
  in, so a large icon can hide a close, less important neighbour until you zoom
  further.

## Settlement styles

There are 16 building styles, each with a town and a capital, open or walled.
`SETTLEMENT_STYLES` in `src/ui/genesis/shared/settlement-styles` picks one per
settlement. The drawings in `settlement-icons/architecture` are flat side views,
because one large silhouette tells styles apart better than several tiny houses.

They follow the terrain icons: brown ink, a wash on the side away from the
light, few details, and paper thin enough (`cover`) that the map shows through.
The pen is steadier than on the terrain (`shake`), and every icon is drawn again
for each size in `sizesPx`, so its lines stay crisp instead of being shrunk.

Trees, mountains and other terrain icons that would touch a visible town are
left out whole, and coast waves stop short of it. `TOWN_CLEARINGS` rebuilds a
small texture of distances to the nearest town each frame, which the icon and
wave shaders read. Exports choose their towns for the whole map first; their
waves are not cleared, because they are drawn in tiles.

How a style is picked:

- **Earth:** the style follows the heritage (culture group) of the province's
  culture on the shown date. All cultures of a heritage share one style.
- **Generated worlds:** neighbouring heritages form building regions that share a
  style (`BUILDING_REGIONS`, display only). `HERITAGE_GRAPH` links homelands
  across borders and gaps of up to 1,200 km; a link costs more over rough
  terrain, sea and a change of climate, so regions tend to end there. Regions
  hold about 8 heritages. Each picks a style by how well it suits the members'
  climates, favouring styles related to its neighbours' and not yet used. A
  heritage whose climate rules the style out breaks away, first looking for a
  neighbour's style that fits. Colonies keep the style of their heritage. The
  climate lists and related styles are in `style-affinity`; they, the region
  size and the weights are judgement calls, not taken from a source.
- **Walls:** on generated worlds they follow the
  [location rules](../terrestrial/population/location-types.md). On Earth, towns
  have them from 12,000 townspeople and capitals from 5,000. Walls come
  and go as the population changes. These sizes are chosen so that both walled
  and open places are common on a map, not taken from a source.

Stains and grain are noise on the unit sphere, so the globe and the flat map
show the same paper with no seam. Grain frequency follows the pixel size, so it
looks equally fine at every zoom.
