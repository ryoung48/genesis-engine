# Special systems (M24, DP73)

The special, unique, utopia, federations and leviathan systems of Stellaris 4.6.2 (`common/solar_system_initializers/{special,unique_system,utopia,federations,leviathans_system}_initializers.txt`), placed at generation with their bodies, deposits, monsters, ruins and study anomalies. Names, text and art are ours; mechanics and numbers come from the files.

Data: `tables/generated/special-systems.json`, extracted by `scripts/starreach/tables_special.py` (`spawns`, `templates`, `anomalies`, `shipClasses`, `hullClasses`, `constants`). Special deposit rows are appended to `deposits.json` by the same module. The four leviathan systems the guardians module already knew (dragon, dreadnought, technosphere, fortress) and the four new ones (stellarites, horror, hive, wraith) keep their body templates in `system-templates.json` (group `guardian`); `special-systems.json` carries only their spawn odds.

## Spawn rules

Each initializer has a spawn row with `usageWeight` (`usage_odds`), `maxInstances`, `spawnChance` and `scaledSpawnChance`. `SPECIAL_PLACEMENT.assign` (`generation/special/placement`) runs inside `SYSTEM_TEMPLATES.generate`, after the home and neighbour templates and before the random draw, and rolls each row once per galaxy:

| Row has | Probability the template is placed | Source |
| --- | --- | --- |
| `spawn_chance = P` | `P / 100` | `example.txt` (percent) |
| `scaled_spawn_chance = S` | `min(1, S * systems / 10000)`, 1000 systems gives `S / 10` | `example.txt`: scaled by galaxy size, 592 systems and `S = 10` gives 59 % (matches the 2202 save) |
| neither (`usage_odds` only) | `1 - (1 - w / (W + w)) ^ systems`, `w` the row's weight, `W` the summed weight of the random pool | deviation: the game draws these in the same per-system roll as the basic initializers, which makes every row with `max_instances = 1` and `w >= 1` near certain in 592 systems; the 2202 save holds each once |

A placed template takes a random unassigned system at least `avoidHomeJumps + 1` = 3 jumps from every home (constant 2: the plan's "never within 2 jumps of an empire home"), or `guardianSystemMinJumps` = 4 for guardians (existing actor constant). `max_instances` is 1 for every row in scope, so each template appears at most once.

Deviations: the resource-cluster requirement (`crystal-shards` needs `resource_cluster_1`) and the fallen-empire-4 proximity bonus for `planet-with-too-many-moons` are not applied (the model has no clusters and the fallen empires are placed after generation); `spawn_chance` rows keep the file percent.

## Bodies

Templates are extracted with the same machinery as the basic templates (`tables_galaxy.template_sequence`), so classes, sizes, orbits, rings, moons, belts and star class carry over. 13 new planet classes complete the set (`pc_broken`, `pc_machine_broken`, `pc_ai`, `pc_shrouded`, `pc_relic`, `pc_shattered`, `pc_shattered_2`, `pc_crystal_asteroid` as `hive-asteroid`, four ring-world classes, `pc_shattered_ring_habitable`; class files `00_planet_classes_leviathans.txt`, `03_planet_classes_ancient_relics.txt`, `03_planet_classes_events.txt`) and the quaternary star class `sc_quaternary_1` (`stewarts-resolve`). Per-body `init_effect` results are extracted as `ops`: `set_deposit`, `add_deposit`, `clear_deposits`, `set_planet_flag`, `add_modifier`, `add_anomaly`, `prevent_anomaly`. They travel through `BodyDraft.ops` into `state.worlds.systems.specialOps` (body index to ops). `SPECIAL_BODIES.applyBodies` (`generation/special/bodies`) applies deposits after `DEPOSITS.roll` and before the feature roll; `stewarts-resolve` replaces each star's deposits with one of `d_energy_3..7` (`special_system_initializers.txt` 4128-4141).

Deposits the generic table lacked and now has: `arcane-replicator`, `metal-boneyard`, `polaris-city`, `valley-of-zanaam`, `star-mall-promenade-blocker`. `guardian-dragon-hoard` is not added (the dragon template's `init_effect` is not extracted; see Not built).

## Guardians and monsters

`ACTOR_PLACEMENT.place` (`actors/placement`) no longer picks free systems for guardians. It walks the systems and, wherever the assigned template is a guardian template or a special template that lists monsters, creates the guardian actor (`kind: "guardian"`, `type` = template id) and spawns its fleet from the template's `monsters`. This covers the eight leviathan systems plus Zanaam, Polaris, the ghost ship, the locust system, Holibrae, the lone defender, Hauer, the planet with too many moons, the fumongus tiyanki and the crystal shards. The existing `GUARDIANS.month` frees the system and calls `RELIC.guardianSlain` when the fleet dies.

The event-spawned leviathans stand in their system from generation (the files create them when a ship first enters): stellarite one (`leviathans_events_2.txt` 91-131), dimensional horror one (3939-3963), hive five (4657-4700), spectral wraith one design of three (2490-2540; the 650 THz design stands for all). `tables_galaxy.EVENT_GUARDIAN_MONSTERS` holds these.

## Anomalies

`add_anomaly = { category = X }` bodies (`parvus` NANO_SWARM_CAT 6, `ghost-ship` UBUME_BABY_CAT 3, `breachsealer` BREACHSEALER_CAT 1, `unique-4/5/6` UNIQUE_SYSTEM_BATTLE_CAT 5; levels from `common/anomalies/*_anomaly_categories.txt`) get a guaranteed anomaly chain of that level when first surveyed (`SPAWN.surveyed`, `studyChain`). `prevent_anomaly` bodies skip the roll. The category-specific event text (`on_success` events) is not ported: the chain uses the generic anomaly templates at the file's level.

## Ruins and restoration

`dyson-sphere-ruins` (`solar-shell-sphere-ruined`), `science-nexus-ruins` (`research-nexus-ruined`), `sentry-array-ruins` (`watch-array-ruined`), `ring-world-ruins` (four `ring-world-ruined`) and `mega-shipyard` (`orbital-dockyard-ruined`) place unowned sites (`site.empire = -1`) at generation (`MEGASTRUCTURE_RUINS.place`, `megastructures/ruins`). The ruined stages are script-only (never built). `validateUpgrade` accepts the system's owner as the holder (`MEGASTRUCTURES.holds`); the upgrade then claims the site (`site.empire`). The restored stage is the file's: `dyson_sphere_restored` (energy 4000, cost unity 7500 and alloys 20000, 7200 days), `think_tank_restored`, `spy_orb_restored`, `mega_shipyard_restored`, `ring_world_restored` (a ring segment per site), each requiring `tech_mega_engineering` (`possible` blocks). The AI restores through the existing `AI_MEGASTRUCTURES.upgrade`.

## Country-focus flags

`encountered_leviathan` (surveying a leviathan system), `conquered_fallen_empire_world` (colony in a fallen empire's home system) and `curator_insight_obtained` (an active `curator-insight` enclave deal) are raised by `FLAG_DERIVED` providers. That unlocks `exploration-305`, `exploration-405` and `exploration-600`. `exploration_focus_220` stays deferred (`tech_wormhole_stabilization` is not in the model); `conquest_focus_515` stays deferred (no reanimation project).

## Not built

- Excluded initializers and reasons are in `REPORT.md` under `special-systems`: nomad (M37), First Contact story systems (M23), cosmic-storm systems (excluded), origin start systems and events-only systems (M18, M34), the sealed surveillance system, enclave seats (the enclaves module), `central_crystal_init_01` (void dweller origin, M18).
- The shattered ring, fear of the dark and galactic doorstep origin starts are built (ORIGINS24); see `origin-chains.md`. Fear-of-the-dark reactive events 6030-6099 are not.
- Prescripted countries (`com_sol_system`, `ai_sol_system`, `overlord_*`, `une_deneb_system`): the model has no prescripted empires.
- Planet modifiers (`add_modifier` rows), planet flags consumed by story events, `random_list` deposit picks other than the stewart stars, and the per-category anomaly and `on_destroy` event chains.
- Guardian-kill rewards beyond `relics.json` (only the dragon has a relic row): the other kill events are not ported.
