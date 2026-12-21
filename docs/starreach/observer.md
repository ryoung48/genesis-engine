# Observer: history, tooltips, outliner, fog and the worker protocol

What the watcher can ask of the simulation, and what the model records for it (DP43 and the data side of DP10). The React panels only render these payloads. Part 1 of milestone M13 is the model and worker; part 2 is the panels (see Panels below).

## History samples (DP43)

`state.history` (`history/types.ts`) holds three things, all inside `GameState`, so they are serialized, hashed and restored with the rest of the state.

- **Yearly series.** `HISTORY.month` runs as a monthly step registered after `SCORE`. On each year boundary (`day % 360 === 0`) it appends one row per empire to each of 14 measures: `economy` and `tech` (the diplomatic-weight economic and tech power, DP27), `fleet` (`state.relations.strength`), `pops`, `colonies`, `systems`, `stability` (mean colony stability) and the stockpiles `energy`, `minerals`, `food`, `consumer-goods`, `alloys`, `unity`, `influence`. The score total is not copied: `HISTORY.series({ measure: "score" })` reads `state.score.history`, which `SCORE` already keeps. Rows are ragged by design: a row has one entry per empire that existed in that year, and breakaway empires only appear in later rows. The series is capped at `SCORE.HISTORY_YEARS` (the score table's `victoryYearMax`, 1050), so the two stay aligned; `firstYear` counts the years dropped.
- **Event log.** The log is the union of records that already exist and a short typed list of what had no record. Existing sources, read when the log is built and never copied: `wars.active` and `wars.records` (war declared and ended), `revolts.records`, `events.records` (event chains, with their generated text), `community.history` (resolutions), `actors.records` (awakenings), `actors.crisis` (crisis spawn) and `score.winner` (victory). `state.history.events` holds only the rest, found by comparing the state with `state.history.watch` once a month: colonies founded and taken, ruler changes (election, succession or death; the authority is the detail), federations formed and dissolved, pacts formed and ended, and finished megastructures. Events are dated with the month the change was seen in, so a colony taken and retaken inside one month is missed. Leader deaths other than the ruler's are not logged.
- **War records.** `state.wars.records` already carries sides and joiners, casus belli and goals, start and end, monthly exhaustion samples, battles with ships lost per side, and the peace outcome and terms. `WAR_SUMMARY.list` and `WAR_SUMMARY.detail` shape them for the panels (an active war is shown as a record with `end` -1, outcome `active`). The record does not store the systems occupied during the war, only the systems and colonies transferred at its end.

## Keyframes and jump-to

The worker (not `GameState`) holds a `KeyframeStore`: every `KEYFRAME_YEARS` it stores `STATE.serialize(state)` as an `ArrayBuffer`. A day-0 frame is stored at the start. When `KEYFRAME_MAX` is reached the next record first drops every second frame, so coverage stays even. `jump-to { day }` restores the latest frame at or before the day, drops later frames, then re-simulates in slices of 120 days per loop, posting `jump` progress, and keeps the previous paused state at the end. History and war records are inside the restored state, so they are truncated to the date for free. Determinism (DP12) makes the re-simulated run identical to the original, which `observer.smoke.test.ts` checks by hash.

## Tooltip breakdowns

`MODIFIERS.explain({ state, scope, key })` returns `{ source, kind, value }[]`, one line per registered modifier source that contributes to `key`. It and `MODIFIERS.of` share one walk over the sources (`walk`), so the lines sum to the modifier total. Every source is registered with a label (`NamedSource`) for this.

Line kinds: `base` (a base amount), `modifier` (a source's contribution), `term` (any other formula term) and `clamp` (the remainder left by a limit). `MODIFIERS.balance` adds a `Limits` clamp line when a formula was clamped; `MODIFIERS.catchUp` adds a `Change since last month` line when the displayed value is a stored monthly result that the live state has moved away from; `MODIFIERS.scale` turns modifier values into base-times-factor lines.

`EXPLAIN.answer({ state, scope, key })` answers the worker's `explain` message. Keys that are derived numbers, not modifier keys, are dispatched by scope:

| Scope | Key | Lines | Sums to |
| --- | --- | --- | --- |
| empire | `income:<resource>` | one line per colony, country base, influence modifiers, trade conversion, stations, starbases, factions, megastructures, ship, leader, logistic, edict and army upkeep, outposts | the stored `stock.net` (live lines sum to what the next month settles) |
| empire | `empire-size` | systems, colonies, districts, pops, then each size modifier as base times factor | `COST.empireSize` |
| empire | `naval-cap` | base, modifiers, soldier jobs, each starbase's anchorage | `NAVAL.cap` |
| empire | `fleet-power` | one line per military fleet | `state.relations.strength` |
| area | `research-speed` | 1, `research-speed:all`, the area's modifier | `RESEARCH.speed` |
| colony | `stability` | base 50, happiness (or amenities for gestalt), `stability` modifiers, housing, unity deficit | `colony.stability.value` |
| colony | `happiness` | base, amenities, each happiness modifier weighted by pop share | `colony.stability.happiness` |
| colony | `amenities` | capital, flat amenities, unemployed, buildings and jobs, then the amenities modifier as a factor | `colony.stability.amenities` |
| colony | `amenities-use` | base use, pops, each use modifier weighted by pops | `colony.stability.use` |
| group | `habitability` | planet class preference, species traits, homeworld, planet features, limits | `GROWTH.habitability` |
| group | `job-output:<job>` | base output of the job's first produced resource, each output modifier as base times factor (shortage stage effects are ordinary modifiers) | base output times `ECONOMY.outputMult` |
| any | a `ModifierKey` | the modifier sources only | `MODIFIERS.of` |

The stability formulas in `stability/index.ts` and the income formulas in `economy/index.ts` build their results from the same term lists the explain functions return (`amenityLines`, `balanceTerms`, `producedTrade`, `outputKeys`), so a tooltip cannot drift from the number. The monthly economy sums those terms in the original order, so game results are bit-identical to before the refactor.

`EXPLAIN.fold` merges lines with the same source and kind, sorts by absolute value and folds everything past `TOOLTIP_MAX_LINES` into one `Other` line, keeping the sum.

## Outliner

`OUTLINER.of({ state, empire })` returns six groups in order: colonies (by sector), fleets and army fleets, starbases (by level), leaders (by class), science, construction and colony ships (with their task), and in-progress items (wars, revolts, machine uprisings, event chains, outpost and station projects, megastructure sites, terraforming and species modification). A row is `{ id, label, section, detail, mark, system, x, y }`: `id` is `<kind>:<number>` and selects the object, `x` and `y` are the system's map position for centering (`system` -1 and 0, 0 when the item has no single location). Each group carries its real `total` and at most `OUTLINER_SENT_ROWS_MAX` rows; the panel shows `OUTLINER_GROUP_ROWS` of them before its "show all" toggle.

## Fog view

The view selector is `ViewTarget = { kind: "all" } | { kind: "empire"; empire }`. `FOG.surveyed` gives a per-system mask (all ones for "all", else the empire's `surveyed` set). The snapshot's `systemOwner` is `FOG.owners`, which shows `-1` for unsurveyed systems, and its `surveyed` mask lets the map dim them. `FOG.system` returns a system's bodies (class, size, orbit radius and angle, parent, ring, moons, deposits, habitability for the system's owner or the viewer) and nothing for an unsurveyed system.

## Worker protocol

All messages are in `worker-protocol/types.ts`; the pure builders are `WORKER_MESSAGES` in `worker-protocol/messages`.

| Request | Reply | Notes |
| --- | --- | --- |
| `set-view { view }` | `snapshot`, then `outliner` and `empire-summary` for an empire view | |
| `explain { request: { scope, key } }` | `explain { answer }` | answer lines are folded to `TOOLTIP_MAX_LINES`; `total` is the full sum |
| `history-request { measure }` | `history { series }` | `series.samples` is `Float64Array` years by empires; `measure` may be `score` |
| `event-log-request { before }` | `event-log { page }` | the newest `HISTORY_LOG.PAGE_SIZE` entries with `day < before`, `more` says older ones exist |
| `wars-request` | `wars { list }` | at most `WAR_SUMMARY_MAX` newest wars, `total` is the full count |
| `war-request { war }` | `war { war, detail }` | `detail` is null for an unknown war |
| `score-request` | `score { score }` | latest score rows, winner, victory years |
| `system-request { system }` | `system { view }` | fog filtered for the current view |
| `set-chart-open { open }` | none | while open and an empire is viewed, the worker appends a monthly row of the top-bar numbers |
| `monthly-request` | `monthly-series { series }` | at most `MONTHLY_MAX` rows |
| `panel-request { request: { panel, empire, subject } }` | `panel { view }` | generic table payload, see Panels |
| `set-map-mode { mode }` | `snapshot` | map mode, see [visuals.md](visuals.md); not a game command |
| `jump-to { day }` | `jump { progress }` until done, then `snapshot` | |

Sent every game day: `delta { day, date, battles, tracks? }`, with `tracks` (fleet lanes and progress) only on the last day of a worker batch; see [visuals.md](visuals.md).

Sent every month without being asked: `snapshot` (with `surveyed`, `keyframeDays`, `mapView` and per-system `badges`), and for an empire view `outliner` and `empire-summary` (stockpiles, net income, trade produced).

## Panels

The panels are React components in `src/ui/starreach`; every number and string they show is built in the model, so a component only lays out rows.

**Generic table panels.** `PANELS.of({ state, panel, empire, subject })` (`src/model/starreach/panels`) returns a `PanelView`: a title and sections, each with column headings and rows of `{ text, explain }` cells. A cell with an `explain` request is a derived number; the panel shows it with a dotted underline and a hover tooltip (see below). One builder per panel, grouped by domain: `PANEL_COLONY` (summary with stability, happiness and amenity tooltips, jobs, pop groups with habitability tooltip, districts, zones and buildings, build queue), `PANEL_EMPIRE` (`empire`, `tech`, `traditions`, `politics`, `species`), `PANEL_FLEETS` (`fleets`, `starbases`, `designs`) and `PANEL_RELATIONS` (`diplomacy`, `community`, `market`, `intel`). Shared cell helpers are `CELLS` (`panels/cells`). The panel is asked for an `empire` (the one picked in the empire list) and a `subject` (a colony id for `colony`, unused otherwise), independent of the fog view. The dock re-requests the open panel every month.

**Panels with their own reply.** `wars` and `war` (war list and detail), `score`, `event-log` (newest entry first, paged with `before`: a page ends on a day boundary so no entry is lost between pages; the Newer and Older buttons keep a stack of `before` days), `system` (the orbit diagram with planet discs above a body table, DP49), `history` (yearly series hold regular empires only; `series.ids` names the columns) and `monthly-series` (charts, with the shared `SeriesLineChart`), and the timeline: a year slider (0 to the default victory year, so it also jumps forward) and one button per keyframe, both sending `jump-to`; the top bar shows jump progress until a snapshot at or past the target arrives. Systems, planets and colonies are shown by name everywhere (`NAMES.system`, `NAMES.body`; planets are `<system> <roman numeral>`, moons `<planet> <letter>`), wars as `<attacker> vs <defender> (<year>)`, and days as dates (`CELLS.date`). The snapshot carries `identity` (empire names, colors, homes) because empires born from revolts after the start are missing from the start-time `map`; `StarreachView` rebuilds its map when the empire count changes.

**Layout** (`StarreachView`): a full-bleed map under floating cards (see the design system in `visuals.md`); one slim `TopBar` card (date, pause, speeds 1 to 4, a divider, the selected empire's eight stockpiles as compact chips with the net income colored by sign and kept as the tooltip trigger, the fog selector); a left column with the collapsible `Outliner` card; a right column with the collapsible `EmpireList` card (color, name, latest score, ranked by score) and the `Dock` card (one ghost tab per panel, selected tab tinted; with no panel open it shrinks to its header, Home system button and tabs so the map shows through). Space pauses and 1 to 4 set the speed (`useSpeedKeys`).

**Selection.** Selecting an empire in the list sets the view to that empire (so the outliner fills, and unsurveyed systems are dimmed) and opens its empire panel. The fog selector switches between `all` and that empire. Clicking an outliner row opens the matching panel (`SELECTION.targetOf`: colony row to the colony panel, fleet to fleets, starbase to starbases, war to wars, anything else to the system panel) and centers the map on the row's system.

**Outliner.** Six collapsible groups, `OUTLINER_GROUP_ROWS` (8) rows each at the `outlinerRowHeight` token (`h-7`, 28 px), then a "show all" button for the rest of the up to 200 sent rows. Rows are plain DOM; the 200-row cap and the group fold bound the DOM size, so there is no virtualization (the UI library has none).

**Tooltips.** `ExplainValue` wraps a value in the shared `FloatingTooltip`. Hovering sends `explain`; the lines (at most `TOOLTIP_MAX_LINES` plus `Other`) and the total are shown when the reply matches the request.

**Controls.** Every route ends in the same two views, the system diagram and the colony panel, and every control is a single click.
- Map: drag pans, the wheel zooms, a click (a press that moves at most `clickSlopPx` = 4 px) on the nearest star within `pickRadiusPx` = 12 px opens that system in the System panel and centers it; the cursor becomes a pointer over a star.
- Empire list: selecting an empire also selects its home system and centers the map on it.
- Dock strip, always visible: `Home system` opens the selected empire's home system (`map.homes`), `Back to system` appears in a colony panel opened from a system, `Close (Esc)` closes the panel.
- System diagram: hovering a body outlines it and shows its name and class; a body with a colony has a ring in its owner's color, and a homeworld is always labelled. Clicking a colonized body, or its `Capital` / `Colony N` button in the body table, opens that colony's panel (summary, jobs, pop groups, districts and buildings, queue).
- Outliner: a colony row opens the colony panel, and `Back to system` returns to its system.
- Escape: from a colony panel with a system selected it returns to the system, otherwise it closes the panel.

**Map.** `StarreachMap` takes `surveyed` (stars of unsurveyed systems are drawn at `unsurveyedDim` of their color) and a `focus` (`centerOn` moves the camera and zooms in to at least `focusZoom`).

Not shown, because the data is not kept: systems occupied during a war and ground battles (the war record keeps only the transfers at its end), and the planet disc detail beyond class, size and deposits.

## Constants and sizes

| Constant | Value | Reason |
| --- | --- | --- |
| `KEYFRAME_YEARS` | 20 | DP43: worst-case re-simulation is 20 years |
| `KEYFRAME_MAX` | 16 | DP43: 300 years at 20-year spacing; at about 4 MB each that is the 64 MB the plan accepts |
| Series cap | 1050 years | `victoryYearMax`, so the series and the score history shift together |
| `EVENT_MAX` | 20 000 | Documented: a 300-year run records about 5 000 events (colonies, rulers, pacts, structures), so the cap is four times that; at about 120 bytes each in the serialized state it stays under 2.5 MB per keyframe |
| `OUTLINER_SENT_ROWS_MAX` | 200 | Documented: a late empire has 30 to 60 colonies and 30+ fleets; 200 rows of about 120 bytes keep each group under 25 KB and the six groups under 150 KB a month |
| `PAGE_SIZE` (event log) | 200 | Documented: four screens of a 28 px row list; older entries are fetched with `before` |
| `WAR_SUMMARY_MAX` | 300 | Documented: a 300-year run has a few hundred wars; 300 summaries of about 100 bytes are 30 KB |
| `MONTHLY_MAX` | 600 | Documented: 50 years of the top-bar numbers, 16 values by 600 rows by 8 bytes, 77 KB |
| `JUMP_DAYS_PER_LOOP` | 120 | Documented: about 0.4 s of simulation per 50 ms loop slice at 3 ms a day keeps the progress messages flowing |
| `TOOLTIP_MAX_LINES` | 12 | DP10 |
| `OUTLINER_GROUP_ROWS` | 8 | DP10: eight 28 px rows in each of six groups fill about one 1080 px screen height |
| `LOG_KEEP` | 4000 | See the command log below |
| `LOG_TRIM` | 500 | The log is cut by this many entries once it passes `LOG_KEEP` plus `LOG_TRIM`, so the cut is rare and the cost per command is nil |
| `unsurveyedDim` | 0.25 | Visual: an unsurveyed star stays findable but reads clearly as unknown |
| `focusZoom` | 6 | Visual: the zoom at which one system and its lanes fill about a fifth of the view |

Measured over 40 years of `spiral_2` on the `soak-a` and `soak-b` seeds (two runs in parallel, `HISTORY` and the explain refactors in place; 2026-12-15):

| Measure | soak-a | soak-b | Notes |
| --- | --- | --- | --- |
| Tick time, mean per game day | 7.3 ms | 6.2 ms | `TICK.day` only, 14 400 days; the history step is a few hundred microseconds a month |
| `state.history` serialized, year 10 / 20 / 40 | 57 / 104 / 186 KB | 54 / 96 / 177 KB | series plus events plus watch lists; about 0.3 MB extrapolated to year 300 |
| Recorded events, year 40 | 369 | 306 | well under `EVENT_MAX` |
| Whole `GameState` serialized, year 10 / 20 / 40 | 3.7 / 5.8 / 10.7 MB | 3.7 / 5.8 / 10.5 MB | one keyframe is this size |

## Command log

The keyframe estimate in DP43 (about 4 MB each) was low for a late game: a year-40 state was 10.7 MB, and the command log (`state.log`) was more than half of it. Measured on `soak-a` over 40 years, the log held 7 737 entries at year 10, 16 172 at year 20, 26 146 at year 30 and 38 738 at year 40 (1.1, 2.4, 3.9 and 5.9 MB as JSON). Market trades (51%) and fleet moves (23%) dominate.

`COMMAND_LOG.record` (`commands/log`) is now the only writer. It keeps the newest `LOG_KEEP` (4000) entries: when the log passes `LOG_KEEP + LOG_TRIM` it drops the oldest `LOG_TRIM` (500). 4000 entries are about three late-game years (about 1 300 a year at year 40) and about 0.6 MB, which brings a year-40 state to about 5 MB and keeps the 16-frame budget near the plan's 64 MB. The model never reads the log (it only appends, and the cut depends only on the log length, so replays stay identical); only tests and diagnostics read it, and they read the newest entries.

## Discoveries

Events opens a live list of discoveries with the target, empire, scientist, difficulty and workdays. Anomalies show estimated time to completion. Digs show chapter, clues and time to the next roll. Expand Rewards to inspect chapter receipts. Completed work moves to Event log. Empire view restricts jobs and event-chain receipts to the selected empire. Observer view includes all empires.
