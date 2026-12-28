# Map legend

The Legend checkbox in Settings shows a key for the current map mode. It is off by default and is saved with the other view preferences. The legend is only computed while it is shown.

## What it lists

- **Color scale:** modes that show a measured value get a vertical ramp with ticks.
- **Climate zones:** grouped under headings from hot to cold, with the sea last. Within a group they follow the classification's own order. All are listed without folding, and the box may grow to 70% of the map height before it scrolls.
- **Ranked list:** other modes that show categories list only the ones on the map, largest land area first. The first 12 are shown, and "Show 50 more" adds the rest in steps. Lists of up to 16 are shown whole. The list scrolls once the box reaches 45% of the map height.
- **Other land:** stateless, uninhabited and desolate land stay below the list and are never folded away.
- **Basins:** a note with the number of basins, because their colors only separate neighbors.

The legend covers the map colors. It does not explain overlay symbols, and it is not part of image exports.

## Colors

Region colors are stored as linear light, so writing them straight into CSS looks darker than the map. `map-legend/screen-color` converts them to what the evenly lit map shows, including the Parchment tint. In the Elevation mode Parchment replaces the terrain colors, and the legend says so.

## Adding a map mode

Add its scale in `map-legend/scales`, or its list in `map-legend/terrain` or `map-legend/society`. Reuse the function that colors the regions, so the legend and the map cannot drift apart.
