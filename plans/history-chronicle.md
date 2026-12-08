# Procedural history as a steered chronicle (:history)

Status: phase 1 (DP1–DP5) implemented. Phase-1 tuning changed several constants; `stats/chronicle/tuning.md` lists them until `docs/terrestrial/politics/chronicle.md` takes them over.

The colony criterion in FR1.3 was changed after phase 1: today's colony count is a by-product of its assignment rule and varied 4.5-fold between worlds (35–158 at TL 6.19), so it is not a calibration source. The colonial land share from `GOVERNMENT_TABLES` is.

Originally proposed. It replaces `plans/history-chronology-tree.md` (a dated province tree), which is deleted. The tree only covered borders and identity, and on the v2 measurement it fitted realm sizes worse than today's generator at 7 of 9 anchors. This plan replaces both the per-TL nation placement and the detailed history engine with one forward chronicle per seed.

## Objective

**Problem.** A procedural world is generated at one leading TL (`params.targetTechLevel`), and its political layer is drawn afresh at that TL:

- nations come from `NATIONS.computeNations` (`src/model/history/sim/derive/index.ts`);
- state-held land comes from `MIGRATION.heldCore` at the planet's start year (`src/model/pipelines/post-elevation/index.ts`);
- governments come from `GOVERNMENT.settle`, and colonizers from `COLONIAL.assignColonialRelations` (`src/model/pipelines/generate-world/index.ts`).

Every diplomatic tie (attitudes, alliances, vassals, tributaries, unions, marriages, wars) is then rolled by `SIM_ENGINE.initHistory`, and the detailed engine (`src/model/history/sim/engine`, about 16,300 lines) plays history forward from that snapshot.

So two worlds with the same seed at TL 4.1 and TL 4.404 share terrain and people, but their borders, capitals, governments, subjects, alliances and wars are unrelated. The engine is outdated and untuned, and running it from the first nations to the selected TL would be far too slow for generation.

**Intended outcome.** For each seed there is one political history: a chronicle of dated events that starts at the first state-held land and runs forward on a fixed 10-year step.

- **One history per seed.** The world at TL X is the chronicle up to the planet year of TL X. An earlier TL replays the stored events, and a later TL continues from the last step.
- **Calibrated at anchors.** At every anchor TL, realm sizes and counts match the existing Earth calibration at least as well as today's generator does.
- **Causal politics.** Wars, annexations, secessions, vassals, colonies, alliances and government changes are events in the same chronicle, so they explain the borders.
- **The engine goes away.** Procedural generation no longer uses the detailed engine, and the engine is removed.

**Scope.** Procedural worlds:

- state-held land dates;
- realms, borders and capitals;
- subject ties (vassals, colonies), alliances, attitudes and wars;
- governments;
- the procedural history record and timeline;
- the TL-change request.

**Constraints.**

- Keep today's calibration sources:
  - the realm-size profile `DISTRIBUTION_TARGETS.profile` projected by `DISTRIBUTION_PROJECTION.projectComponent`;
  - `SIZE_ANCHORS` in `src/model/society/tech-level/index.ts`;
  - `GOVERNMENT_TABLES` family shares.
- The chronicle to TL 7.8 must take under 1 s (user requirement).
- A world at a given (seed, TL) must be identical whatever TLs were requested before.
- Follow the module conventions in `AGENTS.md`.

**Explicit exclusions.**

- Earth imports. They keep `src/model/history/record`; only engine types they borrow move there (see Module organization).
- **Engine features that are dropped, not reimplemented**, for procedural worlds:
  - rulers, dynasties, succession and interregnum;
  - royal marriages and personal unions;
  - armies, navies, battles, sieges and raids;
  - rebellions and throne wars as separate mechanics (secession replaces them);
  - markets, censuses, treasury and taxation;
  - the historical road journal.

  Procedural wiki pages lose ruler-anchored people. Earth records are unaffected.
- A forward "play" mode past the selected TL. Moving forward is a TL change.
- TLs above 7.8. The chronicle has no targets there.
- De jure titles. `DEJURE.build` keeps its per-snapshot build from the snapshot's state-held land.
- Cultures, heritages and religions. They already cover every habitable province independently of TL.

### Why a chronicle, and the measurements behind it

**Alternatives considered.**

- **Dated province tree** (the deleted plan). It fixes identity, but subjects, colonies, alliances and wars do not fit an antichain of tree nodes. Its v2 maps fitted realm sizes worse than today at 7 of 9 anchors.
- **Keyframe chain.** Today's placement is re-run at each anchor and matched into lineages. Identity rests on overlap matching (10–35 % seat retention measured), and diplomacy is still re-rolled per TL.
- **Fixed schedules, no history.** Ties are hashed per seat pair and era. This is cheap, but ties have no causes and wars cannot explain borders.
- **Detailed engine run from the first nations.** Rejected: it is untuned and far too slow.
- **Grow history backwards from the selected TL.** It has no lead-up cost, but gives a different history per starting TL and needs a second, reverse rule set.

**Prototype.** A throwaway chronicle was measured in this container (4 cores, Node via Vitest) on 2026-12-08.

- **Worlds.** `DEFAULT_WORLD_PARAMS` with world seeds 14963991 (tuning), 1234567 and 7654321 (validation only), with 11,701–12,414 provinces.
- **Land.** State-held land per anchor came from the generator's per-anchor nation masks.
- **Calendar.** Anchor years came from the calibration-year table (`CALIBRATION_YEAR`, see DP1).
- **Error.** Realm-size error is the total-variation distance, in percentage points, between realm land shares and the projected sizes' land shares over the size bins of DP3. A unit is 10,000 km².
- **"Today".** The nations of the world generated directly at that TL.

Final configuration (the DP2 and DP3 values), mean of 5 chronicle random seeds per world, worst seed after the slash:

| World | | 2.5 | 2.855 | 3.15 | 3.296 | 4.1 | 4.404 | 4.662 | 6.19 | 7.8 | Mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 14963991 | today | 4.5 | 5.5 | 8.2 | 7.9 | 11.4 | 13.1 | 16.4 | 28.8 | 12.2 | 12.0 |
| | chronicle | 2.8/4 | 5.4/7 | 2.1/3 | 2.6/6 | 3.6/8 | 11.7/15 | 8.9/13 | 9.1/10 | 7.0/12 | 5.9 |
| 1234567 | today | 22.8 | 7.1 | 15.3 | 15.3 | 10.4 | 18.2 | 19.8 | 16.7 | 16.6 | 15.8 |
| | chronicle | 4.7/8 | 4.4/10 | 1.9/4 | 2.7/5 | 4.6/9 | 10.5/16 | 13.3/26 | 6.3/11 | 4.1/6 | 5.8 |
| 7654321 | today | 4.0 | 4.6 | 5.5 | 5.0 | 8.7 | 3.6 | 16.1 | 5.2 | 5.5 | 6.5 |
| | chronicle | 7.8/22 | 3.4/7 | 2.0/4 | 4.1/7 | 4.9/12 | 11.6/16 | 15.1/25 | 3.0/4 | 3.8/5 | 6.2 |

**What the prototype also showed:**

- **Realm counts** came within about 4 % of target at every anchor from TL 2.5 on.
- **Run time** to TL 7.8 was 0.25–0.57 s; the 0.57 s was the first, unwarmed run.
- **Retention.** Seat retention between anchors was 31–90 %, against 10–35 % today.
- **Starting at TL 0.84** (the first nation level) with 10-year steps kept later means at 5.4–6.7 pp. The TL 2.5 anchor got noisier: mean 7–9 pp, worst 15–25 pp.
- **TL 0.84** has no state-held land on any of the three worlds, today or in the chronicle.
- **TL 1.472** has 10–25 realms on about 25 units. Both generators are 34–60 pp off there, because one realm moves the share by 20–40 pp. The chronicle hits the count exactly.

**What each mechanism contributed.** Each step below was measured on world 14963991:

| Step | Error, TL 2.5–7.8 |
|---|---|
| Count-only steering, state-held land from settlement dates | 46–88 pp at each anchor |
| Per-event steering on the size bins with real anchor land (`T` = 5 × 10⁻⁴) | 15.1 pp mean |
| Coherent land opening (DP1) and normal steps from the first anchor (`T` = 2 × 10⁻⁴, 3 seeds) | 15.7–16.0 pp mean |
| Deficit-sized secession with `T` = 1 × 10⁻⁴ | 11.9 pp mean |
| `T` = 5 × 10⁻⁵ with `WAR_YEARS` 100 and `LIFESPAN_YEARS` 110 | 10.0 pp mean |
| Cumulative term, `CDF_WEIGHT` 0.25 | 7.5 pp mean |
| `COUNT_WEIGHT` raised to 1 | 6.2 pp mean |
| `CDF_WEIGHT` 0.5 (final) | 5.9–6.7 pp mean over two runs |

Secession was not isolated at the final setting. At `T` = 2 × 10⁻⁴ it was worse than none (17.8 against 15.7 pp); it entered together with colder steering. Verification therefore records a secession-off variant.

**Things that did not help, and stay out:**

- steered war-transfer sizes (16.4 against 10.0 pp in the same run);
- full merger of comparable realms (6.4–7.1 against 5.9 pp in the same run).

25-year steps were within noise of 10-year steps at the earlier settings (means of 14.8 against 16.0 pp, and 16.2 against 17.8 pp) and were not tested at the final setting.

**Known weaknesses that remain:**

- **TL 4.404–4.662**, on every world: 9–15 pp mean, worst seed 16–26 pp. This is the transition where the first 801+-unit realms must appear. With one or two realms in the top bin, a realm at 790 instead of 810 units moves the error by about 10 pp.
- **Steered-looking history.** About 84 % of wars ended inconclusive because steering rejected their outcome.
- **Diplomacy was uncalibrated** in the prototype: 100–300 vassals and about 10 alliance pairs per world.

## FRs (Functional Requirements)

- **FR1 Calibration at anchors.** At every anchor TL in `SIZE_ANCHORS` from 2.5 to 7.8, the snapshot's political layer matches the targets:
  - **FR1.1** realm-size error is no worse than today's generator;
  - **FR1.2** the realm count is close to the count projected from the statehood-implied land (`heldCore` mask at the anchor, independent of what realms own), and owned land equals that mask;
  - **FR1.3** subject, alliance and colony shares, and government family shares, are close to their targets.
- **FR2 Consistency across TLs.**
  - **FR2.1** For any year `t` at or before the requested TL's year, the political state at `t` is identical whichever TL was requested.
  - **FR2.2** A realm keeps its identity (capital, name seed, colour) for as long as it exists.
- **FR3 Valid political structure.** At every year:
  - every realm's land is connected;
  - no subject has subjects;
  - every tie and war has a dated start and, once ended, a dated end.
- **FR4 Latency.**
  - **FR4.1** The chronicle from the first nations to TL 7.8 takes under 1 s.
  - **FR4.2** Changing only the TL of an existing world does not rerun terrain or environment stages.
- **FR5 Procedural history record.** The procedural history record and timeline cover the first state-held land through the selected TL, and are built from the chronicle.
- **FR6 Engine independence.** Procedural generation does not depend on `src/model/history/sim/engine`, and the engine is removed.

## DPs (Design Parameters)

### DP1 State-held land dates (→ FR1, FR2.1)

**Output.** One field per province, `statehoodYear: Float64Array`, on the planet calendar. It is `Infinity` for land that is never state-held at or below the last built anchor.

**Anchor years.** `t_k = TECH_START.startYear({ leaderLevel: SIZE_ANCHORS[k], … })`, the existing solver. A requested TL maps to `t` the same way.

**Anchors built.** Anchors are built only up to the first anchor at or above the requested TL. TL changes build the rest on demand.

**Nested statehood.** `MIGRATION.heldCore` gains `required: Uint8Array`, the previous anchor's mask; it is all zeros at `k = 0`.

- Required provinces are claimed first. Growth then continues to the anchor's count exactly as now.
- `STATE_HELD` is non-decreasing in TL and settled land is non-decreasing in year, so the count never falls below the required size. The build asserts this.
- The anchor's settlement inputs come from the extracted settlement step (Module organization) at `t_k`.

**Dates inside an interval.** A province first held at anchor `k` gets a date in `(t_{k−1}, t_k]`, ordered by breadth-first hops from land held before `k`:

`statehoodYear = t_{k−1} + (t_k − t_{k−1}) · (hop − 1 + u) / maxHop`

- `u = HASH.unit({ seed, channel: STATEHOOD_CHANNEL, salt: province })`.
- A component with no earlier land starts its own search at hop 1.
- Before the first anchor, the interval is `(t_0 − FIRST_LEAD_YEARS, t_0]`.

New land therefore appears next to existing realms, as it did in the prototype. Uniform random dates instead created hundreds of single-province realms; the coherent opening and normal steps together took the tuned world from the 9–28 pp range to 11.9 pp.

**Prefix property.** Anchor `k` depends only on the seed and anchors `0…k−1`, so dates in earlier intervals never change when more anchors are built.

### DP2 Chronicle state and event rules (→ FR1, FR2.2, FR3)

**State.**

- a province owner array;
- per realm: seat, area, province count, government, overlord, colonizer, allies;
- a map from adjacent realm pairs to shared edge count and attitude.

A realm's identity is its seat province. Name seed and colour derive from the seat, as in today's `NATIONS.computeNations` (name-seed offset 4103) and `COLORING.nationColorsFromProvinces`.

**Step.** The chronicle advances from `t_0 − FIRST_LEAD_YEARS` in steps of `STEP_YEARS`. Each step runs these phases in order.

**1. Expansion and formation.** Each unowned province whose `statehoodYear` has passed is considered with probability `1 − exp(−dt / EXPANSION_YEARS)`.

- **Options.** It goes to one adjacent realm or founds a new realm, chosen with weights `exp(−ΔJ / T)` (DP3).
- **New realms.** The new-realm option carries weight `FORMATION_WEIGHT` when adjacent realms exist.
- **Forced formation.** Land with no adjacent realm that has waited `FORMATION_PATIENCE_YEARS` founds a realm.

**2. Colonies.** A realm founded on land first held after `t(COLONIAL_BASELINE_LEVEL)`, and not connected over land to land held at that anchor, is a colony. Its colonizer is chosen by the existing `closestColonizer` rule, with `MIN_COLONIZER_PROVINCES` and the spread limit reused from `COLONIAL`. A colony is a subject.

**3. Attitudes, alliances and wars**, for each adjacent pair:

- **Attitude.** The pair's attitude (Rival … Trusted, 0–4) drifts one step down or up with probability `ATTITUDE_DRIFT` each.
- **Alliance dissolution.** An allied pair dissolves with the existing per-attitude chance `[1, 0.7, 0.35, 0.1, 0]`.
- **Alliance formation.** A Trusted unallied pair forms an alliance with probability `PACT_CHANCE · dt / 10`.
- **Exempt pairs.** Subjects and their overlords do not fight.
- **War.** Otherwise war breaks out with probability `1 − exp(−dt / WAR_YEARS)`, times `WAR_ATTITUDE_FACTOR[attitude]`.
- **Strength.** Each side's strength is its area, plus `ALLY_SHARE` of each ally that joins, with probability `ALLY_JOIN`.
- **Winner.** The winner is drawn in proportion to strength.

**4. War outcomes.**

- **Small loser.** If the loser's area is below `ANNEX_RATIO` of the winner's, then with probability `ANNEX_CHANCE`:
  - with probability `SUBJUGATE_CHANCE`, if neither side is a subject and the loser has no subjects, the loser becomes a vassal;
  - otherwise the loser is annexed, accepted by steering.
- **Otherwise:** up to `TRANSFER_SHARE` of the loser's provinces change hands. They are taken breadth-first from the shared border, never the loser's seat, and the transfer is accepted by steering. Loser land cut off from its seat goes to the winner.
- **Rejected outcome.** The war is recorded as inconclusive.
- **Attitude.** Every war sets the pair to Rival.
- **Dates.** A war's start and end dates lie inside its step (DP4).

**5. Breakup and secession.** Each realm with at least 2 provinces that is not a subject is considered with probability `1 − exp(−dt / LIFESPAN_YEARS)`.

- **Secession**, with probability `SECESSION_SHARE`:
  - a size bin is drawn by its deficit against the target, among bins below half the realm;
  - a size is drawn uniformly within the bin, capped at half the realm;
  - a region grows breadth-first from a random non-seat province until it reaches that size;
  - land cut off from the seat joins it.
- **Breakup**, otherwise: 2–4 random seed provinces, the seat among them, partition the realm breadth-first.
- **Acceptance.** Both are accepted by steering.

**6. Subject independence.** Each subject tie ends with probability `1 − exp(−dt / SUBJECT_LIFESPAN_YEARS)`.

**7. Government.**

- A new realm draws a government type with today's `GOVERNMENT` assignment rules at the step's interpolated leading TL.
- Each realm is considered for a change with probability `1 − exp(−dt / GOVERNMENT_YEARS)`.
- A change draws a type from `GOVERNMENT_TABLES` shares and is accepted by steering on government family shares (DP3).
- `GOVERNMENT.fix` eligibility is enforced on every change.

**Structural guarantees (→ FR3).**

- Every realm is grown breadth-first from its seat, and cut-off land is reassigned, so realms stay connected.
- No subject has subjects. This is the engine's `VASSALAGE.bind` rule, reimplemented in `CHRONICLE_SUBJECTS` because the engine is removed.

### DP3 Steering (→ FR1)

**Targets at year `t`.** Interpolated between the anchors on either side, so they do not depend on the requested TL:

- **Size shares** `s_b`: linear in `t` between the anchors' projected land shares over the size bins. At anchor `k` the shares come from `DISTRIBUTION_PROJECTION.projectComponent` on that anchor's state-held capacity with `DISTRIBUTION_TARGETS.profile({ year: CALIBRATION_YEAR(SIZE_ANCHORS[k]) })`.
- **Realm count** `n*`: log-linear between the anchors' projected counts.

**Objective, minimized:**

`J = ½ Σ_b |h_b − s_b| + CDF_WEIGHT · Σ_{b<B−1} |H_b − S_b| + COUNT_WEIGHT · |n − n*| / n*`

- `h_b` is the realm land share in bin `b`, and `H_b`, `S_b` are the cumulative shares.
- The cumulative term closes the blind spot the plain total-variation term has: a realm growing from one over-target bin into an empty one cost nothing, and produced 801+-unit realms where the target had none.

**Size bins**, in 10,000 km² units: `[1], [2–4], [5–9], [10–24], [25–49], [50–100], [101–175], [176–300], [301–500], [501–800], [801+]`.

**Acceptance.** An event with objective change `ΔJ` is accepted with probability `min(1, exp(−ΔJ / T))`, and chosen among options with weights `exp(−ΔJ / T)`. `ΔJ` is computed from the at most 11-entry histogram in O(bins).

**Government shares.** Government changes use the same rule with `J_gov = ½ Σ_f |g_f − G_f|`, where `G_f` are the `GOVERNMENT_TABLES` family shares at the interpolated TL.

**Randomness.** The chronicle's random stream is `RNG.makeRng(HASH.keyed({ seed: worldSeed, key: "chronicle" }))`. It is consumed sequentially, so the stream up to any step is fixed by the seed.

### DP4 Event log, replay and continuation (→ FR2.1, FR5)

**Events.** Each step emits events: province transfers, realm births and deaths, tie starts and ends, war starts and ends with outcome, attitude changes and government changes.

**Dates.** Within a step, events get dates in emission order: `date = s + dt · (rank + 0.5) / count`, where `s` is the step's start. Replaying by date therefore reproduces the emission order, and the state at a step's end equals the simulated state.

**Reading year `t`.** `stateAt` applies events dated at or before `t` to the state at the start of the step containing `t`.

**Checkpoints.** A checkpoint copy of the full state is kept every `CHECKPOINT_YEARS`. Reading an earlier year replays from the nearest checkpoint at or before it.

**Continuation.** Resuming from the last step with the same random stream and targets gives exactly the run that a single longer run would have produced. This is the prefix property behind FR2.1.

### DP5 Snapshot integration (→ FR3, FR1)

At the requested year `t(X)`, `stateAt` gives:

- owners, seats, overlords and colonizers;
- governments.

These replace the placement result, which the existing post-placement construction then consumes:

- `NATIONS.assemble` builds nation adjacency, titles, parents, sovereign, gravity and colours;
- `TECH_LEVEL.assign`, `GOVERNMENT.fix` and urbanization follow;
- routes run as today.

The statehood mask is `statehoodYear ≤ t(X)`.

### DP6 Procedural history record (→ FR5)

The event log is translated into a `HistoryRecord` with `origin: "procedural"` and the new pipeline value `"chronicle"`:

- **Province logs:** base owner at the first nations, then owner events.
- **Nations:** realm identities with birth and death times.
- **Diplomacy:** alliance, vassal and colony start and end events.
- **Wars:** participants, start, end and outcome. There are no battles or sieges.
- **Not included:** censuses, roads and raids.
- **Titles and markets:** `titles: null`, `marketGraph: null`.

The procedural timeline then reads the record the way the Earth timeline does: scrubbing a complete past instead of following a live journal.

### DP7 TL change (→ FR4.2, FR2.1)

- **New request.** The worker protocol gains `{ type: "retime"; targetTechLevel: number }`.
- **What the worker caches** after `generate`:
  - the post-elevation output before the TL-dependent settlement step;
  - the TL-invariant society (cultures, heritages, religions, landmarks);
  - the built anchors and the chronicle with its checkpoints.
- **Handling `retime`:**
  1. Build any missing anchors (DP1).
  2. Continue or replay the chronicle (DP4).
  3. Run DP5 and DP6.
  4. Rerun trade goods, urbanization and routes.
  5. Serialize as `generate` does.
- **No cached world.** A `retime` without a cached world is answered with an error.
- **UI.** `src/ui/genesis/generation/generation.ts` sends `retime` when `targetTechLevel` is the only parameter that changed. That comparison lives in the generation controller, not in a React component (`src/ui/components/UI.md`).

### DP8 Engine removal (→ FR6)

Order: after DP6 and DP7 work.

1. **Worker and UI.** Remove the worker's `SIM_ENGINE.initHistory`, `simulateUntil` and `runSimulation` path, the `sim-progress` messages, and the journal hooks: `useProceduralHistory`, `useProceduralHistoryTimeline`, and their imports in `GenesisView.tsx` and `generation/types.ts`.
2. **Types Earth records borrow.** Move them from the engine into the record modules:
   - `BattleOutcome`;
   - battle-kind types;
   - `SiegeBeatData`;
   - `TreasuryBudget`;
   - `RoadJournal`.
3. **Delete code:**
   - `src/model/history/sim/engine`;
   - `src/model/history/sim/record/translator`;
   - the procedural `NATIONS.computeNations` call and the placement helpers that `pnpm knip` then reports unused.
4. **Delete tests and reports** that only exercise the engine: the engine-dependent files in `src/test/history-run`, `history-run.smoke.test.ts`, `history-report.smoke.test.ts` and its `report/` modules, and `src/test/people-run` input built from engine state. Remove the matching package scripts: `gen:history`, `report:history`, `report:people`, `calibrate:siege`.

There are no compatibility shims (`AGENTS.md`).

### Constants

| Constant | Value | Where | Justification |
|---|---|---|---|
| `STEP_YEARS` | 10 | DP2 | The measured final configuration ran at 10 years in 0.25–0.57 s, within the 1 s budget. 25-year steps were within noise at earlier settings and untested at the final one; 10 years keeps finer event dates for the record. Verification records a 25-year variant. |
| `FIRST_LEAD_YEARS` | 500 | DP1, DP2 | Measured setting. It gives the first anchor's land 50 steps to open and form realms, against 5 steps with the earlier 100-year steps, which left TL 1.472 at 1–9 realms against a target of 10. |
| `EXPANSION_YEARS` | 10 | DP2 | Measured setting. Owned land matched the anchor's state-held land within 1–3 % at every anchor, since today's generator assigns all state-held land to nations. |
| `FORMATION_WEIGHT` | 0.05 | DP2 | Measured setting. Founding is rare beside existing realms, and steering raises it when realms are short (counts within about 4 %). |
| `FORMATION_PATIENCE_YEARS` | 50 | DP2 | Five steps: state-held land with no neighbour is founded within 50 years instead of waiting indefinitely. |
| `WAR_YEARS` | 100 | DP2 | Measured jointly with `LIFESPAN_YEARS` and `T`: at `T` = 5 × 10⁻⁵, war 100 with lifespan 110 gave 10.0 pp, against 12.7 pp for 150 and 220. At `T` = 1 × 10⁻⁴ the same change was worse (14.0 against 11.9 pp), so the three are a set. |
| `WAR_ATTITUDE_FACTOR` | `[2, 2, 1, 0.25, 0.25]` | DP2 | Prototype values. Hostile pairs fight twice as often as Neutral, friendly pairs a quarter as often, matching the engine's rule that drift and war follow attitude. Not separately measured. |
| `ATTITUDE_DRIFT` | 0.1 down, 0.1 up per step | DP2 | Prototype values: symmetric drift, so attitudes do not trend. Calibrated by FR1.3. |
| `PACT_CHANCE` | 0.0075 per 10 years | DP2 | The engine's ordinary pact chance after `FORMATION_SCALE` (0.03 → 0.0075), from `docs/terrestrial/politics/diplomacy-and-subjects.md`. |
| Alliance dissolution | `[1, 0.7, 0.35, 0.1, 0]` | DP2 | The engine's per-attitude dissolution chances, from the same document. |
| `ALLY_JOIN`, `ALLY_SHARE` | 0.5, 0.5 | DP2 | Prototype values: half of allies answer, each lending half its area. Calibrated by FR1.3. |
| `ANNEX_RATIO` | 0.25 | DP2 | Prototype value. It mirrors the engine's vassal rule that a would-be subject is under a fraction of the overlord's revenue: 30 % at start, 50 % in play (diplomacy document). |
| `ANNEX_CHANCE` | 0.5 | DP2 | Measured setting. Steering accepts or rejects the result. |
| `SUBJUGATE_CHANCE` | 0.3 | DP2 | Measured setting. Calibrated by FR1.3 against the subject-share target. |
| `TRANSFER_SHARE` | 0.1 | DP2 | Measured: steered sizes up to 50 % raised the error to 16.4 pp, because large transfers created oversized realms. |
| `LIFESPAN_YEARS` | 110 | DP2 | Measured jointly with `WAR_YEARS` (see there). The value is half of the ~220-year mean empire lifespan (Arbesman 2011). Most candidates are rejected by steering, so realized lifetimes are longer. |
| `SECESSION_SHARE` | 0.6 | DP2 | Part of every configuration from 11.9 pp down. The reasoning: random breakups alone left the 5–24-unit bins short (6–7 % against 11–13 % at early anchors), and secession is the event that can create those sizes. It was not isolated at the final setting, so verification records a secession-off variant. |
| `SUBJECT_LIFESPAN_YEARS` | 220 | DP2 | Arbesman (2011): mean empire lifespan of about 220 years. A subject tie lasts on the order of one polity lifetime. |
| `GOVERNMENT_YEARS` | 100 | DP2 | As many change opportunities as war rolls per pair. The shares are set by steering acceptance, not by this rate. |
| `COLONIAL_BASELINE_LEVEL` | 3.296 | DP2 | Reuses `NEWEST_BASELINE_LEADER_LEVEL`, today's colonial baseline (the 1066 start). |
| `T` | 5 × 10⁻⁵ | DP3 | Measured operating point. With secession: 2 × 10⁻⁴ gave 17.8 pp, 1 × 10⁻⁴ gave 11.9 pp, and 5 × 10⁻⁵ gave 10.0 pp with the war and lifespan settings. With the final objective, 2.5 × 10⁻⁵ gave 7.1 against 6.2 pp. The value is about the objective change of moving one unit of land between bins (1/14,000 ≈ 7 × 10⁻⁵). |
| `CDF_WEIGHT` | 0.5 | DP3 | Measured across runs and worlds: 0.25 gave 5.9–7.8 pp means, and 0.5 gave 5.8–6.7 pp. |
| `COUNT_WEIGHT` | 1 | DP3 | Measured: 0.25 left 630 realms against 265 at TL 6.19, while 1 held counts within about 4 %. 2 was worse (8.0 against 6.2 pp). |
| Size bins | 11 bins above | DP3 | Roughly doubling ranges across 1–800 units, plus an open top bin. Today's `sizePlan` lumps everything over 101 units, which hid missing great powers in the tree plan's v1 maps. |
| `CHECKPOINT_YEARS` | 250 | DP4 | 25 steps between checkpoints. The prototype's whole run of about 990 steps took 0.25–0.57 s, so replaying at most 25 steps costs well under 20 ms. About 40 checkpoints of the owner array (12,000 × 4 bytes) take about 2 MB. |
| `OWNED_LAND_TOLERANCE_PP` | 3 | DP1, DP2 (test) | The requested bound is "a few points". Measured gap between owned land and the statehood mask is at most 0.01 pp over five worlds and ten anchors (owned land is the mask by construction, `EXPANSION_YEARS`/`FORMATION_PATIENCE_YEARS`), so 3 pp is far above rounding and far below the 8-13 pp that the earlier generator left unowned (stats/chronicle/tuning.md #15). |
| `STATEHOOD_CHANNEL` | 5 | DP1 | Any value distinct from other `HASH.unit` channels in the module. |

## Matrix

| | DP1 Land dates | DP2 Events | DP3 Steering | DP4 Log | DP5 Snapshot | DP6 Record | DP7 Retime | DP8 Removal |
|---|---|---|---|---|---|---|---|---|
| FR1.1 Sizes | X | X | X | — | — | — | — | — |
| FR1.2 Count | X | X | X | — | — | — | — | — |
| FR1.3 Ties, governments | — | X | X | — | X | — | — | — |
| FR2.1 Prefix | X | X | X | X | — | — | X | — |
| FR2.2 Identity | — | X | — | — | X | — | — | — |
| FR3 Structure | — | X | — | X | X | — | — | — |
| FR4.1 Chronicle time | X | X | X | X | — | — | — | — |
| FR4.2 Retime | X | — | — | X | X | X | X | — |
| FR5 Record | — | X | — | X | — | X | — | X |
| FR6 Engine-free | — | — | — | — | X | X | X | X |

**Why the off-diagonal marks are there:**

- **DP1 → FR1, FR2.1, FR4.** Land dates fix what land realms can hold (FR1). Nesting keeps earlier dates fixed (FR2.1). Each anchor costs a `heldCore` pass (FR4).
- **DP2 → FR1, FR2.1, FR4.1, FR5.** The event rules decide what steering can choose from (FR1). Sequential randomness gives the prefix (FR2.1). The rules cost time per step (FR4.1). They are what the record shows (FR5).
- **DP3 → FR2.1, FR4.1.** Targets depend only on anchors, never on the requested TL (FR2.1). `ΔJ` is evaluated for every candidate event (FR4.1).
- **DP4 → FR3, FR4, FR5.** Dated events make ties dated (FR3). Checkpoints bound replay cost (FR4). The log feeds the record (FR5).
- **DP5 → FR1.3, FR2.2, FR3, FR6.** `GOVERNMENT.fix` acts at the snapshot (FR1.3). Identity is written from seats (FR2.2). It replaces the placement path (FR6).
- **DP6 → FR4.2, FR6.** The record is rebuilt on retime, and replaces the journal translator.
- **DP8 → FR5.** Removal must not take away the timeline, so it waits for DP6.

**Ordering.** With the columns in DP order, every mark sits on or after the DP that must exist first. The required implementation order is DP1 → DP2 → DP3 → DP4 → DP5 → DP6 → DP7 → DP8. DP2 and DP3 are built together, because events are written against the acceptance rule.

**Remaining coupling: FR1 against plausibility.** Steering decides calibration (FR1) and also shapes how history reads.

- The prototype's 84 % share of inconclusive wars is the price of the measured calibration.
- It cannot be removed without losing FR1. The objective has no plausibility term, and adding one would be a new FR.
- It is accepted. Verification records the inconclusive share, so a later plan can address it.

**Information axiom.**

- **Evidence.** The chronicle is the only alternative with measured evidence for FR1, FR2 and FR4.1 together. Calibration was tuned on one world and confirmed on two unseen worlds: means of 5.8 and 6.2 pp, against today's 15.8 and 6.5 pp.
- **Uncertainties:**
  - **Planet calendar.** The prototype used calibration years, while production uses planet years (DP1). Interval lengths differ per world, so per-year event rates act differently.
  - **Nested statehood** replaces the per-anchor masks used in the prototype.
  - **Diplomacy and government steering (FR1.3)** were not measured.
  - **TL 4.404–4.662** stays the weakest era.

## Expectations

**Baseline configuration.** World seeds 14963991, 1234567, 7654321, 271828 and 31415926 with `DEFAULT_WORLD_PARAMS`, in this container (4 cores). "Today" is the commit this plan is implemented on.

### Behavioral statistics

| Metric | Unit | Today | Expected | Evidence and uncertainty |
|---|---|---|---|---|
| Realm-size error, mean over TL 2.5–7.8 per world | pp | 6.5–15.8 (3 worlds measured) | 5–7 | Prototype: 5.4–6.7 with the TL 0.84 start. Planet-year intervals and nested statehood may move this by a few pp either way. |
| Realm-size error at TL 4.404 and 4.662 | pp | 3.6–19.8 | 9–15 mean, worst world 16–26 | Prototype; the top bin holds one or two realms. |
| Realm count at anchors | % of target | −19 to −26 at most anchors | within ±5 | Prototype: within about 4 %. |
| Seat retention between anchors | % of land held at both | 10–35 | 30–90 | Prototype. |
| Inconclusive wars | % of wars | — | 75–90 | Prototype: about 84 %. |
| Vassal, overlord and allied realm shares at the default TL | % of realms | engine at start: 241 vassals, 121 overlords, 74 alliance pairs on the 204k-point report | within FR1.3 tolerances after calibration | Prototype values were uncalibrated (vassals too many, alliances far too few). Direction: more alliances, fewer vassals. |
| Government family shares at anchors | pp of total variation | about 0 (quota assignment) | ≤ 5 | Steering on shares is the same mechanism that held realm sizes. Unmeasured. |

### Execution latency

| Metric | Unit | Today | Expected | Evidence and uncertainty |
|---|---|---|---|---|
| Chronicle, first nations to TL 7.8 | s | — | 0.25–0.6 in Node; browser worker within ±50 % | Prototype, including the TL 0.84 start. Record translation is extra: linear in about 30k events, expected under 0.1 s. |
| Full generation | s | 13–16 | −2.5 to +1 | Removes nation placement (0.06–2.6 s) and history initialization (unmeasured). Adds the chronicle (≤ 0.6 s) and one `heldCore` pass per built anchor (≤ 11, cost unmeasured). |
| Retime | s | 13–16 (full regeneration) | 1–3 | Chronicle continuation or replay (≤ 0.6 s), settlement and urbanization, routes (0.07–0.8 s), serialization. |
| Worker memory | MB | — | + cached environment buffers + about 2 MB checkpoints + event log | Checkpoints from DP4. The log holds about 30k events. The environment cache is unmeasured. |

These estimates are not acceptance criteria.

## Verification

### Required checks

`pnpm typecheck`, `pnpm lint`, `pnpm check:underscore-unused`, `pnpm check:optional-attributes`, then `pnpm exec knip` (review before `pnpm knip` applies fixes).

### Baseline, captured before any code change

`src/test/history-run/chronicle-calibration.smoke.test.ts` with `CHRONICLE_BASELINE=1` generates each baseline world at every anchor TL from 1.472 to 7.8. It writes `stats/chronicle/baseline.json`, holding per world and anchor:

- today's realm-size error over the DP3 bins, realm count and target;
- seat retention against the previous anchor;
- government family shares;
- colonizer count;
- Society stage timing.

Expected run time: 5 worlds × 10 anchors × about 15 s ≈ 12.5 minutes, from the measured 13–16 s per generation.

### FR checks

All of these live in `src/test/history-run/chronicle-calibration.smoke.test.ts` (history-smoke project), and write `stats/chronicle/after.json`. Each world is generated once at TL 7.8, and anchors are read with `stateAt`.

| FR | Check | Acceptance |
|---|---|---|
| FR1.1 | Realm-size error at each anchor from 2.5 to 7.8, five worlds | Mean over worlds at or below the baseline mean at every anchor; each world's mean over anchors at or below its baseline mean |
| FR1.2 | Listed realm count (`nations.count` of the snapshot) against the count projected from the statehood mask's area (`statehoodYear <= anchor year`), not from owned land; every listed realm owns land | Within ±5 % at every anchor from 2.5; exact at 1.472 |
| FR1.2 | Owned-land area share against the statehood mask's area share | Within ±3 pp at every anchor |
| FR1.3 | Vassal, overlord, allied and colony realm shares; government family total variation | Vassals 22 ± 5 %, overlords 12 ± 4 % and allied realms 12 ± 4 % of realms at the default TL (`docs/terrestrial/politics/diplomacy-and-subjects.md` half-baseline targets); colony land share within ±5 pp of `GOVERNMENT_TABLES.colonialFraction` at every anchor from 4.662, and no colony dropped by `GOVERNMENT.fix` at the snapshot (each colonizer is more advanced than its colony when the tie forms and while it lasts); government family total variation ≤ 5 pp at every anchor |
| FR2.1 | World 14963991 at TL 3.15 fresh, after retime from 6.19, and after retime from 1.5 | All political arrays byte-equal |
| FR2.1 | Chronicle to TL 4.1 then continued to 7.8, against one run to 7.8 | Event logs equal |
| FR2.2 | Every realm alive at two consecutive anchors | Same seat, `nameSeed` and colour |
| FR3 | 20 evenly spaced years per interval, every interval up to 7.8 | Every realm connected; no subject with subjects; every ended tie and war has start ≤ end |
| FR4.1 | Chronicle time to TL 7.8, median of 5 runs per world | < 1 s |
| FR4.2 | Retime 3.15 → 3.0 and 3.15 → 4.662 through the worker request handler | No terrain or post-elevation environment stage in the timing tree; durations recorded |
| FR5 | Record for world 14963991 at TL 4.1 | Validates with the existing record validation; covers `statehoodYear` minimum to `t(4.1)`; owner at every sampled year equals `stateAt` |
| FR6 | `grep -r "history/sim/engine" src` after DP8 | No matches; `pnpm test:history` passes |

Also recorded in `after.json`, without acceptance:

- worst-world error per anchor;
- inconclusive war share and event counts by kind;
- the same calibration with `SECESSION_SHARE` = 0, and with `STEP_YEARS` = 25.

### Unit-level smoke tests

`src/test/history-run/chronicle-rules.smoke.test.ts` uses synthetic 20–40 province graphs and checks:

- the coherent opening order (DP1);
- connectivity after transfers, secessions and breakups (DP2);
- `ΔJ` against a full recomputation (DP3);
- replay by date reproducing step-end state (DP4).

### Regression

- `pnpm test:history` passes after DP8 removes engine tests.
- Earth import tests in the history-smoke project pass unchanged.

### Cleanup

Copy the figures into `docs/terrestrial/politics/chronicle.md`, then delete `stats/chronicle/*.json`.

## Documentation updates

- **create** `docs/terrestrial/politics/chronicle.md`. Topics:
  - why procedural politics is a chronicle;
  - state-held land dates (DP1);
  - the step and event rules (DP2);
  - steering, its targets and the size bins (DP3);
  - the event log, replay and continuation (DP4);
  - the snapshot and record (DP5, DP6);
  - the constants table with citations;
  - the prototype and verification measurements;
  - known limits: the TL 4.404–4.662 era, the inconclusive-war share, and the dropped engine features.
- **edit** `docs/terrestrial/mechanics/history-pipelines.md`: procedural worlds use the chronicle, not the detailed simulation; the procedural timeline scrubs a complete record; the retime request.
- **edit** `docs/terrestrial/README.md`:
  - the intro says procedural history comes from the chronicle;
  - add `politics/chronicle.md` to Politics;
  - drop the links to the documents removed below.
- **edit** `docs/terrestrial/politics/distribution-history.md`, intro: the profiles and counts are steering targets at anchors.
- **edit** `docs/terrestrial/population/tech-levels.md`, section "State-held land and realm sizes": the rows are anchor targets; non-anchor TLs read the chronicle.
- **edit** `docs/terrestrial/population/migration-and-settlement.md`, section "Starting settlement and states": nested `heldCore` and `statehoodYear`.
- **edit** `docs/terrestrial/politics/diplomacy-and-subjects.md`: rewrite for chronicle attitudes, alliances, vassals and colonies (DP2 steps 2, 3 and 6); remove the engine formation-scale history. Keep the measured target shares used by FR1.3.
- **edit** `docs/terrestrial/politics/government-types.md`, section "Assignment": governments are drawn at formation and changed by steered events; `GOVERNMENT.fix` at every change.
- **edit** `docs/terrestrial/politics/land-status-and-targets.md`: replace engine references with the chronicle's statehood dates.
- **edit** `docs/terrestrial/people/overview.md`: procedural worlds have no rulers, so people pages exist only for Earth records.
- **edit** `docs/terrestrial/mechanics/smoke-tests.md`: remove engine tests and report commands; add the two chronicle tests.
- **edit** `docs/terrestrial/mechanics/pipeline-performance.md` and `docs/terrestrial/mechanics/record-memory.md`: remove the detailed simulation measurements; add chronicle time and memory.
- **edit** `docs/development/generation-timing.md`, "Measurement": a Chronicle entry under Society, with statehood and chronicle children; the retime timing tree.
- **edit, remove the document and its links** (the feature is deleted for procedural worlds and Earth records do not use these rules):
  - `docs/terrestrial/politics/armies-and-wars.md`
  - `docs/terrestrial/politics/navies.md`
  - `docs/terrestrial/politics/rebellions-and-throne-wars.md`
  - `docs/terrestrial/politics/royal-marriages.md`
  - `docs/terrestrial/politics/personal-unions.md`
  - `docs/terrestrial/politics/government-and-succession.md`
  - `docs/terrestrial/politics/rulers-and-dynasties.md`
  - `docs/terrestrial/population/output-and-taxation.md`
  - `docs/terrestrial/population/market-regions.md`
  - `docs/terrestrial/mechanics/road-network.md`

  Before removing each one, check it for content Earth records use, and move any such content to `history-pipelines.md`.
- **edit** `README.md` `## References`, in the commit that introduces the constants: Arbesman, S. (2011), "The Life-Spans of Empires", *Historical Methods* 44(3), 127–129.

No split is needed. `chronicle.md` is one focused document, and the other changes are edits or removals.

## Module organization

**Dependency direction:** `pipelines → history/chronicle → society (migration, government, tech-level), history/sim/nations, shared`. The chronicle modules are pure: they take graphs, dates and targets, and never call pipeline or worker code.

### New modules

- `src/model/history/chronicle/{index.ts,types.ts}`, namespace `CHRONICLE`:
  - `run({ graph, statehoodYear, anchors, seed, untilYear })`;
  - `extend({ chronicle, untilYear })`;
  - `stateAt({ chronicle, year })`.
  - Types: `Chronicle`, `ChronicleState`, `ChronicleAnchor`.
- `src/model/history/chronicle/realms/{index.ts,types.ts}`, namespace `CHRONICLE_REALMS`: ownership, pair edge counts, members, spawn and kill (DP2 state).
- `src/model/history/chronicle/steering/{index.ts,types.ts}`, namespace `STEERING`: targets at a year, `J`, `ΔJ`, acceptance and choice (DP3). Constants `T`, `CDF_WEIGHT`, `COUNT_WEIGHT` and the size bins.
- `src/model/history/chronicle/territory/{index.ts,types.ts}`, namespace `CHRONICLE_TERRITORY`: expansion, formation, secession and breakup (DP2 steps 1 and 5).
- `src/model/history/chronicle/conflict/{index.ts,types.ts}`, namespace `CHRONICLE_CONFLICT`: attitudes, alliances, wars and outcomes (DP2 steps 3 and 4).
- `src/model/history/chronicle/subjects/{index.ts,types.ts}`, namespace `CHRONICLE_SUBJECTS`: vassals, colonies and independence (DP2 steps 2 and 6).
- `src/model/history/chronicle/government/{index.ts,types.ts}`, namespace `CHRONICLE_GOVERNMENT`: formation draw and steered changes (DP2 step 7).
- `src/model/history/chronicle/log/{index.ts,types.ts}`, namespace `CHRONICLE_LOG`: event types, dating, checkpoints and replay (DP4).
- `src/model/history/chronicle/record/{index.ts,types.ts}`, namespace `CHRONICLE_RECORD`: log to `HistoryRecord` (DP6).
- `src/model/society/migration/statehood-dates/{index.ts,types.ts}`, namespace `STATEHOOD_DATES`: `build({ masks, years, graph, seed })` returns `statehoodYear` (DP1).
- `src/model/pipelines/chronicle-snapshot/{index.ts,types.ts}`, namespace `CHRONICLE_SNAPSHOT`:
  - `anchors({ world, built, leaderLevel })` runs nested `heldCore` for missing anchors;
  - `snapshot({ world, chronicle, leaderLevel })` performs DP5 and DP6.

### Extractions, so anchors and snapshots share code instead of copying it

- `src/model/pipelines/settlement-at/{index.ts,types.ts}`, namespace `SETTLEMENT_AT`. Extracted from the population block of `post-elevation/index.ts`: settlement inputs and `heldCore` at a given year. Callers: post-elevation and `CHRONICLE_SNAPSHOT.anchors`.
- `NATIONS.assemble` in `src/model/history/sim/nations/index.ts`, extracted from `computeNations`: the post-placement construction (nation adjacency, titles, parents, sovereign, gravity, colours). Its input type goes in `nations/types.ts`.
- `COLONIAL.closestColonizer` exported from `src/model/history/sim/nations/colonial/index.ts` for `CHRONICLE_SUBJECTS`.
- `GOVERNMENT.draw` exported from `src/model/history/sim/nations/government/index.ts`: the per-realm part of `assign`, at a leading TL. Callers: `assign` and `CHRONICLE_GOVERNMENT`.

### Changed signatures, and removals

- `MIGRATION.heldCore` gains `required: Uint8Array`.
- `generate-world/index.ts` calls `CHRONICLE_SNAPSHOT.anchors` and `snapshot` in place of nation placement, the inline government and colonial block, and history initialization.
- `HistoryRecord.pipeline` gains `"chronicle"`.
- Engine-borrowed types move to `src/model/history/record/battles/types.ts`, `record/sieges/types.ts`, `record/treasury/types.ts` and `record/routes/types.ts`. These are type-only modules: Earth records still carry battle, siege and treasury data.
- DP8 deletes `src/model/history/sim/engine`, `src/model/history/sim/record/translator`, the procedural placement path, and whatever `pnpm exec knip` then reports unused.

### Worker, protocol and UI

- `genesis.worker.ts` caches the world, built anchors and chronicle, handles `retime`, and loses the simulation loop.
- `worker-protocol/types.ts` adds `retime` and removes `sim-progress`.
- `src/ui/genesis/generation/generation.ts` chooses `retime` or `generate`.
- The procedural timeline uses the record path the Earth timeline uses.

### Conventions

- No barrels beyond each folder's namespace `index.ts`.
- Types live in each folder's `types.ts`.
- Single-object parameters throughout.
- String unions for event kinds and attitudes.
