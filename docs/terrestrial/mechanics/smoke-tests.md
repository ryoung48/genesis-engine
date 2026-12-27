# History smoke tests

Scope: `:history`.

Run related tests after each implementation step:

```powershell
pnpm test:history:related src/model/history/sim/engine/state/rulers/index.ts
```

Pass every changed source file to `test:history:related`; Vitest selects test files through their imports. A change to a shared dependency can select most of the suite. For changes to test configuration, run the full suite directly.

Run the full history smoke suite once after implementation:

```powershell
pnpm test:history
```

The `history-smoke` project runs files in isolated workers, with at most eight workers and no more than the machine's available CPU parallelism. The cap bounds concurrent world generation and engine initialization. Tests within each file remain sequential, so existing module patches and mutable fixtures retain their ordering.

History generation (`gen:history`), detailed reporting (`report:history`), the independent people benchmark (`report:people`) and the retained-memory diagnostic remain in the serial `smoke` project. They run after the parallel project when both projects are selected. Climate and celestial tests also retain their existing serial configuration. The ordinary history suite does not run the generators or bulk benchmarks. The history report never runs the people benchmark; see [people reporting](../people/overview.md#reporting) for its separate command and workload controls.

Siege calibration keeps all 64 combinations of terrain, troop multiples, force ratios and relief forces, with 2,000 trials per scenario instead of 20,000. Its acceptance bounds are unchanged. At 2,000 trials the worst-case binomial standard error is about 1.1 percentage points (`sqrt(0.5 * 0.5 / 2000)`); the p99 estimate has less tail resolution. Set `SIEGE_CALIBRATION_OUT` to retain the full 20,000-trial measurement and write its results:

```powershell
$env:SIEGE_CALIBRATION_OUT = 'stats/siege-calibration.json'
pnpm test:history src/test/history-run/siege.smoke.test.ts
Remove-Item Env:SIEGE_CALIBRATION_OUT
```

`navy.smoke.test.ts` checks the [navy](../politics/navies.md) rules one at a time under fixed inputs: the naval share and whole-ship budget split, crew curve, build lag, decommissioning and campaign billing, war commitment, naval engagement eligibility, whole-ship losses, crew deaths and score weight, sea supply and blockade beats through the siege fixture, fleet splits and annexation, record text, and fleet strength in threat and rebellion previews. Naval distributions and rates are read from the `navy` section of `pnpm report:history`. `passage.smoke.test.ts` checks [crossing water](../politics/navies.md#crossing-water) on a small strait: land before sea, lift, interception, and landings turned back or let through; `campaign.smoke.test.ts` checks how armies and fleets are drawn.

Succession, partition, interregnum, regency, royal-marriage and union tests drive the engine through forced rolls: they replace `SUCCESSION_SYSTEMS.choose` or the RNG with fixed values, so their assertions depend on explicit inputs rather than on a generated ruler. Statistics such as outcome rates, reign lengths and tie counts are read from the `pnpm report:history` fields (`succession`, `marriageTies`, `dynasty`, `unions`), not asserted by tests. `src/test/history-run/fixtures/realms` builds free neighbouring realms and `fixtures/heap` reads the queued successions.

`disease.smoke.test.ts` checks the [disease](../population/disease.md) rules on a five-province chain (`fixtures/disease`): introduction and origin choice, tier-scaled mortality and duration, adjacent and route spread, no density dependence, immunity, seeded repeatability over 600 years with no reinfection inside the immunity window, and the frame fields including the aftermath fade. Outbreak counts and population effects are read from a generated world, not asserted.

`migration.smoke.test.ts` checks the arrival field on small hand-built worlds (`fixtures/migration`): one origin, strictly earlier predecessors, the land speed formula, each sea tier boundary, a 75 km island hop, the unreached sentinel, the 95th-percentile suitability scale, shelf links, the contact year across a sea crossing and over land, and the start's state-held core: spaced seeds, landmass budgets apportioned by held weight, and the unbudgeted fill past a landmass's capacity. `land-status.smoke.test.ts` checks the target profile tables and interpolation, the contact share curve, the generated starting status, cradle spacing and residence, founding and absorption rules, settlement and the dated frame status. Fixtures that edit the state arrays directly clear both `stateless` and `uninhabited`.

To compare serial and parallel execution with the same tests:

```powershell
pnpm test:history --no-file-parallelism --reporter=json --outputFile=stats/history-smoke-serial.json
pnpm test:history --reporter=json --outputFile=stats/history-smoke-parallel.json
```

Compare elapsed run time separately from summed file durations: parallel workers contend for CPU, so individual files can take longer while the suite finishes sooner. Run each measurement without another test run competing for resources. Smoke timing files are local artifacts, separate from the detailed reports produced by `report:history`.

## Measured comparison

Single runs on October 4, 2026, on a workstation exposing 16 CPU workers, with eight smoke workers:

| Configuration | Wall time | Passed | Failed | Skipped |
| --- | --- | --- | --- | --- |
| Original serial suite | 667 s | 236 | 3 | 1 |
| Parallel files, original workload | 317 s | 236 | 3 | 0 |
| Parallel files, reduced siege sample, opt-in inheritance measurement | 87 s | 235 | 3 | 1 |

The serial run included the skipped retained-memory diagnostic; the parallel runs excluded it. That optimization run's skipped test was the assertion-free inheritance measurement, subsequently removed. The same two rebellion-evaluation assertions in `breakaway-armies.smoke.test.ts` and one revenue assertion in `state-maintenance.smoke.test.ts` failed with identical reported values in all three runs. Both modified files passed the related-test run (54 passed, one skipped), and lint and typecheck passed.

The final suite used about 87% less wall time than the serial baseline. These are single samples on a shared machine, and the serial baseline briefly overlapped an aborted parallel run, so the ratio is approximate. Local results are `stats/history-smoke-serial.json`, `stats/history-smoke-parallel.json`, `stats/history-smoke-trimmed.json` and `stats/history-smoke-comparison.json`. The detailed history benchmark was neither modified nor run for this test-only change.

After removing the assertion-free measurement, the experimental ladder comparison and the fixed character-draw checksum, and making governor inputs explicit in the three failing tests, the full suite passed all 236 tests across 26 files in 86 seconds, with no failures or skips. The focused related-test run passed all 30 tests; lint and typecheck passed. The completed local result is `stats/history-smoke-reviewed.json`. Production simulation and `report:history` were unchanged by this test review.

Engine creation starts from the generated tech levels with no spin-up; `tech-start.smoke.test.ts` checks that the first census reproduces them.

Every comparison page (`<years>-diff.html`, from `report:history` or `pnpm diff:history`) opens with a **Historical targets** table before the full metric list. Each row gives a target range for one century window, the previous and current values with an on-target, below or above marker, whether the range is sourced or an assumption, and its references. The targets live in `src/bench/targets/index.ts`, shared with the `/history/bench` dashboard, whose army, navy and fleet-manning charts draw the same ranges as green bands (hidden in Diff mode) with the references listed beneath. `pnpm diff:history` resolves `@/` imports through a small resolve hook in `scripts/history-diff.mjs`. The targets cover the largest army, the 90th-percentile monarchy army share, the largest fleet, and the largest fleet's sailors as a share of its realm population (0.3–0.9%, France to Britain in 1792–1813; its own dashboard line chart), from 1467 to 1800 sourced to Parker's army sizes, Qing, Prussian, Austrian and Russian strengths and Royal Navy manning, and before that marked as assumptions. They ground comparisons and are not pass/fail gates; add a row there, with its source, when a statistic gains a historical anchor.
