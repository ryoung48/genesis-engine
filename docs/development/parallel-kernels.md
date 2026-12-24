# Parallel kernels

`PARALLEL` (`src/model/shared/parallel`) splits independent calculations across helper workers. A call is synchronous: the caller computes one chunk, waits for the helpers, and only then continues. Kernels read shared inputs and write separate outputs, so the split must not change results. A kernel that fails, or helpers that take longer than 30 s, fail the run. Warm kernels finish well below that limit at the supported generation sizes.

## Where helpers run

- **Node:** up to seven worker threads, one fewer than the available cores. `GENESIS_WORKERS` overrides the count and `0` disables them.
- **Browser:** up to four helpers owned by the generation worker, capped at one fewer than `navigator.hardwareConcurrency`. Four lets monthly climate work use more lanes than the three harmonic solves, while bounding the number of JavaScript runtimes. The generation worker registers their factory in `genesis.worker.ts`. Helpers need a cross-origin-isolated page, because inputs are passed through `SharedArrayBuffer`. Without isolation every kernel runs serially.

The Vite development and preview servers send the isolation headers. The prepared [Cloudflare hosting configuration](cloudflare-hosting.md) supplies the same headers through `public/_headers`. GitHub Pages does not set them; preparing the Cloudflare configuration does not change the existing deployed site. Terrain processing overlap ([terrain generation](terrain-generation.md)) uses ordinary worker messages and does not need isolation.

## Browser lifecycle

Browser helpers cannot load while the generation worker is inside a long synchronous computation. Procedural generation therefore starts the pool at the beginning, then awaits its readiness after the terrain helper finishes, before climate starts. Readiness is a message round trip with each helper. Kernels reached before the pool is ready run serially. Generation disposes the pool when it finishes or fails. Heightmap import never yields during its computation, so it runs serially and disposes any pool it started.

Once ready, the pool also serves the existing hydrology, Pasta, Köppen, diurnal-range and surface-flow kernels.

## Migration and farming

The `Post: migration` stage runs three more kinds of independent work in the pool. Each gives the same result on any number of threads.

- **Desolate crossings:** one item per province that touches desolate land. The number of crossings is not known in advance, so threads append records to one shared buffer. If the buffer is too small, the batch runs again at the size it asked for.
- **Livestock routes:** one item per coastal province, each writing its own row of nearest shores.
- **Tech-year searches:** four items per distinct farming-age level, for `TECH_START.targetYears` (the crossing gates, then the livestock voyage knots) and for the single level of `TECH_START.startYear`. A level's scan checks every 50th year for the first at its target. Each item scans every fourth of those years and refines its own first hit, and the earliest of the four is the level's year.

## Temperature harmonics

Each energy-balance iteration solves the annual mean and the first two seasonal harmonics. The three solves are independent, so `src/model/climatev2/harmonics` runs them as one batch. Each thread keeps its own solver and scratch buffers. All three finish before the next iteration. Temperature, circulation and ocean feedback rounds remain sequential, and so does the ocean's gyre solve.

## Temperature forcing and sea ice

Each forcing sweep reads, per cell and sample time, what the air absorbs and the heat lost to space. `TEMPERATURE_KERNELS.forcingTables` in the vendor implementation fills both tables across cells before the sweep, which then runs serially. `TEMPERATURE_KERNELS.seaMonths` averages each month's sea temperature for the sea-ice cycle, one item per month.

## Clouds and cell outputs

`CLIMATEV2_CLOUDS.estimate` and `CLIMATEV2_OUTPUTS.sampleCells`, which maps grid fields to terrain cells, both run one item per month.

## Temperature output

`src/model/climatev2/air-masses` batches the independent monthly air-mass solves after the final output harmonics and lapse rates are fixed. The standard twelve month times plus any additional anchor times are computed once, and surface-temperature and lazy drawing/ice outputs reuse them. Each thread owns its solver and scratch buffers; the result arrays have disjoint monthly slices. The six-cycle limit and residual tolerance remain unchanged.

The daily-cycle calculation splits the per-cell tile responses, ranges and heating across helpers using `DIURNAL_KERNELS.tiles` in the vendor implementation. Shared inputs include tile properties and the solved harmonics; each cell writes only its own output locations. The seasonal free-air solves remain in their original order, including their prior-solution initialization. Each batch joins before those arrays are reused for the next season.

Item batches divide their ranges proportionally, so partitions differ by at most one item and every participating thread has work. This matters for twelve months over five lanes: ceiling-sized chunks previously left one lane empty. Detailed local browser measurements and exact-output checks are in [surface generation performance](planet-generation-performance.md).

## Background stages

`PARALLEL.spawn` starts a whole stage on an idle helper and returns at once; `PARALLEL.join` blocks until it finishes. The helper cannot message the generation thread while that thread computes, so it writes its result through `src/model/shared/parallel/codec` into a growable `SharedArrayBuffer` (1 GiB reserved address space, committed only as written), and `join` copies it back into ordinary memory. Inputs are structured-cloned at `spawn`, so later changes to them on the generation thread cannot reach the stage; inputs must contain no functions. Without a free helper, or without a pool, `spawn` runs the stage immediately and `join` returns its result.

A spawned job occupies one helper until joined, and item batches skip occupied helpers. The post-elevation pipeline spawns `post-elevation/off-path` once groundwater is done: hazards, deposits, shoreline, seabed, karst and caves, cyclones and tornadoes. None of their outputs feed provinces, migration or population, so they run behind migration and are joined just before the pipeline returns. Tidal range is spawned the same way as soon as the final landmarks exist and joined before the rocks and soil stage; its duration is hidden behind pasta, vegetation, topography and Köppen. Inside the helper, deposits runs serially because helpers have no pool of their own. The timing tree lists them under "Post: background stages", whose own duration is only the time spent waiting at the join; its children are the helper's measurements and overlap migration.
