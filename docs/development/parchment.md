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
- **Settlements:** the dots become towns drawn in ink (`SETTLEMENT_ICONS`): a
  tower and house for a town, a cluster of spires for a city, and a flag and inked
  centre for a capital, each standing over a small circle that marks the spot.
  Each is drawn again for every size in `sizesPx`, so its lines stay crisp, and
  below `towersFromPx` only the circle is left.
- **Walls** (`uiParchment.walls`): towns of 12,000 people and capitals of 5,000
  have them, until the world's leaders reach tech level 5.4. The mark gains a
  low wall, and the houses gain a ring of wall with towers and gates, left open
  where it would stand in water. Hamlets stay outside it.
- **Closer in**, each town spreads into separate houses (`SETTLEMENT_SPRAWL`):
  more for more people, with churches, streets, outlying hamlets that appear a
  little later, and a keep in a capital. Houses keep their size on the ground, so
  they grow with the view, and the town's mark fades as they take over
  (`markFadePx`). They stay out of the sea, lakes and rivers. They are built the
  first time the view comes close enough to see them. Settlement names stop
  growing at `labelMaxPx`.

Trees, mountains and other terrain icons that would touch a visible town are
left out whole, and so are those among its houses; coast waves stop short of it. `TOWN_CLEARINGS` rebuilds a
small texture of distances to the nearest town each frame, which the icon and
wave shaders read. Exports choose their towns for the whole map first; their
waves are not cleared, because they are drawn in tiles.

Stains and grain are noise on the unit sphere, so the globe and the flat map
show the same paper with no seam. Grain frequency follows the pixel size, so it
looks equally fine at every zoom.
