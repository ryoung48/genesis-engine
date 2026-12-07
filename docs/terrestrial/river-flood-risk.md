# River flood risk

Scope: terrain generation and the danger map.

Each land region gets a 0–1 river-flood risk, shown in the danger map's Flooding sub-mode. It covers overbank flooding only: no coastal surge or tides, flash (pluvial) floods, dam or ice-jam failures, or groundwater flooding. Earth imports do not show it (the danger map is hidden for them).

Code: `src/model/geography/terrain/{flood-risk,floodplain}`, stage `Post: floods` in `src/model/pipelines/post-elevation`.

## Method

`FLOODPLAIN.spread` (shared with the [river sediment mask](rocks-and-soil.md)) starts at every land region with mean discharge at least `Q_MIN` and spreads outward over land, never onto ground a tenth of a kilometre or more above the feeding river's bed. Each reached region records its source river region, that river's bed elevation, and `part`: how much of the region the floodplain covers (1 on the river region itself, falling to 0 at the river's reach plus half a cell). The reach of a river is `25 km · (Q / 16000)^0.4`, clamped to 6–60 km (`floodplainKm`, `floodplainExponent`).

For a reached region with source discharge `Q` (mean) and monthly discharges `Q_m`:

```
size  = clamp01(log10(Q / Q_MIN) / log10(Q_MAX / Q_MIN))
swing = ramp([PEAK_LOW, PEAK_HIGH], max_m(Q_m) / Q)
hand  = smoothstep(HAND_NONE_KM → HAND_FULL_KM, elevation − river bed)
risk  = part · hand · size · (SWING_FLOOR + (1 − SWING_FLOOR) · swing) · confinement
```

`confinement` is a factor for the region's own topography class (`topography`), because `hand` is always 1 on the river region itself and cannot see a river in a gorge:

| Class | Factor |
|---|---|
| Flat, Marsh | 1 |
| Plateau | 0.7 |
| Hill | 0.5 |
| Mountain | 0.15 |

Non-land regions (ocean, lakes) are 0. The field is then divided by its 99th percentile (over values above 1e-5) and capped at 1, the same normalisation as `cycloneRisk` and `tornadoRisk` (`MATH.normalizeToP99`). The scale is therefore relative to the world, not an absolute return period.

## Constants

| Constant | Value | Reason |
|---|---|---|
| `Q_MIN` | 250 m³/s | About 14% of land is at or above 250 m³/s on our discharge field ([rocks and soil](rocks-and-soil.md)). The reach law gives 4.7 km there, so the 6 km minimum reach applies. |
| `Q_MAX` | 16000 m³/s | Top of `floodplainQ`; larger rivers all count as the largest. |
| `PEAK_LOW`, `PEAK_HIGH` | 1.5, 4 | Wettest-month to mean discharge. A choice, bracketing approximate gauge regimes recalled from memory (the Amazon near 1.3, monsoon or snowmelt rivers such as the Ganges near 3–4); not yet checked against GRDC. |
| `SWING_FLOOR` | 0.35 | A very large, steady river still floods its plain every year, so a flat regime must not zero the risk. A choice. |
| Confinement factors | 1, 0.7, 0.5, 0.15 | A choice, not fitted. The classes come from elevation and smoothed slope (`classification`), so they measure how confined the valley is. On the 204,000-point seed `0uhxys`, 73% of river regions at or above 2,000 m³/s were flat or marsh, and the other 27% (8% mountain, 15% hill, 5% plateau) are the gorge and upland cases the factor lowers. Mountain keeps 0.15 so a very large river through a range is not zero. Not shared with the tornado terrain factors, which encode supercell tracks. |
| `HAND_FULL_KM`, `HAND_NONE_KM` | 0.03, 0.1 | `floodplainHandKm`, shared with the sediment mask: same mesh, same regions. The height-above-drainage idea is HAND (Nobre et al. 2011, see the README references). |

## Limits

- Reach is tens of kilometres while a cell is 50 km (204,000 points) to 250 km (8,000 points) across, so below the largest rivers only the river regions themselves score, and the map looks sparser at low resolution.
- Ground below the river bed counts as fully exposed, as in the sediment mask.
- Confinement is five coarse steps from the topography class, so two neighbouring regions can differ by a whole step.
- Snowmelt and rain peaks are not separated; both enter through the monthly discharge ratio.
