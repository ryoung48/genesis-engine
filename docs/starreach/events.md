# Discoveries, first contact and special projects

## Discoveries

Surveying a body queues one global opportunity. Forced placements take precedence. Eligible bodies roll first for archaeology. A site branch suppresses the anomaly roll even when no site is eligible. Anomalies use 5% plus 0.25 percentage points per previous miss, multiplied by the surveyor's discovery modifier. A placement resets the miss counter. An empty pool or null result leaves it unchanged. The weighted category supplies difficulty, eligibility and repeat limits. Every regular empire uses human discovery eligibility.

Anomalies and digs reserve a science fleet and its scientist. Work stops during travel and resumes after reassignment. Anomaly progress increases by modified research speed divided by the days for the current scientist level minus difficulty. The signed table ranges from 20 to 5,760 days with 120 at equal level. Completion grants 50 base XP and resolves the selected outcome automatically. There is no extra failure roll.

[Archaeology](archaeology.md) uses generated chapters. Both kinds of work save progress and receipts, then move to the event log on completion. See [coverage](discovery-coverage.md) for source evidence and limitations.

## First contact

When two empires meet (`RELATIONS.contact`, which also covers breakaway empires), each side gets one chain, found by diffing the contact matrix against `state.events.contacted` once a month. The first step asks the empire to approach friendly, cautious or hostile. The choice writes an opinion record on the other empire's view of it through `OPINION.add`: `first-contact-warm` (+75, decay 0.5) for friendly, `first-contact-hostile` (-250, decay 1.5) for hostile, none for cautious. It also sets the roll difficulty: friendly 5, cautious 7, hostile 2 (`common/first_contact/00_first_contact.txt`).

The chain then rolls every 110 days (`FIRST_CONTACT_DISCOVERY_DAYS_AI`): `d10 + insights − difficulty`. A total of 10 or more finishes the stage. A total of 0 or more adds 1 insight and 5 or more adds 2. The second step is a share or guarded exchange that pays one of the rewards below.

## Contact and project rewards

| Kind | Effect | Size |
| --- | --- | --- |
| resources | one resource, minerals, energy, food, alloys, a research type, or unity | 3-12 months of current net income by level 1-10, at least 10 per month |
| tech | banks progress toward a random offered tech in a random area | 10-40 % of that tech's cost by level |
| modifier | a timed modifier from a fixed key list through `EVENT_MODIFIERS.source`, empire and area scope | ±5-20 % for 10 years |
| deposit | a district deposit (energy, minerals, food) on the chain's body | size cap `ceil(level / 3)` |
| blocker | clears a random blocker on the chain's body | one |
| ship | commissions the best hull among battleship, cruiser, destroyer, corvette whose alloy cost fits 12 months of net alloys | one ship at home |
| leader | recruits a random class leader at level 2-4, over the class cap if need be | one |
| nothing | an empty find | none |

A reward that does not apply (no body, no blocker, no hull in budget) falls back to minerals at the same scale. First-contact templates use only resources, tech, modifier and nothing.

## Contact and project choices

The AI weights each option by the empire's ethics: `max(0.1, 1 + 0.5 × Σ(stance affinity × ethic points))`, where fanatic ethics count double. The score is expected gain minus loss, where losses weigh 2 for personalities with `bravery < 1`; the ethic weight multiplies a positive score and divides a negative one. `AI_EVENTS.step` runs monthly and issues `choose-event-option` commands, so every choice is in `state.log`. Expected values price each reward kind in months of income (tech 24, deposit 24, blocker 12, ship 12, leader 18).

## Special projects (M19, built)

A project is a chain of kind `project` (one template per kept row of `common/special_projects/00_projects_1/2/3.txt`: 219 of 238, society 156, physics 26, engineering 37; those needing military ships, transports or armies are excluded). `EVENT_PROJECTS` (`events/projects/`) owns the rules:
- Start: when an anomaly or site choice resolves, a keyed roll (`project:<chain>:<step>`) starts a project with chance 66/382 = 0.173 after an anomaly and 14/383 = 0.037 after a site (the counts of `start_special_project` in the 4.6.2 events), inheriting the chain level and system.
- Work: the project's `requirements` decide who works it (`shipRole`: survey, construction, transport, military). That ship is sent and the project progresses only while it is on site; a survey ship needs its scientist. A project without a ship requirement progresses on its own from the day it opens. Minimum ship counts, fleet power and leader skill or trait requirements are not modelled. Per-day progress is `mult / days` for a fixed-time project, or `mult x max(incomeFloor, net research in the department) / 30 / cost` for the 65 cost-based ones. `mult = max(0.1, 1 + research-speed:<department> + research-speed:all) / baseProgress` with `SPECIAL_PROJECT_BASE_PROGRESS` 1 (`00_defines.txt` 960). A project never fails.
- Finish: the chain waits in `awaiting` and takes its one option; the outcome is the department's success table (Documented; the files run per-project effects and we only ship the department's reward mix) and the scientist of the working ship gains `LEADER_SCIENTIST_SPECIAL_PROJECT_EXPERIENCE` 100 (`00_defines.txt` 855).
- Not used: `SCIENCE_SHIP_SPECIAL_PROJECT_DIST` (a ship on site counts as in range) and `timelimit`.
Tables: `scripts/starreach/tables_enclaves.py` writes `projects.json`. Tests: `src/test/starreach/special-projects.smoke.test.ts`.

## Where it lives

`src/model/starreach/events/` holds `EVENT_CHAINS` with submodules `discovery`, `rolls`, `templates`, `spawn`, `work`, `choices`, `rewards`, `text`, `modifiers` and `records`. `src/model/starreach/ai/events` is the AI step. Tables: `scripts/starreach/tables_events.py` writes `tables/generated/events.json`; the text tables are hand-written. Tests: `src/test/starreach/events.smoke.test.ts`, which also writes `stats/starreach/events-unit.json`.
