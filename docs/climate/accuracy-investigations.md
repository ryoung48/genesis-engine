# Climate v2 accuracy investigations

A log of what has been measured, tried and ruled out while trying to raise Climate v2's PASTA and Köppen match on the imported Earth (2026-11-08 to 2026-11-09). Read it before starting a new investigation: most plausible single-mechanism fixes for rain have already been tested.

All numbers are on the imported Earth (`CLIMATE_EARTH.importWorld()`, seed 14963991, 204k points), land cells with observed climate. Run reports land in `stats/climate/<timestamp>-<title>/results.json`, which is gitignored and stays local.

## Frozen observed PASTA ruleset (2026-11-28)

The observed labels come from the PASTA classifier run on observed climate, so a threshold shared with the model changes the correct answers along with the model's. The observed path now uses `FROZEN_OBSERVED_THRESHOLDS` and the model path `MODEL_THRESHOLDS` (`classification/pasta/index.ts`). Tune only the model set. `pastaGintThreshold` and the growing-degree-day formula constants are still shared.

Freezing the observed set, with its desert aridity cutoff at 0.06 and the model's still at 0.12, relabels 3.8% of scored land from observed desert to semidesert, leaves every model label unchanged, and moves PASTA exact match from 43.9% to 44.3%. The PASTA numbers in the sections below used the shared ruleset (desert cutoff 0.12 on both sides) and don't compare directly. The swap diagnostics classify model inputs with the observed ruleset, so "model through the observed path" now includes the ruleset difference.

Thresholds tuned against labels that move with them are not usable: tuning both sides together reached 68.2% by relabelling 58.9% of observed land, and the score also rose on held-out longitude blocks.

With the frozen set and the model thresholds as they were then, changing only the model's desert cutoff gave:

| Model desert cutoff | 0.06 | 0.08 | 0.10 | 0.12 | 0.16 | 0.20 (no semidesert) |
|---|---|---|---|---|---|---|
| PASTA exact (%) | 43.98 | 44.52 | 44.49 | 44.31 | 43.85 | 43.32 |

Exact match has no term for class totals. Removing a model class raises it whenever the cells given that label are observed as the replacement class more often than as the removed one, so it does not guard against a class disappearing.

### Model retune with per-class limits (2026-11-28)

A greedy search over the model thresholds (the best single change of at least 0.05 points, then coupled pairs when no single change qualified) maximised exact match under two limits per class: the gap between model and observed share may not grow by more than 0.5 points over its starting value, and the model share must stay at least half of the smaller of its starting and observed shares. The result is in `MODEL_THRESHOLDS`.

| Measure | Before | Retuned | Same search without limits (not applied) |
|---|---|---|---|
| PASTA exact (%) | 44.3 | 47.9 | 50.7 |
| Macro-F1, classes at least 0.5% of observed land (%) | 34.5 | 37.4 | 35.9 |
| Total class share mismatch (% of land) | 14.3 | 9.3 | 19.4 |

- Fitting on alternate 30° longitude blocks and scoring the others gave 43.4 → 46.4 and 45.3 → 46.3, so expect 1–3 points on unseen regions rather than 3.6. Several values differ between the two fits, among them the semidesert, desert, rainforest and boreal cutoffs.
- The unlimited search removed tropical and subtropical moist savanna (`TUs`, `CTs`).
- The share-gap limit compares the size of the gap, not its sign. Warm semidesert went from 3.1 points under its observed share to 3.2 over.
- Some classes match less often than before, among them warm desert (3.2 → 2.55 points of land correct) and cool dry savanna (1.59 → 0.85). Koppen exact is unchanged.
- 21.2% of Earth land and 1.25% of ocean changed model label, the ocean almost all cool to tropical. The bench does not score ocean. On the default generated planet, 21.5% of land changed and no class disappeared; there is no reference to say whether that is more accurate.

## Where the PASTA points go

PASTA exact match is 43.98%. Swapping one model input at a time into the observed classifier path (`climatev2-pasta-misses` diagnostic) shows what each input's errors cost on their own:

| Model input used (rest observed) | PASTA exact | Points lost |
|---|---|---|
| Rain only | 61.3% | 38.7 |
| Mean temperature only | 76.3% | 23.7 |
| Day–night range (DTR) only | 89.5% | 10.5 (12.4 before the DTR tune) |
| All model inputs | 44.0% | |

The classifier path itself costs nothing: the model through the observed path scores the same 43.98%.

Rain's loss by latitude band (share of all scored land):

| Band | Rain-alone loss |
|---|---|
| 0–10° | 8.5 |
| 10–25° | 12.6 |
| 25–35° | 8.3 |
| 35–45° | 5.6 |
| 45–60° | 3.4 |
| 60–90° | 0.2 |

About 30 of rain's 39 points are lost at 0–35°. Polar rain errors barely matter for PASTA, because polar classes are set by temperature.

At 10–25° the misses are spread across every region (0.3–1.9 points each), in both directions: the same tropical classes (forest, moist and dry savanna, semidesert) are missed too wet in some places and too dry in others. The clearest single structural error is over Africa and Arabia in July–September: the Sahel wet season gets 27% of observed rain while Arabia gets 6.7×. Dry seasons across Africa and Arabia are 2.5–3.7× too wet.

## Seasonal pattern of land rain

Model ÷ observed land rain (`climatev2-rain-residuals` diagnostic), after the storm-lift change:

| Band | Winter | Summer | Annual |
|---|---|---|---|
| 0–10° | 1.06 | 0.93 | 0.90 |
| 10–25° | 1.84 | 0.91 | 1.07 |
| 25–35° | 0.83 | 1.39 | 1.19 |
| 35–45° | 0.77 | 1.47 | 1.12 |
| 45–60° | 1.12 | 1.27 | 1.31 |
| 60–90° | 1.09 | 1.92 | 1.66 |

Mid-latitude seasons are inverted: winter too dry, summer too wet, with annual totals close. Before storm lift, 25–45° winter was 0.65.

## Changes kept

| Change | Effect | Where |
|---|---|---|
| Storms lift the stability penalty: `RAIN_STORM_LIFT` = 1 | 25–45° winter rain 0.65 → 0.80 of observed; rain error 411.6 → 409.1 mm; Köppen 47.2 → 47.7% | `rain.js`, `config.js` |
| DTR tune: `CLEAR_SKY` 0.693, `ALBEDO_LAND` 0.213, `EXCHANGE` 0.005, `WEATHER_LAND_C` 6.5 | DTR-swap PASTA 87.6 → 89.5%; land DTR error 2.64 → 2.26 °C | `diurnal.js` |
| Priors for `TEMP_LOW_CLOUD_ALBEDO`, `TEMP_CLOUD_LONGWAVE_WINDOW`, and `DIURNAL_PRIORS` | lets the tuner move them | `config.js`, `diurnal.js` |

The DTR tune gained 1.9 points against a 2-point bar; it was kept by decision.

## Tried and reverted

| Idea | Result | Verdict |
|---|---|---|
| SE-coast dryness from the stability terms (local temperature reference, high-pressure stability, front fade) | Stability fully off: SE US winter 63 → 120 mm (observed 335); front fade: no effect | Not the SE-coast cause |
| `CIRC_OCEAN_HIGH_HPA` 2 → 8 (its literature value) | Fixes SE-coast winter winds (SE US, E Australia); annual SE-coast rain +30–40%; Köppen exact −0.9, temperature error +0.13 °C | Not applied: a global trade |
| Storm strength from the local temperature gradient, applied to the storms' humidity spread | SE US winter 63 → 78 mm; global scores flat | Reverted: too small |
| Per-cell eddy mixing (multigrid solver change) | Under 2 mm change; coastal and offshore columns hold the same water | Reverted: no moisture to mix |
| Tuner on combined PASTA exact (10 keys, 75 evaluations) | 43.91 → 44.17%; best trial 44.31% | Not applied: PASTA flat in these parameters |
| Tuner on the rain-swap score (8 rain keys, 58 evaluations) | 61.34 → 61.61%; best trial 61.66% (bar 63.3%) | Not applied: rain parameters can't fix rain |
| Storm-front baseline scaled by seasonal storm strength | Summer 35–45° 1.47 → 1.39, 45–60° 1.27 → 1.22 (bar −0.1); PASTA flat | Reverted |
| Storm mixing length `RAIN_EDDY_LENGTH_KM` 900 → 600 | PASTA +0.5, desert rain 232 → 201 mm, but Köppen −3.3 and 25–45° winter 0.82 → 0.61 | Refused by the guards |

## Hypotheses tested without a model change

| Hypothesis | Test | Verdict |
|---|---|---|
| Winter rain is frontal, driven by local temperature contrast | Observed ÷ model winter rain at 25–45°, binned by column humidity and smoothed temperature gradient | Half right: the model under-rains 1.5–2.5× at humidity 0.40–0.55, but not as a function of the gradient (correlation 0.09) |
| The minimum eddy mixing leaks moisture into deserts | Desert moisture budget; `RAIN_EDDY_DIFF` 0 and ¼ | Wrong term: mixing imports 78% of desert rain, but most of it is the storm part; rain-swap PASTA unchanged |
| Land recycling is too strong | Passive tracer of land evaporation through the converged rain operator (self-check exact) | Ruled out: 34.7% of land rain recycled vs ≈ 40% observed (van der Ent et al. 2010); deserts 35% |
| Moist convergence depth sets the summer excess | `RAIN_WIND_DIV_MOIST` 0.6 → 0.4 | Inert: identical results |
| Sea evaporation sets the summer excess | `RAIN_EVAP_COEFF` 1.3e-3 → 1.0e-3 | Not seasonal: every band scales down 15–20% |
| Afternoon land convection sets the summer excess | `RAIN_LAND_CONVECTION` 0 | Partial: 25–45° summer about 1.4 → 1.3 |
| The 10–25° dry season costs its PASTA points | Storm mixing, tropical disturbances, land convection, storm lift and minimum mixing each switched off | Ruled out: 10–25° rain loss stays at 12.5–12.8 points in every case |

Other measured signals:

- Winter under-rain at 25–60° grows with the model's stability (correlation +0.18) and is worst where the rain-rate multiplier is smallest; removing the stability penalty entirely makes 10–25° winter 2.1× too wet, so it needs to depend on regime rather than just be weaker.
- Summer over-rain does not track stability or the rain-rate multiplier; it is worst at high column humidity.
- The 60–90° summer excess (1.9×) is untouched by every term tested, but costs only 0.2 PASTA points.

## Open leads

- **Tropical rain band and monsoon placement** (Sahel too dry, Arabia too wet, Mexico too dry, SE Asia too wet): about 3–4 points over Africa and Arabia. The circulation stage puts the tropical trough at each longitude's warmest latitude; check where the July–September peak rain sits per longitude against observed and against the trough before changing anything. This is a circulation-stage change and needs a plan.
- **The yardstick:** many PASTA misses are adjacent classes (tropical forest vs moist savanna). A near-match or graded score would show how much of the 56% miss is close.
- **Mean temperature** (24 points): mostly high-latitude winters too mild (continental temperate read as oceanic, boreal as temperate); not yet investigated.

## Sea-ice extent on Earth

The Earth comparison reports 12 monthly extents per hemisphere using the full area of each ocean mesh region at or above 15% ice concentration. Compare those midmonth samples with the 1981–2010 observed monthly averages in tables 5 and 11 of the [NSIDC Sea Ice Index analysis](https://nsidc.org/sites/default/files/nsidc-special-report-19.pdf). NSIDC averages daily extents over the month. This comparison measures hemispheric extent and seasonal timing.

On the original Earth run, mean monthly extent error was 3.39 million km² in the Arctic and 4.72 million km² in the Antarctic. The northern pack reached zero in October, when the climatology had 8.35 million km². The modeled sea-level temperature over ocean north of 85°N reached 6.79 °C in August and was still 2.58 °C in October. Turning off degree-day growth changed either winter peak by at most 0.20 million km² and reduced Antarctic January extent from 16.01 million km² to zero.

A 35 m global mixed layer, down from 50 m, increased land temperature error and ice extent error in both hemispheres. Feeding 35% of the degree-day ice into the energy balance as a minimum concentration also increased both ice errors. Moving the new-ice ramp 1.8 °C colder in both the energy balance and the monthly ice field reduced extent error in both hemispheres, with about 0.39 mm/month more land rain error.

The retained settings change the monthly concentration used by the ocean and rain stages. The new-ice ramp shifts 1.8 °C colder than the fitted atmospheric ice-albedo ramp. In the degree-day calculation, growth starts below −0.8 °C on the model's temperature proxy, and melt slows with thickness. The reduction is 35% at 1.5 m, about the middle of the first-year thickness range in the existing growth prior. The ocean-temperature smoothing width is 500 km, selected from the Earth comparisons. The 700 km finalist scored better on ice and raised annual land rain error from 409.0 to 409.5 mm/year.

| Earth comparison | Original settings | Retained settings | Observed extent |
| --- | ---: | ---: | ---: |
| Arctic monthly extent MAE (million km²) | 3.39 | 2.63 | |
| Antarctic monthly extent MAE (million km²) | 4.72 | 3.53 | |
| Arctic October extent (million km²) | 0.00 | 2.44 | 8.35 |
| Antarctic September extent (million km²) | 25.20 | 19.79 | 18.49 |
| Antarctic February extent (million km²) | 9.40 | 11.43 | 3.07 |
| Land temperature MAE (°C, monthly / annual) | 3.437 / 2.593 | 3.438 / 2.594 | |
| Land rain MAE (mm, monthly / annual) | 45.3 / 409.0 | 45.3 / 409.0 | |
| Köppen / PASTA exact match (%) | 47.7 / 43.9 | 47.7 / 43.9 | |

To reproduce the original settings, run `earth-climatev2-compare.diagnostic.smoke.test.ts` with `CLIMATE_PARAMS` set to `{"TEMP_SEA_ICE_SPREAD_KM":700,"TEMP_SEA_ICE_FREEZE_C":0,"TEMP_SEA_ICE_EDGE_SHIFT_C":0,"TEMP_SEA_ICE_MELT_SHIELD":0}`.

## Ocean winds on Earth (2026-12-04)

Local weather's hourly ocean winds against NCEP/NCAR monthly mean 10 m vectors on the Earth import (800 ocean cells × 100 instants; about 30 s, most of it the import):

- **Monthly means are fine:** 4.18 m/s area-weighted against 4.22 observed. Substituting the observed means under the same anomalies barely moved the hourly mean (5.94 → 5.84 m/s), so the shortfall was the hourly anomaly spread (`stats/weather/ocean-wind-compare-2026-12-04.json`).
- **Fix:** the [storm table](local-weather.md#storm-table) replaced the fixed `sin²(2φ)` term. The hourly ocean mean is now 7.4 m/s (trades 7.1–7.3, 45–60°N 8.2, equatorial unchanged at 6.2–6.4), and calm hours went from 8–24% to 2–13% (`stats/weather/ocean-wind-storms-2026-12-04.json`). Real open-ocean scalar means are about 7–7.5 m/s globally; comparing against an observed scalar-speed raster (NCEP `wspd.mon.ltm`) is not done yet.
- **Open:** the climate model's Southern Ocean monthly vectors are 36–38% of observed at 60–90°S, a mean-wind problem in `src/model/climate/weather/wind`. Subtropical 30°S stays high (9.5 m/s) because its monthly vectors are 1.35× observed.

## Tools

| Diagnostic (`src/test/earth/`) | What it measures | Run time |
|---|---|---|
| `climatev2-pasta-misses.diagnostic.smoke.test.ts` | PASTA swaps, points lost per band, 10–25° miss pairs and regions | ≈ 45 s |
| `climatev2-rain-residuals.diagnostic.smoke.test.ts` | Model ÷ observed land rain by season, band, coast exposure; winter error against rain-stage inputs | ≈ 40 s |
| `climatev2-rain-hypotheses.diagnostic.smoke.test.ts` | Winter rain by humidity × gradient, stability and rate; desert and 10–25° dry-season moisture budgets | ≈ 40 s |
| `climatev2-rain-recycling.diagnostic.smoke.test.ts` | Land-evaporation tracer: recycled share by band and season | ≈ 40 s |
| `climatev2-se-coast-rain.diagnostic.smoke.test.ts`, `climatev2-se-coast-winds.diagnostic.smoke.test.ts` | SE-coast rain and winter winds by pressure term | ≈ 1 min each |
| `climatev2-tune.diagnostic.smoke.test.ts` | Coordinate-descent tuner (after the vendor's `coupled-check.mjs --tune`) | ≈ 8–12 s per evaluation |

All take parameter overrides through `CLIMATE_PARAMS` (JSON), except the tuner, which uses `TUNE_OBJECTIVE` (`pasta`, `dtr`, `rain`), `TUNE_KEYS`, `TUNE_ROUNDS` and `TUNE_STEP`. The tuner guards PASTA, Köppen, rain and temperature error, the 25–45° winter rain ratio and a generated planet's aridity and rain, and pulls each key toward its literature prior. The whole-Earth scores come from `earth-climatev2-compare.diagnostic.smoke.test.ts` (≈ 40 s).

## Working rules that came out of this

- Measure before building: a model change needs a diagnostic showing the targeted error costs points.
- Set a pass bar before each attempt, and revert if it is missed.
- Score globally from the start; five-box regional checks repeatedly misled.
- Use the tuner, with a per-input swap objective, to answer whether existing parameters can fix an error before writing new physics.
