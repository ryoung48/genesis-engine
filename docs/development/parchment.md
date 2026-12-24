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

Stains and grain are noise on the unit sphere, so the globe and the flat map
show the same paper with no seam. Grain frequency follows the pixel size, so it
looks equally fine at every zoom.
