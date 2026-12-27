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
- **Settlements and other places:** every mark of the plain map, such as the
  circle of a town, is sketched in ink instead (`SETTLEMENT_RINGS`). The shapes
  are those of the [location types](../terrestrial/population/location-types.md).
  Loose, overlapping turns of the pen and a
  few variants keep them from looking printed. They are larger than the dots, so
  settlement names are lifted to clear them. Each is drawn again for every size
  in `sizesPx`, so its lines stay crisp instead of being shrunk.

Trees, mountains and other terrain icons that would touch a visible town are
left out whole, and coast waves stop short of it. `TOWN_CLEARINGS` rebuilds a
small texture of distances to the nearest town each frame, which the icon and
wave shaders read. Exports choose their towns for the whole map first; their
waves are not cleared, because they are drawn in tiles.

Stains and grain are noise on the unit sphere, so the globe and the flat map
show the same paper with no seam. Grain frequency follows the pixel size, so it
looks equally fine at every zoom.
