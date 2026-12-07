# Tsunamis: impact zones and severity

Scope: terrain generation outputs and the genesis map. Code: `src/model/geography/terrain/tsunamis` (`TSUNAMIS`, with `TSUNAMI_SOURCE`, `TSUNAMI_WAVE` and `TSUNAMI_COAST` below it), constants in `src/model/geography/terrain/tsunami-config`. Sources are the histories in [earthquakes.md](earthquakes.md) and [eruptions.md](eruptions.md).

Display only. Nothing here changes the history simulation, elevation, `hazards`, the quake list or the eruption list, which stay bit-identical.

## Output

`world.tsunamis` holds `events` and four per-region arrays: `heightM` (worst run-up or flood surface, 0 for none), `depthM` (water over the ground, 0 where the shore was struck but the ground stays dry), `arrivalMin` (minutes from the source) and `event` (index into `events` of the worst event, −1 for none). An event is `{ cause, setting, region, years, size, amplitudeM, maxHeightM, struckRegions }`: `size` is the magnitude or VEI, `amplitudeM` the source wave. Earth imports, and worlds without a shore layer, store no events and zero arrays.

## Sources

- Quakes: `subduction` events of M7.5 or larger whose epicenter region is open water. They come from `EARTHQUAKES.lookback` with a 100-year window for classes 7, 8 and 9 (the display history `EARTHQUAKES.history` is the same call with its own class windows, so every displayed quake inside 100 years is also in the tsunami lookback). Eruptions: VEI 6 or larger whose vent is open water or touches it, from the stored eruption list with its own class windows.
- Quake wave: moment `M0 = 10^(1.5 M + 9.1)` N·m, rupture area `A = 10^(-3.476 + 0.952 M)` km², mean slip `D = M0 / (3e10 Pa · A)`. Seafloor uplift is `0.5 D` and splits into two waves of half height, so the source amplitude is `0.25 D` (2.7 m at M9.0, 0.40 m at M7.5). Source radius is `sqrt(A / π)`, at least half a mesh edge.
- Eruption wave: 10, 20, 40 m for VEI 6, 7, 8; radius 10 km, at least half a mesh edge. Source depth is the deepest source region, at least 50 m.

## Propagation

`TSUNAMI_WAVE.sweep` is a Dijkstra sweep over open-water regions from the source. Edge time is the edge length over the harmonic mean of the two long-wave speeds `sqrt(g · max(depth, 10 m))`. Along the time-optimal path of length `s`:

- deep-water amplitude `A0 · sqrt(r0 / (R sin(s / R))) · exp(-s / 20,000 km)`, with the spreading factor 1 inside the source radius and the angle capped at a quarter of the sphere (no refocusing at the antipode);
- shoaled amplitude at the 50 m reference depth: deep amplitude times `(source depth / max(depth, 50 m))^(1/4)` (Green's law).

A region whose deep-water amplitude is under 0.1 m is dropped and not expanded. A graph sweep has no refraction, no shadow behind islands and no reflection: far-field values are approximate, and the equivalent-circle source radius makes them low for long ruptures.

## Run-up and flooding

`TSUNAMI_COAST.strike`: every land region next to a reached open-water region takes the largest shoaled amplitude times a relief gain from `world.shore.relief` (none 1.0, low 1.0, sloping 1.5, steep 2.5); under 0.5 m is dropped. `TSUNAMI_COAST.inundate`: from each struck region whose ground is below the run-up, the water surface falls 2 m per km inland and floods any land region whose ground it is above, down to 0.5 m.

At about 50 km per region that decay is about 100 m per hop, so flooding stays on the coastal ring unless the run-up is far over 100 m. The model resolves which coasts are struck and how high, not how far inland.

## Severity

`TSUNAMIS.severity(heightM)` is the Imamura-Iida class `floor(log2 height)` from −1 to 5, stored as an index 0 to 6 (−1 for under 0.5 m). `TSUNAMIS.label`: Minor (0.5 to 1 m), Light (1 to 2), Moderate (2 to 4), Strong (4 to 8), Major (8 to 16), Severe (16 to 32), Catastrophic (32 m and over). The scale is defined for 1 to 30 m or more in practice; class 5 and up is an extension.

## Map display

The Danger section has a **Tsunamis** mode. Struck land regions are tinted by class on a teal ramp (`TSUNAMI_SEVERITY_COLORS`); other land is white, the ocean light blue. Hover on a struck region lists the height with its label, the flood depth when there is one, the cause (`M9.1 (Giant)` or `VEI 7 (Colossal)` with the setting), when it occurred and the arrival time. Heights and depths follow the unit setting. There is no legend and no marker for the source.

## Verification world

Seed `0uhxys`, 204,000 points (`src/test/tectonics/tsunamis.smoke.test.ts`, statistics in `stats/tsunamis/summary.json`): 230 events (225 quakes, 5 eruptions); 6,826 of 6,854 coastal land regions struck (99.6%); by class Minor 1,266, Light 3,003, Moderate 1,926, Strong 522, Major 86, Severe 17, Catastrophic 6; 8 m or more on 1.6% of coastal regions; 2,871 regions with flood depth above zero; none inland of the coastal ring. Four M9 quakes and the VEI 7 eruptions reach every open-water region above 0.5 m after shoaling, so nearly every coast shows some tint and the class carries the information. The tsunami stage takes about 1.6 to 1.9 s of the roughly 21 to 26 s generation.

## Constants

| Constant | Value | Basis |
|---|---|---|
| `minMagnitude` | 7.5 | design choice; USGS guidance: below M6.5 a tsunami is very unlikely, destructive local ones are possible from about M7.6, and NOAA puts dangerous distant tsunamis above M8.0 |
| `quakeLookbackYears` | 100 | design choice; bounds the number of sweeps |
| `minVei` | 6 | design choice; Krakatau 1883 is the VEI 6 anchor, no source for a VEI threshold was found |
| `rigidityPa` | 3e10 | Wells and Coppersmith 1994 (after Hanks and Kanamori 1979): 3 × 10^11 dyne/cm² for crustal faults |
| moment scaling | `1.5 M + 9.1` | Hanks and Kanamori 1979 (16.1 in dyn·cm) |
| area scaling | `-3.476 + 0.952 M` | Strasser, Arango and Bommer 2010, interface events (coefficients read from the OpenQuake implementation; the paper was not opened). Wells and Coppersmith 1994 excludes subduction earthquakes, so it is not used |
| `upliftPerSlip`, `splitFactor` | 0.5, 0.5 | uplift of 5 ± 0.5 m measured at one gauge near the Japan Trench in 2011 (Ito et al. 2011) against 10.7 m of mean slip from the scaling above, so the factor is a design choice; a hump splits into two half waves |
| eruption amplitude VEI 6 / 7 / 8 | 10 / 20 / 40 m | Krakatau 1883: mean near-field run-up 15 m, maximum 42 m, caldera 6 km across (Choi et al. 2003); doubling per class is a design choice |
| `eruptionRadiusKm` | 10 | design choice, rounded up from the 6 km Krakatau caldera |
| `gravity`, `minDepthM`, `refDepthM` | 9.81 m/s², 10 m, 50 m | gravity; speed floor on shelves; Green's law stops where large waves start to break (design choice) |
| Green's law | exponent 1/4 | George, Ketcheson and LeVeque 2019; valid for long waves, not at the shoreline |
| `dissipationKm` | 20,000 | design choice, weak loss on top of spreading |
| `cutoffM` | 0.1 m | design choice: shoaling to 50 m multiplies by up to 3, and up to 2.5 more by relief, so a 0.1 m wave yields at most 0.75 m at a steep coast; a first run with 0.05 m gave the same class counts and took three times as long |
| `reliefGain` | 1.0 / 1.0 / 1.5 / 2.5 | design choice; Tohoku 2011 maximum run-up about 40 m on the Sanriku coast against 19.5 m maximum inundation height on the Sendai plain (Mori et al. 2011) |
| `decayMPerKm` | 2 | design choice; the 2011 bore travelled more than 5 km inland on the Sendai plain (Mori et al. 2011) |
| `minHeightM` | 0.5 | smallest Imamura-Iida class |

## Not modeled

Landslide, impact and meteotsunami sources, refraction, reflection and shelf resonance, bay funneling, wave directivity, tides, flooding finer than a mesh region, damage footprints, effects on the history simulation, quakes other than subduction, per-event lists beyond the worst event, and Earth heightmap imports.
