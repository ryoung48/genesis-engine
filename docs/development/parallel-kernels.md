# Parallel kernels

`PARALLEL` (`src/model/shared/parallel`) splits independent calculations across helper workers. A call is synchronous: the caller computes one chunk, waits for the helpers, and only then continues. Kernels read shared inputs and write separate outputs, so the split must not change results. A kernel that fails, or helpers that take longer than 30 s, fail the run. Warm kernels finish well below that limit at the supported generation sizes.

## Where helpers run

- **Node:** up to seven worker threads, one fewer than the available cores. `GENESIS_WORKERS` overrides the count and `0` disables them.
- **Browser:** up to two helpers owned by the generation worker, which registers their factory in `genesis.worker.ts`. They need a cross-origin-isolated page, because inputs are passed through `SharedArrayBuffer`. Without isolation every kernel runs serially.

The Vite development and preview servers send the isolation headers. The GitHub Pages deployment does not set them, so the deployed site currently runs these kernels serially. Terrain processing overlap ([terrain generation](terrain-generation.md)) uses ordinary worker messages and does not need isolation.

## Browser lifecycle

Browser helpers cannot load while the generation worker is inside a long synchronous computation. Procedural generation therefore starts the pool at the beginning, then awaits its readiness after the terrain helper finishes, before climate starts. Readiness is a message round trip with each helper. Kernels reached before the pool is ready run serially. Generation disposes the pool when it finishes or fails. Heightmap import never yields during its computation, so it runs serially and disposes any pool it started.

Once ready, the pool also serves the existing hydrology, Pasta, Köppen, diurnal-range and surface-flow kernels.

## Temperature harmonics

Each energy-balance iteration solves the annual mean and the first two seasonal harmonics. The three solves are independent, so `src/model/climatev2/harmonics` runs them as one batch. Each thread keeps its own solver and scratch buffers. All three finish before the next iteration. Temperature, circulation and ocean feedback rounds remain sequential, and so does the ocean's gyre solve.
