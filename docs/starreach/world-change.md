# Changing the galaxy during play (world change)

Stellaris scripts reshape the map after generation: `spawn_system` (116 call sites in 4.6.2 events, effects and initializers), `add_hyperlane` (77) and `remove_hyperlane` (2), `spawn_planet` (76), `remove_planet` (45), `set_planet_size` (24), `set_star_class` (16) and `change_pc` (574). This is the one foundation that does it. Existing ids never shift: systems, bodies, lanes and colonies are only appended; a removed body keeps its index with class `removed`.

Code: `src/model/starreach/world-change/` with three domains, each `{index.ts, types.ts}`. Test: `src/test/starreach/world-change.smoke.test.ts`.

## API

| Call | Source effect | What it does |
| --- | --- | --- |
| `WORLD_SYSTEMS.spawn({ state, origin, initializer, hyperlane, distance?, jumps?, orientation?, direction? })` returns `{ system, bodies }` | `spawn_system` | Finds a spot, builds the system from the initializer template with the generator's own code, rolls deposits, special-body ops and features, appends it everywhere, and with `hyperlane: true` links it to the nearest system |
| `WORLD_LANES.add({ state, a, b })` / `remove` / `has` / `resize` | `add_hyperlane` / `remove_hyperlane` | Appends or drops a lane and rebuilds the CSR. `add` returns false for a self lane, an unknown system or an existing lane. `remove` also drops matching bypass records and cuts routes (below) |
| `WORLD_BODIES.spawn({ state, system, classId, placement, deposits, size?, ring?, parent? })` returns the body id | `spawn_planet` | Appends a body (planet, asteroid, moon with `parent`) with the listed deposits only, as the script gives them. `placement` is `absolute` (orbit, angle) or `offset` from an anchor body (`orbit_distance_offset`, `orbit_angle_offset`, degrees) |
| `WORLD_BODIES.remove({ state, body })` | `remove_planet` | See "Removing a body". Returns false for a star or an already removed body |
| `WORLD_BODIES.setSize({ state, body, size })` | `set_planet_size` | Sets the size (capped at 255, the column width); a colonizable body gets its district slots recomputed |
| `WORLD_BYPASSES.spawnNatural({ state, system, bypassType })` | `spawn_natural_wormhole` | Only `entropy_wormhole` (the hyperthermia core): records a wormhole end; ends in a `hyperthermia` system (node) and any other system (nexus) are joined by `wormhole` bypass records and lanes |
| `WORLD_BODIES.setStarClass({ state, system, starClass })` | `set_star_class` | Sets `systems.starClass` and the class of each primary star body from the star class's `bodies` list |
| `WORLDS.changeClass({ state, body, to, clearBlockers, rerollDeposits })` (existing) | `change_pc` | Planet class change; also used by terraforming and the planet killers |

`origin` is a system id or `"center"` (a `spawn_system` with no system scope, such as `spawn_hyperthermia_systems`, measures from the galaxy centre).

The initializer is a template id of `special-systems.json` or `"random"` (a basic or special-star template, drawn as in generation). Initializers a script spawns are listed in `scripts/starreach/tables_special.py` `RUNTIME_SYSTEMS` (group `runtime`): they are templates only, with no row in `spawns`, so generation never places them. Today it holds `frenzied-voidworms` and `hyperthermia` (M43e); a milestone that needs another initializer adds it there and re-runs the extractor.

Shared pieces reused, not copied: `SYSTEM_TEMPLATES.draftOf/packOne/inNebulaAt/config` (the same `buildSystem` and `pack` as generation), `BODIES.extend` (the one column-growth routine, also behind `BODIES.add`), `DEPOSITS.rollInto`, `SPECIAL_BODIES.applySystem`, `PLANET_FEATURES.rollOne`, `PLANET_EFFECTS.destroyColony`, `MATRIX.growRows`, `EVENT_ROLLS.rng`.

## Placement (`spawn_system`)

Parameters the files use: `min_distance`, `max_distance`, `min_jumps`, `max_jumps`, `min_orientation_angle`, `max_orientation_angle` (min above max wraps through 0, `330 .. 120` is a 150 degree arc), `direction` (`rimwards`, `left`, `right`), `hyperlane`, `is_discovered`, `initializer` (a name, `random` or a script variable), and an `effect` block (lanes, flags, targets).

- Attempts: up to 15 draws (`SPAWN_SYSTEM_ATTEMPTS`, `common/defines/00_defines.txt:1364`); a draw is an angle in the arc and a distance in the window from the origin. A spot is accepted when no system lies within 10 (`SPAWN_SYSTEM_BUFFER_DISTANCE`, line 1362) or when it is one of the last 2 attempts (`ALLOW_UNACCEPTABLE_SYSTEM_THRESHOLD`, line 1366), and the jump bounds hold. After 15 failures the system goes to the centre of the galaxy (line 1364).
- Jumps: the new system's jump distance from the origin is 1 plus the lane distance of its nearest system. `max_jumps = 0` is unbounded (call sites such as `origin_spawn_system_effect`, `01_start_of_game_effects.txt:4067-4072`, give `max_jumps = 0` with `hyperlane = yes`, which only makes sense as no bound).
- `hyperlane = yes` (the default in the files: call sites without the key, such as the precursor homeworlds `precursor_events.txt:981`, must stay reachable) adds one lane to the nearest system. The script's own `add_extra_hyperlane_to_spawned_system_effect` (`00_scripted_effects.txt:4312-4400`) adds a second lane within 10, 15 or 25 units. `hyperlane = no` adds none; the caller adds the lane the `effect` block asks for (`WORLD_LANES.add`).
- RNG: spawns draw from `EVENT_ROLLS.rng` keyed by day and system count, never from the main stream, so a game that spawns nothing is byte-identical to before.
- Not set by `spawn`: `is_discovered`, `set_visited` / `set_surveyed` (the model has only the per-empire `knowledge.surveyed` flag, see Needs approval), runtime star flags, `save_global_event_target_as`.

## What grows when a system is added

Every one of these gets one more entry, appended; the tests compare each length:

- `galaxy`: `systemCount`, `positions` (2 per system), `partitionOf` (-1), `systemOwner` (-1), `laneAdjOffset` (+1), and `lanes`, `laneCount`, `laneAdjList` through `WORLD_LANES`.
- `worlds.systems`: `count`, `firstBody`, `bodyCount`, `starClass`, `template`, `inNebula`, `homeEmpire` (-1), `neighborOf` (-1), `belts`, and `specialOps` for its bodies.
- `worlds.bodies` (all 12 columns plus `classId`), `worlds.deposits` (`deposits`, `blockers`, `districtSlots`, `generatorCap`, `miningCap`, `farmingCap`) and `worlds.features`: the system's bodies are one contiguous block at the end, so `firstBody` and `bodyCount` stay valid.
- `knowledge.surveyed`: a flat empires x systems array. Its stride changes, so it is rebuilt row by row and old entries keep their meaning.
- `sectors.systemSector` (-1).
- Derived and rebuilt on read, so nothing to grow: fog masks, map badges, traffic, battle views, `NAMES.system` (from the index). `events.rolled` grows lazily by body. Keyframes and history snapshots are whole serialized states, so they carry the new sizes.
- Caches keyed on topology: `MEAN_LANE_LENGTHS` in `fleets` is keyed on the `lanes` array (a new array on every lane change); the fallen-empire border cache in `actors/fallen` also keys on `laneAdjList`. Day-keyed caches (`research/poor-targets`, `actors/fauna/ai`) are stale only within the day of a change.

## Lanes

`remove` rebuilds from the lanes that remain. A fleet already crossing the removed lane finishes its jump (`route[0]` with `travelLeft > 0`); any other part of a route that crosses it is cut there, the last kept step becomes a stop and the AI reorders next turn. Bypass records for the pair (`state.actors.bypasses`) are dropped; relays and gateways reconnect on their monthly step when the megastructure still stands.

`ACTOR_LANES.link` is gone: bypasses call `WORLD_LANES.add`, which no longer stores a duplicate lane when the systems were already linked.

## Removing a body

The body keeps its id and becomes class `removed`; its moons go first. Then, in order: colonies on it are destroyed with `PLANET_EFFECTS.destroyColony` (pops zero, buildings, queue and armies gone, listed in `apocalypse.razed`); deposits and features are cleared (`BODIES.remove`); the parent's moon count drops; stations on it, territory projects, terraform projects, megastructure sites with their overclocks and cooldowns, apocalypse body modifiers and orders, orbital rings, origin-chain ring colonies and event chains that point at it are removed. The red giant script dismantles the station first and clears deposits itself (`infernals_1_events.txt:1400-1425`); doing both is idempotent.

## Map UI

The worker resends `{ type: "map" }` just before the next snapshot when `galaxy.lanes`, `galaxy.positions` or `galaxy.homes` is a new array or a star class changed (`mapChanged` in `starreach.worker.ts`), also after `jump-to`. `useStarreachSim` applies the new map together with that snapshot, so per-system arrays always match the map. `StarreachMap` rebuilds the scene and restores the camera (`SceneHandle.pose`, `setPose`).

## Workarounds waiting for this API

The first user converted is the frenzied voidworm nest (`voidworms/frenzied`, `origin_events_grand_archive.txt:1279-1296`). The rest still use a free existing system, a system placed at generation or nothing; each cites the source call.

| Where the workaround is | Source call that needs the API |
| --- | --- |
| `docs/starreach/distant-stars.md:14`, `LCLUSTER_LAYOUT.append` (generation) | nine `spawn_system` calls, `distant_stars_events_3.txt:1621-1717` |
| `docs/starreach/distant-stars.md:38` (sealed systems, star crazy, Vechtar, generation ship) | `distant_stars_events_2.txt:40,48,774,2678` |
| `docs/starreach/unplugged.md`, tomb systems, legacy core and periphery (done in M45b: `UNPLUGGED_LEGACY.create` spawns them with `WORLD_SYSTEMS.spawn`) | `unplugged_effects.txt:8,46,55,64,73`; legacy core and periphery `01_start_of_game_effects.txt:4925-4990` |
| `docs/starreach/infernals.md:34,48`, `tables_special.py:104-106` (`red_giant_lusus`, `hyperthermia_system`) | (M43d: Lusus, `spawn_planet`, `remove_planet`, `set_planet_size`, `set_star_class` now run through the API in `infernals/world` and `infernals/lusus`; removed bodies are skipped by `generation/systems` `systemPlanets`) Lusus `infernals_1_events.txt:1940`; six hyperthermia systems `infernals_effects.txt:7-72`; `spawn_planet`/`remove_planet`/`set_planet_size` `infernals_1_events.txt:872-1130,1271-1316,1400-1496,1643`; `set_star_class` `origin_events_infernal.txt:53`, `infernals_effects.txt:183` |
| `docs/starreach/paragons.md:56`, Exakeides crash site "no system initializer" | `paragon_initializers.txt:21,32,43`; `paragon_events_3.txt:2677` |
| `docs/starreach/psionics.md:32`, `tables_special.py` exiled, mindwarden and buffer systems | `shroud_initializers.txt:126-236`; `sol_initializers.txt:4402`; `origin_events_shadows_shroud.txt:85,99,122` (`move_system`); `shroud_shadows_scripted_effects.txt:2585` |
| `docs/starreach/grand-archive.md:42`, black needle base, treasure and Ness systems | `grand_archive_effects.txt:1985,2240,2278,2504,2554` |
| `tables_special.py:62-63,65-66,68-69,78-89`, systems an event creates | `distant_stars_events_2.txt:774,2678`; `nomads_events_1.txt:18218`; `country_events_1.txt:4071,4183,4201`; `ancient_relics_arcsite_events_2.txt:8600`; `first_contact_dlc_events.txt:6510,6789`; `origin_events_2.txt:2452,2542,2780,2875`; `origin_events_1.txt:49-70` |
| `docs/starreach/archaeology.md:23`, rubricator, Zrocursor, last Baol, vultaumar and other precursor systems | `ancient_relics_arcsite_events_1.txt:498,1870,4072-4145`; `precursor_events.txt:981,2214,3702,4994,6266`; `crisis_events_1.txt:1640`; `crisis_events_3.txt:1465,3984` |
| `megastructures/index.ts:299` (`BODIES.remove` for ring splitting) | `remove_planet`, `megastructures/` ring conversion scripts |
| `tables_special.py` `scion_fallen_*`, `overlord_system_8`, `hunter_of_the_dark` | `origin_events_1.txt:49-70`; `origin_events_3.txt:1566,4706` |

Out of scope by the user's rule (Astral Planes, Cosmic Storms): `astral_rifts_1_events.txt:396`, `03_projects_cosmic_storms.txt:25`, `precursor_events_cosmic_storms.txt:3429,3814`, `cosmic_storms_events_1.txt:4542-4596`.

## Needs approval

These are engine rules the game files do not show. Each is built the simplest way and can be changed in `world-change/systems`.

1. Direction frame. `direction = rimwards | left | right` with an orientation arc is used 14 times (`shroud_initializers.txt:126-236`, `00_scripted_effects.txt:7772-7803`). Built: the arc is measured from the outward radial direction of the origin (rimwards), +90 degrees (left) or -90 degrees (right); with no direction it is measured from the +x axis, the reading the L-cluster layout already uses.
2. A `spawn_system` with no distance window (56 calls, such as `country_events_1.txt:4071`). Built: anywhere within the galaxy radius of the origin.
3. `hyperlane = yes` links to one nearest system. The files show that the engine adds at least one lane and that a script adds a second (`add_extra_hyperlane_to_spawned_system_effect`); the lane count is not in the files.
4. `max_jumps = 0` read as unbounded, and the jump distance measured through the nearest system.
5. `is_discovered`, `set_visited`, `set_surveyed`: the model has one per-empire flag, `knowledge.surveyed`, which also reveals bodies and owners. Stellaris separates discovered, visited and surveyed. Nothing is set by `spawn`; the frenzied nest is not revealed to its owner by `root = { set_visited = prev }` (`origin_events_grand_archive.txt:1291-1293`). Proposal: add a `discovered` set to knowledge before the next user needs it; effect: the owner sees the nest on the map before surveying it.
6. Runtime star flags (`set_star_flag`, 517 uses) are not stored; template flags are read from the template row. Proposal: a per-system flag store beside `worlds.systems`.
