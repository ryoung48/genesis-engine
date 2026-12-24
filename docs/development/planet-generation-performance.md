# Surface generation performance

## Review workload

Measured on 2026-12-01 with the current working tree, default world settings, 204,000 terrain cells, seeds 14963991 and 42, and `GENESIS_WORKERS=0`. Each implementation generated both seeds sequentially in a fresh Vitest process. Headless terrain preparation is sequential; browser terrain preparation overlaps tectonic records and terrain processing. These measurements do not include browser geometry, serialization, rendering, or history initialization.

The pipeline builds the sphere, projects coarse plates, derives collisions and elevation, processes terrain and tectonic records, stamps volcanoes and impacts, and applies sea level. The shared post-elevation pipeline then computes climate, drainage, surface geology, shores, groundwater, deposits, provinces and initial settlement. Society and infrastructure finish generation. The [timing tree](generation-timing.md) records the stage boundaries.

## Bottlenecks

| Stage | Seed 14963991 baseline | Seed 42 baseline |
| --- | ---: | ---: |
| Climate | 10.434 s | 8.973 s |
| Migration and farming | 3.181 s | 2.744 s |
| Terrain preparation | 2.507 s | 1.842 s |
| Nation generation | 1.480 s | 1.631 s |
| Deposits | 1.442 s | 1.250 s |
| Shore exposure | 0.924 s | 0.826 s |

Climate accounts for about 35% of the measured total. Its temperature passes, ocean feedback and rain all contribute: harmonic solves alone are a minority of climate time. A Node inspector profile also identified forcing, Gaussian smoothing, daily temperature ranges, wave-fetch tracing, farming-age searches and terrain noise as substantial CPU consumers. Function samples and nested stage durations measure different things and should not be added together.

Migration/farming overlaps ongoing changes in the working tree, so this optimization leaves it untouched. Terrain processing already overlaps tectonic preparation in browser generation. Further work should profile those paths in their actual worker configuration before adding concurrency or changing simulation resolution.

## Initial serial optimizations

- Reuse the twelve annual sine/cosine samples in snow cover and forcing, and compute sea-ice cycle trigonometry outside cell loops.
- Compute latitude weights once per forcing row.
- Cache sunlight and surface-temperature samples within one temperature-stage result. Ice and drawing outputs reuse the same immutable post-solve fields. Each new temperature stage owns fresh caches.
- Unroll the existing four-harmonic daily-range sum while preserving its addition order.

Equations, iteration counts, grid resolution and random-number consumption are unchanged. The output caches trade memory for repeated calculation: the standard twelve monthly sample times require about 17.8 MiB of additional Float64 arrays at the 360 × 180 temperature grid. Other anchor configurations can retain more sample times. Cache lifetime follows the temperature-stage result, including its lazy ice/drawing getters; there is no global output cache.

## Results and limits

| Measurement | Seed 14963991 before → after | Seed 42 before → after |
| --- | ---: | ---: |
| Climate | 10.434 → 10.110 s (−3.1%) | 8.973 → 8.455 s (−5.8%) |
| Temperature with clouds | 2.744 → 2.492 s (−9.2%) | 2.419 → 2.150 s (−11.1%) |
| Complete generation | 29.792 → 30.844 s (+3.5%) | 25.654 → 25.354 s (−1.2%) |

These are single before/after samples per seed on a shared machine, not statistical confidence bounds. Unchanged stages varied: migration/farming increased by roughly 0.98 s on the first seed. The evidence supports a faster temperature path, but does not establish an overall generation speedup. Browser latency and peak memory were not measured.

The saved measurements are in `stats/planet-generation-performance.json`. All eight recorded full-world array hashes matched exactly for both seeds: elevation, land mask, annual temperature, annual rainfall, river flow, topography, province assignment and population. A separate differential check compared all exposed non-timing temperature outputs, including lazy ice and drawing fields, against the original implementation on cold and warm starts for Earth days, long days with high tilt and pressure, and solar lock. Those original results seed `src/test/earth/temperature-output.smoke.test.ts`; it also checks that a warm stage does not mutate its predecessor.

All 16 targeted tests passed: the temperature-output test, `src/test/earth/climate-model-selection.smoke.test.ts`, `src/test/earth/sea-ice-patches.smoke.test.ts`, `src/test/climate-harmonics.smoke.test.ts`, and `src/test/generation-timing.smoke.test.ts`. Biome on the new TypeScript test and `pnpm typecheck` also passed.

## Browser parallelism

The follow-up runs used local Microsoft Edge with actual dedicated Web Workers and shared memory. The default world still has 204,000 cells. Generation time is the asynchronous generation API's elapsed time after the parent worker loads; it includes terrain/helper startup but excludes rendering, serialization and history initialization. The benchmark toggled only the new air-mass and daily-tile batches; existing harmonic, migration and classification parallelism stayed enabled in both variants.

The independent monthly air-mass solves and per-cell daily temperature ranges now run through the [existing pool](parallel-kernels.md). Browser helpers increased from two to four, with the hardware-concurrency cap retained. Proportional item partitioning keeps all five lanes busy for twelve-month batches. Seasonal day-cycle solves retain their existing sequence and warm starts.

Two-helper runs preserved all sixteen output hashes for seeds 14963991 and 42 and reduced climate time by 3.4% and 5.7%, but complete generation was 3.0% and 1.0% slower. That prompted a four-helper comparison rather than treating worker dispatch alone as a speedup.

The four-helper paired run, seed 14963991:

| Measurement | New batches disabled | New batches enabled | Change |
| --- | ---: | ---: | ---: |
| Generation | 22.731 s | 20.373 s | −10.4% |
| Climate | 9.059 s | 7.368 s | −18.7% |
| Temperature with clouds | 2.306 s | 1.686 s | −26.9% |

Both variants used four helpers. The worker instrumentation recorded eight air-mass helper dispatches and twenty-four daily-tile helper dispatches when enabled, and none of those dispatches when disabled. All sixteen array hashes matched exactly: elevation, land, annual/monthly temperature and rain, both monthly wind components, clouds, ice, river flow, topography, Pasta climate, province assignment, population and deposits.

A compiled production build was then served locally through Vite preview and exercised in Edge. It generated the same seed in 21.611 s with four helpers, the same sixteen hashes, both isolation headers, and no reported browser errors. These are single shared-machine samples per configuration, with reversed execution order for the second two-helper seed; the percentages are observed results, not confidence bounds or promises across hardware. Peak memory and other browsers were not measured. The additional helpers own JavaScript modules and solver scratch; large batch inputs and outputs use shared backing rather than per-helper copies.

Evidence, including dispatch counts, headers, hashes and nested timings, is saved in `stats/planet-generation-parallelism.json`. The final four-helper regression run passed all 22 tests across the existing climate/timing checks, `src/test/browser-parallel.smoke.test.ts` and `src/test/earth/air-masses.smoke.test.ts`. The latter checks uneven thirteen-item partitioning against the serial kernel and verifies that input harmonics are unchanged.

## Repeated work and further kernels

Measured on 2026-12-24 in Node 22 on a four-core 2.8 GHz cloud machine with three helpers, default settings and 204,000 cells. Each of the seeds 14963991, 20251107 and 77031 ran three times in one process per variant. Times include history initialization and exclude the browser's geometry, rendering and page load.

| Measurement, median of nine runs | Before | After |
| --- | ---: | ---: |
| Generation and history start | 28.2 s | 23.9 s |
| Climate | 10.6 s | 8.6 s |
| Nations | 1.5 s | 1.0 s |
| History start | 1.0 s | 0.5 s |

The machine's speed drifted by 10–15% between runs, so stages that did not change also moved. Climate's share is the least certain: its changed stages account for about 1 s.

- **Climate:** forcing tables, sea-ice months, cloud months and cell sampling run over [the pool](parallel-kernels.md). The Gaussian smoothing pass along a row works on four cells at a time and keeps each cell's addition order.
- **Nations:** `partitionRealms` keeps its title groups between cuts and rebuilds only those a cut touches.
- **Roads:** the history [continues generation's network](../terrestrial/mechanics/road-network.md) instead of building it again.
- **Repeated or unused work:** coast and ocean distances are computed once, after lakes. Evaporation, temperature extremes and hydrology no longer repeat after lakes, except hydrology in heightmap imports without real rivers, where the lakes change the mask it reads.
- **Years:** the start-year scan runs over the pool, and `yearAtSpreadProgress` finds its interval with Newton's method before the last 18 halvings.
- **Religions:** each source search stops at its reach instead of filling arrays for the whole world.

Every world field and the initialized history state matched bit for bit: the three seeds above and seed 42 at the default size, 60,000 and 500,000 cells, no helpers, eight other tech levels, two tide-locked worlds, and four heightmap imports of Earth (all observed data, rivers and lakes only, elevation only, tide-locked). Driving `genesis.worker.ts` itself, including the buffer transfer, also matched through 25 simulated years at the default size. Two things were left out of the comparison: stage timings, and `distFields.distCoastLand`, which nothing reads after elevation.

No browser was measured. Without helpers the changes were not slower: 23.8 and 18.6 s before, 19.8 and 17.9 s after, at 60,000 cells.
