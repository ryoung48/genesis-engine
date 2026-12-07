# Consistent worlds across leading tech levels: a dated province tree (:history)

Status: proposed. This document plans the implementation; it does not change simulation behavior. It replaces an earlier draft built on a chain of re-run placements (option B below); the measurements in this plan are why it changed.

## Objective

**Problem.** A procedural world is generated at one leading TL (`params.targetTechLevel`), and its political layer is drawn afresh at that TL:

- nations come from `NATIONS.computeNations` (`src/model/history/sim/derive/index.ts`), using the realm-size profile for the TL's reference year;
- state-held land comes from `MIGRATION.heldCore` at the planet's start year (`src/model/pipelines/post-elevation/index.ts`);
- governments and colonies are drawn from the leading-TL tables (`src/model/pipelines/generate-world/index.ts`, urbanization block).

Two worlds with the same seed at TL 3.10 and TL 3.20 therefore share terrain, migration, farming, cultures and religions, but their capitals, borders, nation indices, name seeds and governments are unrelated. The history engine (`src/model/history/sim/engine`) is outdated and not tuned, and a fine-grained run is not wanted for this.

Layers that read dated fields are already consistent across TLs: settlement is `arrivalYear[p] ≤ startYear`, farming way of life is a function of the year, and province TL is a function of development and leading TL. The political layer is the one that is not.

**Intended outcome.** For a fixed seed, the political map at any leading TL is a reading of one structure: a hierarchy of provinces built once per seed, in which each node is alive during dated intervals. Specifically:

- **At anchor TLs**, the realm-size distribution matches the existing Earth calibration at least as well as today's placement does. The anchors are `SIZE_ANCHORS` in `src/model/society/tech-level/index.ts`.
- **Across anchors**, a polity keeps its identity (capital, name, colour) whenever its seat province stays a seat.
- **Between anchors**, the map changes only through dated unifications, dissolutions and statehood gains. Each province changes owner at most once per interval, and realms stay connected.
- **Changing the TL of an existing world** does not regenerate terrain or the environment.

**Scope.** Procedural worlds only, covering:

- nations, state-held land, governments, colonizers and religion types;
- the province fields that read them: province TL, urbanization and routes.

**Constraints.**

- Keep today's calibration targets: the land-share profile `TECH_LEVEL.sizePlan` and the realm count from `DISTRIBUTION_PROJECTION`.
- Every snapshot must be deterministic in (seed, TL), whatever was requested before.
- Follow the module conventions in `AGENTS.md`.

**Explicit exclusions.**

- Earth imports. Their political layer comes from `src/model/history/record`.
- Retuning or replacing the history engine. It still starts from the snapshot through `SIM_ENGINE.initHistory`, unchanged.
- Leading TLs below `FIRST_NATION_LEVEL` (0.84). There are no nations there, and current behavior is kept.
- Organizations. `shatter-patchwork` has no caller today, so procedural worlds have none.
- De jure titles (`DEJURE.build`). They keep their current per-snapshot build from that snapshot's state-held land, so title persistence is not a goal.
- A timeline UI beyond reusing the existing TL slider.
- Cultures, heritages and religions. They already cover every habitable province independently of TL; only religion types read the TL.

### Design alternatives and the measurement that decided between them

**The options.**

- **A, dated tree (chosen).** Build one hierarchy of provinces per seed. At each anchor, choose which nodes are alive (a "cut" of the tree) so that the realm-size targets are met. Between anchors, move from one cut to the next through dated merges and dissolutions.
- **B, keyframe chain.** Re-run today's placement at every anchor, biased toward the previous anchor's capitals. Match nations across anchors into lineages by capital or majority overlap, then interpolate borders between the two placements.
- **C, history engine.** Rejected up front: it is untuned and too slow to scrub.

**Measurement.** Default world (seed 14963991, `DEFAULT_WORLD_PARAMS`, 11,562 habitable provinces, mean 12,433 km² each), generated at each anchor TL from 1.472 to 7.8, run in this container (4 cores), 2026-12-07.

- **Tree.** Built once with the de jure clustering rule over all habitable land, using the levels in DP1.
- **Fit.** Each anchor's cut is fitted by simulated annealing, warm-started from the previous anchor's cut, with λ = 0.25, μ = 0.25 and connected nodes only (all defined in DP3).
- **State-held land.** Taken from today's per-TL statehood masks.
- **"Today".** The nations of the world generated at that TL.
- **Error.** Total-variation distance, in percentage points, between realm land shares per `sizePlan` bucket and the target shares. Realm size is counted in 10,000 km² units.
- **Retention.** Share of land state-held at both of two consecutive anchors whose polity carries on. For today this uses the best one-to-one overlap matching, an upper bound on what independent placements allow; for the tree it uses node identity.

| Anchor TL | Target realm count | Today: error (pp) | Today: realms | Today: retention | Tree: error (pp) | Tree: realms | Tree: retention |
|---|---|---|---|---|---|---|---|
| 2.5 | 451 | 3.9 | 353 | 84 %* | 0.7 | 451 | 100 %* |
| 2.855 | 447 | 5.4 | 337 | 46 % | 2.4 | 447 | 66 % |
| 3.15 | 539 | 20.2 | 398 | 40 % | 8.7 | 539 | 81 % |
| 3.296 | 579 | 4.6 | 430 | 44 % | 4.9 | 573 | 91 % |
| 4.1 | 702 | 4.3 | 568 | 49 % | 3.0 | 702 | 85 % |
| 4.404 | 620 | 2.3 | 459 | 44 % | 0.6 | 620 | 73 % |
| 4.662 | 540 | 1.6 | 416 | 51 % | 0.3 | 540 | 79 % |
| 6.19 | 265 | 9.0 | 265 | 39 % | 3.9 | 265 | 86 % |
| 7.8 | 230 | 1.0 | 182 | 38 % | 6.8 | 230 | 95 % |

\* From TL 1.472, which has only 20 state-held provinces.

**Variants that were rejected:**

- **Unconstrained nodes** (no connectivity rule, no count term). Lower error, but up to 6.7 % of state-held land sat in disconnected realms, and realm counts were 2–62 % above target.
- **Count weight μ = 1.** Error rose to 0.4–14.0 pp and retention fell to 63–100 %.
- **Churn weight λ = 1** (first run, without the count term). Retention rose to 87–100 %, but error rose to 0.4–17.4 pp.
- **A near-binary tree** (each level doubling the target size). It fitted well when every anchor was fitted from scratch. It failed to follow from one anchor to the next, with errors of 12–72 pp from TL 4.1 on, because building large realms from small ones needs too many single merges for the annealing schedule.

**Today's per-TL stage timings in the same run:**

- **Society** stage: 0.06–2.6 s per world, almost all of it the `nations` placement step.
- **Infrastructure** stage: 0.07–0.8 s, mostly routes.
- **Whole generation:** 13–16 s.
- **Tree:** built in 37 ms; each anchor fit took 120–175 ms.

**Why A beats B for this objective.**

1. **Consistency is structural in A.** A polity's identity is its seat province, and every change between any two TLs is a merge or a dissolution of fixed tree nodes. In B, identity between distant TLs rests on a chain of overlap matches. Even with perfect matching of independent placements, retention is 38–51 %; B's capital bias would raise that by an unmeasured amount. A measured 66–100 %.
2. **The worlds between anchors are valid in A.** Every intermediate map is a cut of connected nodes: no exclaves, and no half-blended partitions. B's intermediates are a blend of two unrelated placements, in which shrinking polities can split apart.
3. **Calibration does not suffer.** A beat today's error at 7 of 9 anchors. It was equal within 0.3 pp at 3.296 and worse only at 7.8 (6.8 vs 1.0 pp; see the risks). A also hits the projected realm count exactly, where today's placement falls 19–26 % short at most anchors. B would keep today's error at best.
4. **A is cheaper.** B runs placement at every anchor up to the requested TL: up to 10 × (0.6–2.6 s) extra per generation at high TLs, against today's 13–16 s total. A builds the tree once (37 ms) and fits each anchor in about 0.15 s, and replaces the per-TL placement step.

**What A gives up.**

- **Borders move only along tree lines.** A province never passes between two polities that are not nested. Contested frontiers are represented only as dissolution followed by re-unification under a different ancestor.
- **The 7.8 anchor fits worse than today.**
- **One seed.** The comparison was measured on a single world.

## FRs (Functional Requirements)

- **FR1 Anchor fidelity.** At each anchor TL:
  - **FR1.1** the tree offers connected nodes across every realm-size bucket's range;
  - **FR1.2** state-held land has the calibrated size (`round(stateHeld × settled)`) and contains the previous anchor's state-held land;
  - **FR1.3** realm land shares and realm count match the calibration targets at least as well as today's placement.
- **FR2 Cross-anchor identity.** Between consecutive anchors, a polity whose seat province is still a seat keeps its identity (capital, name seed, colour). Land retention is at least today's best-matched retention.
- **FR3 Between-anchor continuity.** For any TL inside an interval:
  - each province's owner, and each polity attribute, is either the lower anchor's value or the upper anchor's value;
  - each changes at most once in the interval;
  - every realm's state-held land is connected.
- **FR4 Fast TL change.** Changing only the leading TL of an existing world produces the snapshot without rerunning terrain or the shared environment stages.
- **FR5 Determinism.** For a given (seed, TL), the snapshot is identical in every field, whatever TLs were requested earlier in the same worker session.

## DPs (Design Parameters)

### DP1 Province tree (→ FR1.1)

Built once per world over all habitable provinces; it does not depend on the TL.

**Clustering rule.** The tree reuses the de jure clustering rule unchanged (`clusterUnits` in `src/model/society/dejure/index.ts`):

- seats are units ranked by `DEJURE.seatScore` (habitability, water access);
- each group grows breadth-first to its target size, capped at its maximum;
- undersized groups merge into their smallest neighbour.

**Levels**, as `[target, min, max]` in provinces: `[4, 2, 7]`, `[16, 8, 39]`, `[90, 40, 179]`, `[400, 180, 1600]`, `[1600, 800, 6400]`, `[6400, 3200, ∞]`.

- **The first three** are today's `DEJURE` tiers: `TARGET_SIZE` 4 / 16 / 90 with min/max from `TITLES.minSizeForTier`.
- **The upper three** extend the same roughly ×4 progression past the largest calibrated realms. The 101+ bucket reaches 648 units at 4.662 (`LARGEST_BUCKET_UPPER`), so nodes must exceed it.
- **This is the configuration measured above.** It fitted the size buckets to within 0.3–8.7 pp at 8 of 9 anchors.

**Collapse and seats.** A group with a single child is the child itself, not a new node. A node's seat is the seat of its highest-scoring child. The seat therefore descends to one province through every level, so a county, the duchy around it and the kingdom around that share one seat.

### DP2 Anchor keyframes (→ FR1.2, FR2)

**Anchor years.** `t_k = TECH_START.startYear({ leaderLevel: SIZE_ANCHORS[k], … })` on the internal timeline, the existing solver. A requested TL maps to `t` the same way. Only anchors up to the first one at or above the requested TL are built: the default TL 3.15 builds 5 of the 11.

**Nested statehood.** `MIGRATION.heldCore` gains `required: Uint8Array`, the previous anchor's state-held mask; it is all zeros at k = 0.

- Required provinces are claimed first. Growth then continues to the anchor's count exactly as now.
- `STATE_HELD` is non-decreasing in TL and settled land (`arrivalYear ≤ t`) is non-decreasing in year, so the count never falls below the required size.
- The build asserts this and throws if it is violated.

**Attributes at each anchor.** Once the cut is fitted (DP3), the anchor runs the existing steps on the cut, treated as a nation partition:

- `SETTLE_POLITICS.develop` for province TL;
- `SETTLE_POLITICS.govern`: `GOVERNMENT.settle`, `COLONIAL.assignColonialRelations`, `GOVERNMENT.fix`;
- religion types.

The results are stored per seat. The government and colonial tables keep supplying their leading-TL shares; only the realms they assign to come from the cut.

### DP3 Cut fit (→ FR1.3, FR2)

A cut is a set of tree nodes that covers every habitable province exactly once. A node's realm is its state-held provinces at the anchor.

**Eligibility.** A node may be alive only if its state-held part is connected over province adjacency. Single provinces are always eligible.

**Objective, minimized:**

`TV(realm land shares, sizePlan shares) + μ · |realms − n*| / n* + λ · (1 − retained land / land state-held at both anchors)`

- `n*` is `DISTRIBUTION_PROJECTION.projectComponent(...).sizes.length` for the anchor's reference year, the same count today's placement targets.
- **λ = 0.25 and μ = 0.25**, the measured operating point:
  - μ = 0 left counts 2–62 % above target;
  - μ = 1 raised error to up to 14 pp;
  - λ = 1 raised error to up to 17 pp;
  - λ = 0.25 with μ = 0.25 met the count exactly (within 1 % at 3.296) and held 66–100 % retention.

**Search.** Simulated annealing (Kirkpatrick, Gelatt and Vecchi 1983) over two moves:

- **split:** replace an alive node by its children;
- **merge:** replace a complete set of alive siblings by their eligible parent.

**Search parameters.**

- **Start.** Warm start from the previous anchor's cut; at the first anchor, from the roots.
- **Repair.** Any start node that is ineligible is replaced by its children, recursively.
- **Run length.** `FIT_ITERATIONS = 400,000`, with temperature falling geometrically from `FIT_T0 = 0.02` to `FIT_T1 = 1e-5`. These are the measured settings: they converged in 120–175 ms per anchor. The starting temperature is about 1 pp of error, the size of a typical single-move change.

**Randomness.** The annealing RNG is `RNG.createRng({ seed: HASH.keyed({ seed: worldSeed, key: \`cut:${k}\` }) })`.

### DP4 Transition schedule (→ FR3)

Between the cuts `C_k` and `C_{k+1}`, two alive nodes are always either nested or disjoint, so every change is one of three kinds.

**1. Dissolution.** A node `a ∈ C_k` with descendants in `C_{k+1}` dissolves at

`d_a = t_k + HASH.unit({ seed, channel: DISSOLVE_CHANNEL, salt: a }) × (t_{k+1} − t_k)`

All its provinces pass to those descendants at `d_a`. A collapse is one event. Each descendant is eligible, so each is connected.

**2. Unification and statehood gain.** Each node `b ∈ C_{k+1}` that is not in `C_k` grows over a window. Its units are:

- the `C_k` nodes inside it;
- its part of any dissolved ancestor;
- its newly state-held provinces.

Rules:

- **Core unit:** the unit holding `b`'s seat.
- **Window:** `W = min(t_{k+1} − t_k, TRANSITION_WINDOW_YEARS)`. It starts at `d_a` if the core unit comes from a dissolved ancestor `a`. Otherwise it starts at `t_k + HASH.unit({ seed, channel: WINDOW_CHANNEL, salt: b }) × (t_{k+1} − t_k − W)`.
- **Order:** units transfer in breadth-first order over unit adjacency from the core unit. Unit `u` transfers at `start_b + W × (hop(u) + HASH.unit({ seed, channel: TRANSFER_CHANNEL, salt: u })) / (H + 1)`, where `H` is the largest hop count.
- **Contiguity:** `b`'s state-held part is connected (DP3 eligibility), so every unit added touches what `b` already holds. The jitter is under one hop, so it never reorders hops.
- **Why 110 years:** `TRANSITION_WINDOW_YEARS = 110`. Imperial lifespans are roughly exponential with a mean of about 220 years (Arbesman 2011, *Historical Methods* 44(3)). Confining a unification to at most half that keeps expansion within the first half of an average polity's life, instead of spreading it over intervals of up to 7,000 years (0.84 → 1.472). This is design reasoning built on the measured mean, not a measured expansion duration.

**3. Attribute switch.** A seat that is a polity at both anchors and whose government, colonizer or religion type differs switches once, at

`t_k + HASH.unit({ seed, channel: ATTRIBUTE_CHANNEL, salt: seat × 4 + attribute }) × (t_{k+1} − t_k)`

- Uniform in the interval, because nothing ties government change to a particular phase.
- A seat that becomes a polity during the interval takes its `k + 1` attributes on forming.
- A colonizer that does not exist at `t` resolves to none.

**Identity.** Identity is the seat:

- `nameSeed = (HASH.keyed({ seed: worldSeed + 4103, key: \`seat:${province}\` }) >>> 1) || 1`. The offset 4103 is today's `nameSeeds` offset in `NATIONS.computeNations`.
- Colour comes from the seat through `COLORING.nationColorsFromProvinces`, as today.
- A polity's capital is its seat. Two alive nodes never share a seat.

**Hash channels.** `DISSOLVE_CHANNEL = 1`, `WINDOW_CHANNEL = 2`, `TRANSFER_CHANNEL = 3`, `ATTRIBUTE_CHANNEL = 4`. The values only need to differ: distinct channels decorrelate the draws, which is what `HASH.unit`'s `channel` argument is for.

**Reading a snapshot at year `t`:**

1. Take owners, statehood and attributes from the schedule. At `t = t_k` this reproduces cut `C_k` exactly.
2. Run the settlement step at `t` for population and way of life, with the schedule's statehood mask.
3. Build the hierarchy with `NATIONS.assemble`.
4. Write governments and colonizers, then run `GOVERNMENT.fix`, so the eligibility limits hold.
5. Run `SETTLE_POLITICS.develop` / `urbanize`, then `ROUTES.computeRoutes`.

### DP5 Retime request (→ FR4)

- **New request.** The worker protocol gains `{ type: "retime"; targetTechLevel: number }`.
- **What the worker caches.** After `generate`, `genesis.worker.ts` keeps:
  - the post-elevation output before the TL-dependent settlement step;
  - the TL-invariant society (cultures, heritages, religions, landmarks, settlement anchors);
  - the tree;
  - the anchors built so far.
- **Handling `retime`:**
  1. Build any missing anchors.
  2. Read the snapshot.
  3. Rerun trade goods, urbanization and routes.
  4. Reinitialize history.
  5. Serialize as `generate` does.
- **No cached world.** A `retime` without a cached world is answered with an error.
- **UI.** `src/ui/genesis/generation/generation.ts` sends `retime` instead of `generate` when `targetTechLevel` is the only parameter that changed since the last successful generation. That comparison lives in the generation controller, not in a React component (`src/ui/components/UI.md`).

**Determinism (→ FR5)** is a constraint on DP3–DP5 rather than a separate component:

- every random choice is a hash of (world seed, channel, entity) or an RNG seeded from such a hash;
- anchor `k` depends only on the seed, the tree and anchors `0…k−1`;
- so a cached chain of anchors equals a freshly built one.

## Matrix

| | DP1 Tree | DP2 Keyframes | DP3 Cut fit | DP4 Schedule | DP5 Retime |
|---|---|---|---|---|---|
| FR1.1 Node sizes | X | — | — | — | — |
| FR1.2 Statehood | — | X | — | — | — |
| FR1.3 Bucket fit | X | X | X | — | — |
| FR2 Identity | X | X | X | — | — |
| FR3 Continuity | X | X | X | X | — |
| FR4 Fast change | X | X | X | — | X |
| FR5 Determinism | — | X | X | X | X |

**Why each off-diagonal mark is there:**

- **DP1 → FR1.3, FR2, FR3, FR4.** The node sizes the tree offers bound the achievable fit (FR1.3). The seat inheritance makes identity possible (FR2). Connected clusters make unification contiguous (FR3). The build costs 37 ms (FR4).
- **DP2 → FR1.3, FR2, FR3, FR4, FR5.**
  - Nested masks fix the land the cut must cover (FR1.3), and how much land is held at both anchors (FR2).
  - Statehood gains are among the transfers (FR3).
  - Each anchor costs a heldCore pass plus attributes (FR4).
  - Anchors depend on their prefix (FR5).
- **DP3 → FR3, FR4, FR5.** Connectivity eligibility gives FR3 its connected realms. The fit costs about 0.15 s per anchor (FR4). Its RNG is seeded from a hash (FR5).
- **DP4 → FR5.** Every date is a hash.

**Ordering.** With the rows ordered FR1.1, FR1.2, FR1.3, FR2, FR3, FR4, FR5 and the columns DP1–DP5, the matrix is lower-triangular. The required implementation order is DP1 → DP2 → DP3 → DP4 → DP5.

**One remaining coupling: FR1.3 and FR2 share DP3.** The churn weight λ trades fit against retention. It cannot be removed, because a cut that ignores the previous anchor fits best but breaks identity. It is resolved by a fixed operating point (λ = 0.25, μ = 0.25) at which the measurement met both FRs at 8 of 9 anchors.

**Information axiom.**

- A is the only alternative with measured evidence for all of FR1–FR3 on the default world. Its cost (FR4) is also measured.
- The main uncertainties:
  - only one seed has been measured;
  - nested statehood (DP2) replaces the per-TL masks used in the measurement;
  - the 7.8 anchor is unexplained.

## Expectations

**Baseline configuration.** Default world: seed 14963991, `DEFAULT_WORLD_PARAMS`, this container (4 cores). "Today" means the commit this plan is implemented on. The measured figures are from 2026-12-07; a second seed is part of verification.

### Behavioral statistics

| Metric | Unit | Today | Expected | Evidence and uncertainty |
|---|---|---|---|---|
| Size-bucket error at anchors | pp | 3.9 / 5.4 / 20.2 / 4.6 / 4.3 / 2.3 / 1.6 / 9.0 / 1.0 (TL 2.5 … 7.8) | about 0.7 / 2.4 / 8.7 / 4.9 / 3.0 / 0.6 / 0.3 / 3.9 / 6.8, each ±1.5 pp | Measured with today's statehood masks. Nesting changes which provinces are state-held but not how many, so the shift should be small. |
| Realm count at anchors | % of the projection target | −19 % to −26 % at most anchors (0 at 6.19) | 0 % (−1 % at 3.296) | Measured. The count term (μ) holds it. |
| Retention between consecutive anchors | % of land held at both | 38–51 % (best one-to-one match) | 66–95 % (100 % at 1.472 → 2.5) | Measured with node identity. With seat identity it can only be higher: a duchy that becomes a kingdom keeps its seat. |
| State-held land in disconnected realms | % | 0 | 0 | By construction (DP3 eligibility). |
| Changes per province per interval | count | not defined | ≤ 1 | By construction (DP4). |
| State-held share mid-interval vs `TECH_LEVEL.stateHeld(TL)` | absolute share | equal (placed directly) | within ±0.05 | Statehood units join across unification windows that are uniform in years, while `STATE_HELD` is linear in TL; TL is not linear in planet years. This estimate is not measured. |

### Execution latency

| Metric | Unit | Today | Expected | Evidence and uncertainty |
|---|---|---|---|---|
| Full generation | s | 13–16 (measured, all anchors) | −1 to +1.5 | Removes the per-TL placement step (part of the 0.6–2.6 s `nations` step; `NATIONS.assemble` stays). Adds the tree (37 ms), one fit per built anchor (about 0.15 s each, ≤ 10 anchors) and a heldCore pass plus attributes per anchor. The heldCore cost is unmeasured; urbanization alone is about 30 ms. |
| Retime | s | 13–16 (full regeneration) | 1–4 | What remains: routes (0.35–0.8 s), new anchors (about 0.2 s each plus heldCore), history initialization and serialization (unmeasured here). |
| Worker memory | MB | — | + one world's post-elevation buffers, plus the tree (about 15,000 nodes) and ≤ 11 cuts | The tree and cuts are well under 1 MB. The cache equals one world's environment buffers, which is unmeasured. |

These estimates are not acceptance criteria.

## Verification

### Required checks

`pnpm typecheck`, `pnpm lint`, `pnpm check:underscore-unused`, `pnpm check:optional-attributes`, `pnpm knip`. Review knip's removals before committing.

### Baseline, captured before any code change

`src/test/history-run/chronology.smoke.test.ts` with `CHRONOLOGY_BASELINE=1` writes `stats/chronology/baseline.json` for seeds 14963991 and 271828, at every anchor TL from 1.472 to 7.8. Per anchor it records:

- today's bucket shares and error against `sizePlan`;
- realm count against the projection target `n*`;
- best-matched retention;
- the Society and Infrastructure timings.

`pnpm report:history` at the default TL is saved as the before report.

### FR checks

All of these live in `src/test/history-run/chronology.smoke.test.ts` (history-smoke project). Results are written to `stats/chronology/after.json`.

| FR | Check | Acceptance |
|---|---|---|
| FR1.1 | Tree node sizes per level, and connectivity of every node over habitable land | Every bucket range of every `sizePlan` row is reached by at least one node size |
| FR1.2 | State-held masks at consecutive anchors | `mask_k ⊆ mask_{k+1}`, and count equals `round(stateHeld × settled)` at every anchor |
| FR1.3 | Bucket error and realm count at each anchor, both seeds | Error ≤ baseline + 1 pp at every anchor from 2.5 to 6.19. At 7.8, ≤ 8 pp, recorded as a known gap. Realm count within ±2 % of `n*` everywhere. |
| FR1.3 | Snapshot at an anchor equals that anchor's cut | Owners and seats byte-equal |
| FR2 | Retention, and identity of seats that stay seats | Retention ≥ baseline best-matched retention for every interval. Every seat that is a seat at both anchors keeps `nameSeed` and colour. |
| FR3 | 9 evenly spaced snapshots per interval, every interval up to 7.8 | Each province's owner and each attribute takes only the two anchor values and changes at most once. Every realm's state-held part is connected in every sample. |
| FR4 | Retime 3.15 → 3.0 and 3.15 → 4.662 through the worker request handler | The timing tree shows no terrain or post-elevation environment stage. Durations recorded. |
| FR5 | Snapshot at TL 3.0 fresh, after retime from 6.19, and after retime from 1.5 | All snapshot arrays byte-equal, including `nameSeeds` |

### Unit-level smoke tests

`src/test/history-run/chronology-tree.smoke.test.ts` builds synthetic 12–30 province graphs and checks:

- seat inheritance through the levels;
- split/merge moves keep a cover;
- eligibility rejects disconnected nodes;
- dissolution is one event;
- unification follows hop order with jitter under one hop.

### Regression

- `pnpm test:history` passes. That includes `tech-start`, `government-types`, `land-status`, `migration` and `partition`. Tests of code that knip removes are deleted with it, for example `nation-placement.smoke.test.ts` if `PLACEMENT_FRONTIER` scoring is no longer used.
- `pnpm report:history` at the default TL, compared to the before report with `pnpm diff:history`. Validation violations must stay at zero. Border and capital changes are expected.

### Cleanup

Copy the figures into `docs/terrestrial/politics/chronology.md`, then delete `stats/chronology/*.json`.

## Documentation updates

- **create** `docs/terrestrial/politics/chronology.md`. Topics:
  - why the political layer needs a chronology;
  - the province tree (levels, seats);
  - anchors and planet years, and nested statehood;
  - the cut fit (objective, eligibility, λ and μ with the measured trade-off, the annealing settings);
  - the transition schedule (dissolution, unification windows with the Arbesman citation, attribute switches);
  - seat identity;
  - reading a snapshot, and the retime request;
  - known limits: only nested border changes, the 7.8 fit, per-snapshot titles;
  - the measurements from this plan and from verification.
- **edit** `docs/terrestrial/population/tech-levels.md`, section "State-held land and realm sizes":
  - the realm-size rows are anchor targets for the cut fit;
  - non-anchor TLs read the schedule;
  - the placement description is replaced by a link to `chronology.md`.
- **edit** `docs/terrestrial/politics/distribution-history.md`, intro: the profiles and realm counts are now targets of the cut fit at anchors; link to `chronology.md`.
- **edit** `docs/terrestrial/population/migration-and-settlement.md`, section "Starting settlement and states": `heldCore` takes the previous anchor's mask as required land, so state-held land is nested across TLs.
- **edit** `docs/terrestrial/politics/government-types.md`, section "Assignment": governments are assigned to the anchor cuts and switch once per interval at a hashed year; `GOVERNMENT.fix` runs on every snapshot.
- **edit** `docs/terrestrial/README.md`, Politics list: add `chronology.md`.
- **edit** `docs/development/generation-timing.md`, "Measurement": a Chronology entry under Society, with tree, per-anchor fit and statehood children; the retime request's timing tree.
- **edit** `README.md` `## References`, in the commit that introduces the constants they support:
  - Arbesman, S. (2011), "The Life-Spans of Empires", *Historical Methods* 44(3), 127–129;
  - Kirkpatrick, Gelatt and Vecchi (1983), "Optimization by Simulated Annealing", *Science* 220(4598), 671–680.

No split is needed. `chronology.md` is a new focused document, and each edited document gains a short paragraph and a link.

## Module organization

**Dependency direction:** `pipelines → history/chronology → society/dejure, history/sim, shared`. The modules in `src/model/history/chronology` are pure: they take the tree, the masks and the graphs, and never call pipeline code.

### New and split modules

- `src/model/society/dejure/cluster/{index.ts,types.ts}`, namespace `CLUSTER`. Extracted from `dejure/index.ts`: `clusterUnits` and `unitAdjacency`, unchanged. Callers: `DEJURE.build` and `DEJURE_TREE.build`. This is the reuse that keeps tree and titles on one clustering rule.
- `src/model/society/dejure/tree/{index.ts,types.ts}`, namespace `DEJURE_TREE`. `build({ graph, habitable, score })` returns parent, children (CSR), seat, leaves (CSR) and level per node (DP1). Its level table is the constant `TREE_LEVELS`.
- `src/model/history/chronology/cut/{index.ts,types.ts}`, namespace `CUT`. `fit({ tree, active, profile, countTarget, previous, seed })` is the annealing search with eligibility and repair (DP3). Constants: `CHURN_WEIGHT = 0.25`, `COUNT_WEIGHT = 0.25`, `FIT_ITERATIONS = 400_000`, `FIT_T0 = 0.02`, `FIT_T1 = 1e-5`.
- `src/model/history/chronology/transitions/{index.ts,types.ts}`, namespace `TRANSITIONS`. `schedule({ tree, lower, upper, seed })` returns per-province transfer years and per-seat attribute switch years for one interval (DP4). Constants: `TRANSITION_WINDOW_YEARS = 110` and the four channels.
- `src/model/history/chronology/{index.ts,types.ts}`, namespace `CHRONOLOGY`:
  - `extend({ chain, anchor })` appends a fitted anchor and its interval schedule;
  - `read({ chain, year })` returns owners, statehood, seats and attributes at `year`.
  - Types: `Anchor`, `Chain`, `ChronologyReading`.
- `src/model/pipelines/chronology-anchors/{index.ts,types.ts}`, namespace `CHRONOLOGY_ANCHORS`:
  - `build({ world, tree, chain, leaderLevel })` runs nested statehood, the fit and the anchor attributes for each missing anchor (DP2);
  - `snapshot({ world, chain, leaderLevel })` performs the DP4 snapshot.

### Extractions, so the anchor and snapshot paths share code instead of copying it

- `src/model/pipelines/settlement-at/{index.ts,types.ts}`, namespace `SETTLEMENT_AT`. Extracted from the population block of `post-elevation/index.ts`, from `TECH_START.startYear` through the population result. It takes a year or leader level and the required statehood. Callers: post-elevation, anchors and snapshots.
- `src/model/pipelines/settle-politics/{index.ts,types.ts}`, namespace `SETTLE_POLITICS`. Extracted from the urbanization block of `generate-world/index.ts`:
  - `develop` covers relative urbanization and `TECH_LEVEL.assign`;
  - `govern` covers `GOVERNMENT.settle`, `COLONIAL.assignColonialRelations` and `GOVERNMENT.fix`;
  - `urbanize` covers the final `URBANIZATION.computeUrbanization`.
  - Callers: anchors and snapshots.
- `NATIONS.assemble` in `src/model/history/sim/nations/index.ts`. The post-placement construction now inline in `computeNations`: nation adjacency, title settlement, parents, sovereign, gravity, colours. Its input type goes in `nations/types.ts`. Callers: snapshots, and `computeNations` for as long as anything still calls it.
- `SIM_DERIVE.deriveSociety` splits its TL-invariant part (cultures, heritages, religions, families, gender) from religion types. The TL-invariant part runs once per world; religion types run per anchor.

### Changed signatures, and removals

- `MIGRATION.heldCore` gains `required: Uint8Array`.
- `generate-world/index.ts` calls `CHRONOLOGY_ANCHORS.build` then `snapshot` in place of its inline urbanization and government block.
- The procedural `NATIONS.computeNations` call in `SIM_DERIVE` is removed. Whatever `pnpm knip` then reports unused in `history/sim/nations` (placement, title-claim, nation plan helpers) is deleted with its tests, with no compatibility shims (`AGENTS.md`). `PLACEMENT.maxSpreadRad` and `capitalEligible` stay while colonial, migration or patchwork code calls them.

### Worker, protocol and UI

- `genesis.worker.ts` caches the world, tree and chain, and handles `retime`.
- `worker-protocol/types.ts` adds the request variant.
- `src/ui/genesis/generation/generation.ts` chooses `retime` or `generate`.

### Constants introduced

- `TREE_LEVELS` (DP1), and `CHURN_WEIGHT`, `COUNT_WEIGHT`, `FIT_ITERATIONS`, `FIT_T0`, `FIT_T1` (DP3);
- `TRANSITION_WINDOW_YEARS` and the four hash channels (DP4).

Values and citations are in those DPs. Anchors reuse `SIZE_ANCHORS`; the name-seed offset reuses 4103.

### Conventions

- No barrels beyond each folder's namespace `index.ts`.
- Types live in each folder's `types.ts`.
- Single-object parameters throughout.
