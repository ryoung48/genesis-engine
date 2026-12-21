# Starreach (`:starreach`)

Starreach is a real-time-with-pause 4X space strategy simulation in the Stellaris genre, run entirely in the browser at `/starreach`. This first version is AI-only and watch-only: 15 empires explore, claim systems, colonize, build and research on a 1000-system galaxy, and a person can only observe. Its galaxy rules and mechanic values come from Stellaris' game files, extracted into numeric tables under our own names (no game assets or text).

This page covers what is built so far. Mechanics that are planned but not built (war and claims, trade policy, leaders, factions, events, espionage, victory score, map modes) have no docs yet and are listed at the end.

## Focused docs

| Doc | Covers |
| --- | --- |
| [galaxy-generation.md](galaxy-generation.md) | Shapes, star placement, home spacing, hyperlanes, system templates, deposits, blockers, planetary features, habitability, and how to re-extract the tables |
| [economy.md](economy.md) | Resources, pops and jobs, districts, zones, buildings, capital tiers, blocker clearing, growth, deficits, territory (outposts, stations, colonies) |
| [world-change.md](world-change.md) | Adding systems, lanes and bodies, changing a star or a body, and removing a body during play: API, placement rules, every structure that grows, UI needs, the workarounds waiting on it |
| [galaxy-actors.md](galaxy-actors.md) | Fallen empires, marauders, guardians, primitives, wormholes and gateways, the end-game crisis (DP33) |
| [country-focus.md](country-focus.md) | Empire focus categories, cards, rewards, the 17 kept cards and the deviations |
| [technology.md](technology.md) | Tree extraction and filter, tiers, offers, costs, repeatables, the `ModifierKey` list, tech names |
| [psionics.md](psionics.md) | Psionic traits, telepaths, the Shroud delve and covenants |
| [politics.md](politics.md) | Traditions, tradition cost, ascension perks and slots, the genetic and psionic paths, the default tradition AI |
| [society.md](society.md) | Species and traits, ethics, authorities, civics, government names, origins, species rights |
| [stability.md](stability.md) | Amenities, happiness, planet stability and its effect on output |
| [shortages.md](shortages.md) | Resource shortage situations: progress, stages, approaches, bankruptcy |
| [diplomacy.md](diplomacy.md) | Contact, opinion records, trust, personalities, envoys, pacts, rivals, closed borders, the record stores later domains write |
| [military.md](military.md) | Hulls, ship design, shipyards, fleet movement, combat, survey and exploration |
| [events.md](events.md) | Procedural event chains: anomalies, archaeology, first contact, rewards, AI choices and the DP37 note |
| [artifacts.md](artifacts.md) | Relics (sources, passive and triumph effects, theft) and minor artifacts (stock, actions, AI) |
| [observer.md](observer.md) | History samples, the event log, war summaries, keyframes and jump-to, tooltip breakdowns (`MODIFIERS.explain`), the outliner, the fog view and the worker protocol |
| [ai.md](ai.md) | The growth steps of the AI (economy, leaders, ships, expansion, research, military): order, rules and constants |

## Architecture

Everything under `src/model/starreach/` is plain data plus pure functions. It never imports from `ui` or from `model/history`; it depends only on `model/shared` and on `GALAXY_TOPOLOGY.buildLaneCSR` and `GALAXY_IDENTITY` from `model/celestial/galaxy`.

- **State.** `GameState` (`state/types.ts`) is arrays and typed arrays with no class instances or closures, plus one `SharedRng` state. `STATE.hash` is an FNV-1a hash over a canonical serialization, used by the determinism tests: the same seed and shape always reach the same hash, and different seeds differ.
- **Commands.** `COMMANDS.apply({ state, command })` is the only mutation entry point outside the tick. It validates, logs every command with its day and result, then runs the owning domain's mutator. The built commands are `design-ships`, `queue-district`, `queue-zone`, `queue-building`, `upgrade-building`, `upgrade-capital`, `clear-blocker`, `set-citizenship`, `set-living-standard`, `set-purge`, `choose-research`, `build-outpost`, `build-station`, `colonize`, `move-fleet`, `merge-fleet`, `split-fleet`, `build-ship`, `adopt-tradition`, `take-tradition`, `take-ascension-perk` and `noop`. The AI issues commands through the same path, so a later playable version only adds a different command source.
- **Worker.** `starreach.worker.ts` owns the game. It runs a `setInterval` loop every 50 ms, advancing at most 30 days per loop, and posts a map snapshot once and a small delta per loop. The UI sends `start` (seed and shape), `set-speed`, `set-view`, `set-map-mode` and the observer queries (`explain`, `history-request`, `event-log-request`, `wars-request`, `war-request`, `score-request`, `system-request`, `set-chart-open`, `monthly-request`, `jump-to`; see [observer.md](observer.md)). The UI sends no game commands.
- **Composition root.** `REGISTRY.installAll()` (`tick/registry`) installs the domains in a fixed order: colony build-out (AI only), empire sources (species, government, empire type), stability, economy, sectors, pops, research, designs, fleets (shipyards), combat, territory, traditions, leaders, exploration. Each domain exports a registration of modifier sources, monthly steps, AI steps and generation steps, so adding a domain does not edit the tick.
- **Tables.** Every tunable value is read through `TABLES` from `tables/generated/*.json`, produced by `scripts/starreach/extract-stellaris-tables.py` (see [galaxy-generation.md](galaxy-generation.md#re-extracting-the-tables)). Display names we write ourselves live in `tables/text/`.

## Interface

The route `/starreach` (`APP_PATHS.starreach`, lazy-loaded) shows a start screen where a seed and one of the 10 galaxy shapes (default `spiral_2`) are chosen, then a WebGL map built from the shared galaxy lane, point and partition builders, with stars colored by star class and systems tinted by owner. The `useStarreachSim` hook owns the worker connection and a top bar shows the date and speed. The UI renders worker snapshots only and sends no game commands; business logic stays in the model.

## Time model

A day is the tick. A month is 30 days and a year is 12 months (360 days), because every Stellaris build time is a multiple of 30 (60-day corvettes, 120-day stations, 360-day outposts and colony ships); the game starts on 2200-01-01 (Stellaris' `START_YEAR`). Speeds are 1, 2, 5 and 10 days per second, so the fastest runs a year in 36 s.

Each day, in order: survey progress, territory projects (outposts, stations, colony ships), shipyard queues, fleet movement, combat. On day 1 of each month the monthly steps run in registration order (stability, economy, pops, research, designs, shipyards, territory, combat), then the AI steps, colony build-out first (`ai/economy`), then sectors, research, designs, ships, expansion, starbases, traditions, leaders, survey. The other AI steps are default placeholders (nearest-first survey, highest-weight research, simple expansion) until the full AI exists. `ai/economy` is DP9 step 1: each month an empire fixes its worst deficit (a flagged one, or one whose stockpile would empty within `AI_DEFICIT_HORIZON_MONTHS` = 12) with the district, zone or building of best gain per cost on a colony with an empty queue, or, with nothing buildable, clears the cheapest clearable blocker or upgrades a capital; then queues an entertainment building on each colony with free amenities below `AI_PLANET_AMENITY_TARGET` (200); then spends on the best-yield build for the lowest-net resource. Builds with a yield under `AI_MIN_YIELD` (0.01 gain per mineral) are skipped, and `AI_RESERVE.MINERALS` (100, one station) is kept back. Colonies take one queue item at a time.

## The modifier seam

`MODIFIERS.of({ state, scope })` sums every active modifier source for a scope (empire, colony, fleet, research area, or a species group in a colony) into a `ModifierSet` keyed by the closed `ModifierKey` union in `modifiers/types.ts` ([technology.md](technology.md#modifier-keys) lists them). Economy, growth, stability, research, combat and territory all read it; they never read traits, ethics or techs directly. Each source is registered with a label, and `MODIFIERS.explain({ state, scope, key })` returns the per-source lines behind any key for tooltips ([observer.md](observer.md#tooltip-breakdowns)). Registered sources today:

- founder species traits (`SPECIES.modifierSource`)
- ethics, authority and civics (`GOVERNMENT.modifierSource`)
- the empire's origin (`EMPIRE_TYPES.modifierSource`)
- researched techs and repeatable levels (`RESEARCH.registration`)
- colony stability, as a colony-scope `job-output:all` term (`STABILITY.modifierSource`)
- species rights (`POPS.modifierSource`)
- adopted and finished traditions and ascension perks (`TRADITIONS.registration`)

## Observed baseline (2026-12-13)

Measured on `spiral_2`, 15 empires, with the default AI steps; all figures are from `stats/starreach/`.

| Measure | Value | Source and configuration |
| --- | --- | --- |
| Speed, 15 empires, no expansion | 0.19 s per game year | M2 soak, 2 seeds, 10 years |
| Speed with territory and fleets | 0.57 s and 0.37 s per game year | `soak.json`, seeds `soak-a` and `soak-b`, 10 years |
| Generation time | 2.2 s per seed | `generation-stats.json`, 20 seeds of `spiral_2` |
| Systems claimed per empire | 15.7 / 14.5 / 15.5 at year 10 | `expansion.json`, seeds `expand-a/b/c` |
| 30-year claim | see [economy.md](economy.md#territory) | `expansion.json` `long` |

## Not yet built

Leaders and rulers, war and claims, influence spending, trade policy and logistic upkeep, policies, factions, subjects and federations, the galactic community and market, starbases, armies and invasion, revolts, espionage, species modification, robots and gestalt rules, megastructures, the victory score and the map modes and visuals beyond the owner map. These get their own docs (`worlds.md`, `visuals.md`, `politics.md`, `espionage.md`) when they are built.
