# Height scale

Scope: terrain generation.

Terrain is built in normalised elevation, `elevation`, with sea level at 0, the highest land at 1 and the deepest sea at −1. `HEIGHT_SCALE.elevToHeightKm` (`src/model/geography/terrain/height-scale`) turns it into the physical height `elevation_km` that climate, slopes, rocks, groundwater, shores, farming and the exports read. `heightKmToElev` inverts it by bisection, for the steps that work in kilometres (volcano edifices, island arcs, sea level). Earth imports take `elevation_km` from the real elevation raster wherever it has coverage, so the curve changes them only where it has none.

```
below sea level   h = elev · maxDepthKm                                      (maxDepthKm 10)
above sea level   h = maxElevKm · (0.05 · t + 0.95 · t⁴ · (5 − 4t)),   t = min(elev, 1)
```

`maxElevKm` is `maxElevation / 1000` (6 km by default). The quartic term keeps most land low and lifts the top fifth into mountains. The straight-line term, `LOWLAND_SHARE` (0.05), gives low ground real relief: without it the lowest tenth of land elevation fitted in the first 3 m.

| Normalised elevation | 0.1 | 0.3 | 0.5 | 0.8 | 1 |
|---|---|---|---|---|---|
| Height (m), quartic alone | 3 | 185 | 1,125 | 4,424 | 6,000 |
| Height (m), with the 0.05 straight-line term | 33 | 265 | 1,219 | 4,442 | 6,000 |

## Measured hypsometry

Share of land below each height. Earth is WorldClim 2.1 at 10 minutes (`public/earth-data/earth-real-elevation`), area-weighted, Antarctica excluded. The worlds are the three default seeds (14963991, 20251107, 77031).

| Below | 1 m | 10 m | 50 m | 100 m | 200 m | 500 m | 1,000 m | 2,000 m |
|---|---|---|---|---|---|---|---|---|
| Earth | 0% | 2.5% | 9% | 17% | 32% | 61% | 80% | 94% |
| Quartic alone | 6–8% | 11–14% | 18–22% | 24–28% | 32–38% | 51–57% | 68–74% | 86–91% |
| With the straight-line term | 0.4–0.5% | 3–4% | 11–14% | 17–21% | 26–30% | 46–52% | 65–72% | 86–90% |

The worlds hold more land above 1,000 m than Earth (28–35% against 20%); that comes from the terrain itself, not from this curve.
