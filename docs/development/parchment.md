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
  (`SETTLEMENT_ICONS`): houses for a town, towers for a capital, castles and
  forts that grow with their level, tents, a palisade, a temple, a monastery, a
  shrine, a house, a hut and piled stones for the
  other [location types](../terrestrial/population/location-types.md). A walled
  town stands behind its wall and a sacred one under a disc on a pole. They are
  larger than the shapes, so names are lifted to clear them.

Stains and grain are noise on the unit sphere, so the globe and the flat map
show the same paper with no seam. Grain frequency follows the pixel size, so it
looks equally fine at every zoom.
