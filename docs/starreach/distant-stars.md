# Distant Stars, L-gates and the L-cluster (M25, DP74)

Source: Stellaris 4.6.2 `common/solar_system_initializers/distant_stars_initializers.txt`, `common/bypass/00_bypasses.txt`, `events/distant_stars_events_3.txt`, `common/special_projects/00_projects_distant_stars.txt`, `common/anomalies/95_anomaly_categories_distant_stars.txt`, `common/event_chains/00_event_chains_distant_stars.txt`. Tables: `distant-stars.json` (`scripts/starreach/tables_distant_stars.py`), plus the 41 initializers in `special-systems.json` (group `distant-stars`) and the 49 story rows in `projects.json` (`story: true`: 47 projects and the two research rows `lgate-activation` and `lcluster-clue`).

## Placement (generation)

The Distant Stars initializers use the M24 machinery (`generation/special/placement`). Two changes for repeating rows:

- Rows with `max_instances > 1` (L-gates, mining drones, amoebas, crystals) draw once per open system and cap at `max_instances` after the chance gate. L-gates: `distantstars_init_00` (`usage_odds` 2, `max_instances` 9, `scaled_spawn_chance` 10) plus the guaranteed `distantstars_init_06` (`spawn_chance` 100). The file zeroes the odds when `any_neighbor_system` holds an `lgate_base` or `gateway_ruined` (`distant_stars_initializers.txt` 4051-4062): the `spaced` flag skips systems next to a placed gate.
- Special templates with `neighbor_system` entries (the ratling pair) now resolve their neighbors after assignment (`SYSTEM_TEMPLATES.generate`).

## L-cluster region

The file spawns the cluster at opening (`distar.11000`). The model cannot add systems after generation, so `LCLUSTER_LAYOUT.append` places the nine systems (`lcluster-1` nexus at 550-560 from the core, angle 44-46, then the rest from their parents at the file's distance and angle ranges) at generation, linked only by the file's eleven hyperlanes. No lane reaches the galaxy until a gate is activated; `ACTOR_PLACEMENT.free` skips unreachable and special systems.

## Opening

`state.lcluster` (`LCLUSTER`, `lcluster/`). Per empire: encounter (a surveyed gate system) starts the chain; clues 0-7 (`counterMax` 7). Clue sources: the repeatable research `lcluster-clue` (engineering, 2000 + 5000 per level, `tech_repeatable_lcluster_clue`), the `pop_lcluster_event` rider on anomaly events (6 of 382 anomaly events, 30 percent each), and the DS projects that call `generate_lcluster_clue`. Seven clues finish the chain; research `lgate-activation` (physics, 6000, `tech_lgate_activation`) then lets an empire owning a gate start the `lcluster` project (180 days). The AI starts it once the year reaches `midGameStart` (the file's `AI_wait_days`).

`LCLUSTER.open` (file `distar.10950`): the opener's gates and the nexus activate, `lgate` bypasses (zero travel, `ftl_multiplier 0`) link each active gate to the nexus, other empires' running chains liquidate `clues x 500` engineering and energy. Outcomes (`distar.8000`, weights 50/30/30/30):

| Outcome | Effect here |
|---|---|
| gray-tempest (50) | every gate activates; hook `gray-tempest` for M52 |
| dragons (30) | every gate activates; hook `lcluster-dragons` |
| gray-goo-empire (30) | every gate activates; hook `gray-goo-empire` |
| empty (30) | remaining gates activate one at a time, every 200 days + random 500 (`distar.10960`) |

## Story runtime

`DISTANT_STARS` runs the compiled DS event rows (`events`, 122, closure depth 5 from the projects and categories) through the M22/M26 situation ops: resources, monthly resources, modifiers, flags, follow-on events and scripted ops. Projects still use their success callbacks. Discovery categories share the general survey roll. When a discovery has no compiled operation bundle, its Distant Stars handler can supply the result. The previous independent chance of a clue on arbitrary anomalies has been removed.


## Not built

- Gray tempest crisis body (M52 hook), the Dessanu gate-builder empire (flag only), young dragons and their country (flag only), the artifact action `artifact_lgate_clue` (M29 artifacts).
- Planet-scope DS effects: `scripted:deposit:*`, `scripted:tech:*` grants, `scripted:leader-xp`, planet and country flags consumed by the story events, the story text of the 21,800 event lines.
- DS categories with unsupported spawn conditions weigh 0 (31 of 64 have no compiled weight).
- Sealed system stories, star-crazy, Vechtar and generation-ship chains.
- `tech_lgate_activation` and the clue repeatable are cost projects, not technology rows (the technology table cannot express flag gating).
