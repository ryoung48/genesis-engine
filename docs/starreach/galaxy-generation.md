# Galaxy generation

`STARREACH_GENERATION.create({ seed, shape })` builds a 1000-system galaxy with 15 empires, the largest Stellaris size. It follows Stellaris' files for shapes, hyperlane rules, star classes, system templates, planet classes and deposits, and rebuilds engine behavior (the code Stellaris keeps out of its files) from the file knobs. Where a value is ours rather than the files', the table below says so.

The 15 empires are rolled first (species by `SPECIES.roll`, government by `GOVERNMENT.roll`, origin by `EMPIRE_TYPES.roll`; see [society.md](society.md)), because home planet class and habitability read each species. The steps then run in this order.

## Pipeline

1. **Star placement.** Polar sampling inside the galaxy radius, by shape:
   - *elliptical*: the radius is `R x U^0.6`, which thins density toward the edge.
   - Arm shapes (*spiral_2/3/4/6, bar, starburst, spoked*): the stars lie on `num_arms` arms spaced `seperation` degrees apart. A point at radius `r` on arm `k` has angle `k x seperation + tightness_winding x r / R x 360` plus `U(-width/2, width/2)`, then a radial and tangential jitter of `U(0, fuzz)`. 8 % of arm-shape stars are drawn from a rim band instead, `U(0, 0.8 x lane cap)` wide just outside the core, so the arms stay joined around the hole.
   - *ring* and *cartwheel*: an annulus whose radius is normal around `(offset + width/2) x R` with sigma `width x R / 8`, cut at 3 sigma. Cartwheel puts half its stars on the ring and half on its arms.

   **Empty galactic core.** Every shape has a disc of `core_radius_perc x R` (0.2-0.3 R) with no stars, as in Stellaris maps; every `num_stars_core_perc` in the 4.6 files is 0. The files hold no explicit rule: the 4.6 `GALAXY_GENERATION_CENTER_DUMMY_POINTS` define (`common/defines/00_defines.txt` line 806) describes dummy points that "occupy empty space" while relaxing, which is how the core stays empty. A candidate or relaxed position inside the disc is rejected, and the relaxation adds 256 dummy points on a ring at 0.85 x the core radius so edge cells do not bulge into the hole. A shape with `num_stars_core_perc` above 0 would keep its core stars (no shape does).

   A candidate closer than `stars_min_dist` to an accepted star is rejected, and any star farther than 0.8 x the lane cap from the main set is resampled so the lane graph is connected. One round of Lloyd relaxation (`d3-delaunay`) follows, with 256 fixed dummy points on a ring at 1.1 R so edge cells stay bounded.
2. **Home systems.** Shuffle the systems with `SharedRng`. Accept a candidate as a home if its squared distance to every accepted home is at least `countries.ideal_sq_dist_between` (75 map units). If fewer than 15 are found, repeat with the minimum (50 units). If that also fails, reroll placement with `seed + 1`.
3. **Hyperlanes.**
   1. Delaunay triangulation, dropping every edge longer than the lane cap (50 units) and every edge whose segment passes through the empty core.
   2. Partitions: grow a home partition breadth-first from each home to 8-15 systems, then grow open-space partitions depth-first of 4-10 systems. Inside a partition every remaining edge is kept; between two touching partitions keep 2-4 edges, shortest first.
   3. Pruning: try to remove the longest 50 % of edges (ours, fitted to a real 4.6.2 galaxy; the files say 15 %, see "Lane density against a real 4.6.2 galaxy"), but only if an endpoint has at least 4 lanes and the two endpoints stay within 20 hops of each other.
   4. Connectivity: while more than one component remains, add the shortest Delaunay edge between components.
   5. CSR adjacency through `GALAXY_TOPOLOGY.buildLaneCSR`.
4. **System contents.**
   - **Home systems.** Each home draws one of the six `random_empire_init_01` to `_06` templates uniformly (`empire_initializers.txt` lines 20, 146, 280, 428, 532, 673; the files give them no `usage_odds`, so uniform is ours; the 2202 save holds five of the six on ten homes). They differ in star randomizer (`rl_starting_stars`; `_05` `rl_trinary_stars`; `_06` `rl_binary_starting_stars`), belts and layout, so 5 of 10 real homes and about 47 % of ours are multi-star. Every template holds the homeworld (size 18-21, class = the species' ideal class; in `_03` it is a moon of a gas giant) and non-colonizable worlds, asteroids and gas giants.
   - **Neighbors.** The entries are resolved once lanes exist: an unowned system 1-3 jumps away gets `neighbor_t1_first_colony` (the first guaranteed colony) and chains `neighbor_t2`; another gets `neighbor_t1`, which chains `neighbor_t2_second_colony` (the second guaranteed colony) 1-3 jumps further. That is four neighbor systems per home, as in the save (`empire_initializers.txt` lines 787-1000). The files give only `hyperlane_jumps = { min = 1 max = 3 }`; the distance is drawn as the saves show, not uniformly: in both observer saves (2203 minimal, 2202 all-DLC) the 40 `neighbor_t1` and `neighbor_t1_first_colony` systems sit 1 jump from their home in 29 cases, 2 jumps in 10 and 3 in 1, so `findNeighbor` draws among the distances that have a free system with weights 29 : 10 : 1 (`NEIGHBOR_DISTANCE_SAVES`). The earlier uniform draw put the first colony 2-3 jumps away in two thirds of the homes (12 seeds, 180 homes: 33 / 34 / 33 %), which delayed the first colony target by two outpost chains; the draw now gives 64-69 % / 29-33 % / 2-3 %.
   - **Other systems.** Each picks one of the 14 random-system templates (11 basic, 3 special-star) by `usage_odds` and a star from its randomizer by star-class `spawn_odds`.
   - **Orbit geometry.** Entries execute in order; `count` repeats; `moon` entries and nested `planet` entries orbit their host (`example.txt` lines 86-109, 128-129; `misc_system_initializers.txt` lines 478-525 and 591-661 for the star-hosted ones). Four rules are engine code and come from the 2202 save, not the files:
     - A body picks its class at the running radius *before* its own `orbit_distance` is added, and then advances the radius. `basic_init_01` places planets at 65, 85, 105 (step 20) and picks their classes at 45, 65, 85.
     - Stars advance the radius like planets: `binary_init_02`'s partner sits at 240 and the later `change_orbit = -210` returns the radius to 30; `trinary_init_01`'s three stars sit at 25, 32.9 and 42.6.
     - A `change_orbit` written inside a `planet` block sets where that body's satellites start (moon orbits read 13 = 10 + 3 and 15 = 10 + 5); it does not move the system radius. A standalone `change_orbit` does.
     - A moon picks its class at its host's pick radius minus the host's satellite offset (10), which matches the moon class mix per host orbit in `basic_init_01`, `_02`, `_03` and `_05` (for example all moons of the planet at 65 are molten). A planet nested in a star block starts its radius at the star's offset and picks at the radius before its own distance, so it is banded relative to that star.
   - **Class picks.** A planet with class `random` picks among classes whose distance range contains the pick radius, weighted by the class `spawn_odds`, the star class override and `colonizable_planet_odds`. A class that names a random list (`binary_init_02`'s `rl_unhabitable_planets`, `00_planet_classes.txt` line 1806) is picked uniformly with no band; the save shows frozen worlds at 75 around the partner star. Gas giants cannot be moons.
   - **Nebulas.** Discs placed by rejection sampling at `nebula_size / 2` radius; systems inside are flagged.
5. **Deposits and blockers.** Described below.
6. **Planetary features.** Described below.
7. **Species and habitability.** Described below.

## Deposits and blockers

The deposit rules are written up in [stellaris-empire-distributions.md](../celestial/stellaris-empire-distributions.md#planetary-resources-commondeposits); this section only states how the generator uses them.

- Colonizable bodies get `5 + 0.2 x size` guaranteed rolls and `2 + 0.2 x size` rolls that can come up null. Each roll picks among deposits whose `potential` holds, by `drop_weight` with its modifiers; categories already used are down-weighted by 0.25. A planet's rural district cap per category (generator, mining, farming) is the sum of its deposits' bonuses, clamped to 1-15.
- Non-colonizable bodies and stars get one roll among the orbital and strategic deposits plus the null deposit (weight 100, never on a star). Every non-null, non-blocker weight is multiplied by `RESOURCE_ABUNDANCE_DEFAULT` (2). The file's null potential reads `is_primary_star = no` (`00_null_deposit.txt` lines 5-9), but in the 2202 save every star, binary partners included, carries exactly one deposit, so every star counts as primary here.
- Homeworlds take the guaranteed treatment and no blockers, and are topped up to the starting capital's district counts (3 generator, 4 mining, 4 farming).
- **Starting deposits.** After the roll, each home system runs `generate_home_system_resources` (`01_start_of_game_effects.txt` lines 5-176, called from every home initializer: `empire_initializers.txt` lines 39, 165, 299, 443, 547, 688). It clears the deposits of every non-colonizable body in the system, then sets in order, each on a uniformly chosen body (moons, asteroids and secondary stars included) that holds no starting deposit yet: energy 5 on the primary star; energy 5 on a star (not red giants or black holes), molten world or gas giant; minerals 5 twice on an asteroid, barren, cold barren, toxic or frozen body; energy 2 or 3 (50/50) on the energy hosts; minerals 2 or 3 (50/50) on the mineral hosts; and two research deposits of size 3 then 2 on a gas giant, toxic, frozen, cold barren or barren body or a star, which is society on toxic, physics on barren or a star, and engineering otherwise. A step with no eligible body does nothing. Real homes carry 7.9 deposits worth 29.7 (always 8 in 9 of 10 homes); ours 7.91 and 29.7.
- **Blockers** join the same roll pool on colonizable bodies, with their own weights. Nine are kept: 3 large (slots -2, cleared for 500-1000 energy in 270 days with a tier-2 society tech) and 6 small (slots -1, gated by wet, dry or cold climate, 500 energy, 180 days, a tier-1 tech). A weight is multiplied by 0 when fewer than 2 district slots would stay free; the pool starts at one slot per planet size (12-25), so this seldom binds. After the rolls, two top-ups run: while a planet has fewer than 1 blocker and some blocker is allowed, add one; while it has fewer than 3 non-null, non-blocker deposits, add one. The guaranteed colonies roll blockers like any world. Clearing is in [economy.md](economy.md#blocker-clearing).

## Planetary features

After deposits, each non-star body (never a homeworld) repeats a weighted draw over the kept `planet_modifiers` rows plus a null row until the null row wins or the body holds 3 features. Weights are re-evaluated per draw, because they read the features already present: the null row triples per feature held, and most rows drop to 0 once another feature is present or an exclusive one is. Rows with weight 0 on a class never appear there. 36 features occur in a 20-seed sample, from ore-poor and carbon-world to lush, stratovents and hollow-world. Features are rolled and stored (`state.worlds.features`); a colony on a featured body applies their district maxima, job output, happiness and habitability terms through one modifier source ([economy.md](economy.md#planetary-features)).

## Species and habitability

Each species draws its ideal class uniformly from the 9 colonizable classes. Habitability of a world is 80 % for the ideal class, 60 % for the other two classes of the same climate, 20 % for the rest, and 100 % on the ideal-for-all garden class. The species' `habitability` modifier from traits is added, the homeworld gets +30 %, and the result is capped at 100 %. Classes outside the nine (volcanic, tomb and the made classes) take the preference traits' own values from the files, plus a floor of 0.5 for machine species. A world is colonizable by an empire when its habitability is above 0.

## Constants

"Files" means a value read from Stellaris' `common/` or `map/` folders; "ours" means our own value, with the reason.

| Constant | Value | Citation |
| --- | --- | --- |
| System count | 1000 | Files: `setup_scenarios/huge.txt` `num_stars` |
| Galaxy radius | 450 map units | Files: `huge.txt` `radius` |
| Empire count | 15, all AI | Files: `huge.txt` `num_empire_default` |
| Default shape | `spiral_2` | Files: `defines` `GALAXY_GENERATION_DEFAULT_SHAPE`; all 10 shapes in `huge.txt` `supports_shape` are offered |
| Shape parameters | per shape, e.g. `spiral_2`: core 0.3, min distance 10, 2 arms, winding 1.1, width 80, fuzz 25, separation 180 | Files: `galaxy/galaxy_shapes.txt` |
| Home spacing | ideal 75 units, minimum 50 | Files: `galaxy_shapes.txt` `countries` |
| Lane cap | 50 units | Files: `huge.txt` `max_hyperlane_distance` |
| Home partitions | 8-15 systems, 2-4 bridges, breadth-first | Files: `huge.txt` |
| Open-space partitions | 4-10 systems, 2-4 bridges, depth-first | Files: `huge.txt` |
| Lane pruning | up to 50 %, nodes with at least 4 lanes, detour at most 20 hops | Ours: 50 % fitted to a real 4.6.2 galaxy (see below); the 4-lane and 20-hop rules are the files' `defines` `HYPERLANE_GEN_*` |
| Relaxation | 1 iteration, 256 dummy points | Files: `defines` `GALAXY_GENERATION_*` |
| Nebulas | 10, radius 30, at least 200 apart | Files: `huge.txt` lines 51-53 for 10, `nebula_size` 60 and 200; the radius is half of `nebula_size` (`NEBULA_DIAMETER_PER_RADIUS` 2), because the 2202 save (`medium.txt` lines 52-54, same 60) shows radius 30 and 3.4 % of systems inside |
| Guaranteed colonies | 2 | Files: `defines` `GUARANTEED_COLONIES_DEFAULT`; `empire_initializers.txt` jump range 1-3 |
| Deposit rolls | 5 + 0.2 x size guaranteed, 2 + 0.2 x size random; used-category weight 0.25 | Files: `defines` `COLONY_DEPOSITS_*`, `DEPOSIT_USED_CATEGORY_WEIGHT` |
| Blocker top-ups | at least 1 blocker, at least 3 other deposits | Files: `defines` `MIN_BLOCKED_DEPOSITS`, `MIN_UNBLOCKED_DEPOSITS` |
| Habitability | ideal 80 %, same climate 60 %, other 20 %, garden 100 %, homeworld +30 %, cap 100 % | Files: `traits/01_species_traits_habitability.txt`, `defines` `HABITABILITY_*` |
| `RADIAL_FALLOFF_EXPONENT` | 0.6 | Ours: a uniform disc (0.5) has flat density, but Stellaris' elliptical and starburst maps thin toward the edge; 0.6 gives density falling from about 2.3e-3 to 1.4e-3 systems per unit area center to edge |
| `RING_STAR_FRACTION_WITH_ARMS` | 0.5 | Ours: cartwheel is a ring plus arms with no file split; half each keeps both features visible |
| `RING_SIGMA_DIVISOR`, `RING_TRUNCATION_SIGMAS` | 8, 3 | Ours: 99.7 % of ring stars stay inside the file's `width` |
| `LINK_DISTANCE_MARGIN` | 0.8 | Ours: resamples any star farther than 0.8 x the lane cap from the main set; without it 7 of 10 shapes had stragglers |
| `DUMMY_RING_RADIUS_FACTOR` | 1.1 | Ours: dummy points just outside the galaxy keep edge cells bounded without pulling stars outward |
| `RESOURCE_ABUNDANCE_DEFAULT` | 2, multiplies every non-null, non-blocker deposit weight | Files: value at `00_defines.txt` line 716 (range 0-5); its effect is engine code. Ours: the 2202 save was made at the default, and its per-body deposit odds are 1.9-2.6x the file weights alone for asteroids, gas giants, ice asteroids, toxic, barren and moons (odds ratio, null weight 100). x2 brings the per-host odds to within 0.03 of the save (asteroid 0.47 / 0.47, gas giant 0.42 / 0.45, rock moon 0.20 / 0.21) and blockers per habitable body down, districts up |
| Habitable-world boost | none | Files only: the class weights (`@habitable_spawn_odds` 0.3, `00_scripted_variables.txt` line 192) times `colonizable_planet_odds` 1.0 give 0.118 habitable bodies (planets and moons) per ordinary system against the save's 0.122, and 0.58 per neighbor against 0.60, once the orbit geometry is right. The earlier x4 boost compensated for the wrong geometry |
| Moon pick offset | host's satellite offset (10) | Ours, fitted to the 2202 save: moons of the first planet of `basic_init_01` are 100 % molten, which needs a pick radius below 40 for a host at 65 |
| Home template choice | uniform over six | Ours: the files give home initializers no `usage_odds` |
| Random-list class choice | uniform over the list | Ours: 41 satellites of `binary_init_02` partners in the save split 7 molten, 7 frozen, 10 gas giant, 8 barren, 5 cold barren, 4 toxic, about one sixth each |
| `NEIGHBOR_EXTRA_JUMPS` | 3 | Ours: if no free system lies at the rolled distance, try the template's other distances then up to 3 more jumps |
| `NEBULA_ATTEMPTS_PER_NEBULA` | 2000 | Ours: rejection-sampling cap; 10 nebulas always fit well before it |
| `HOMEWORLD_RURAL_CAPS` | generator 3, mining 4, farming 4 | Ours: the starting capital's district counts; homeworld caps are raised to these after the normal clamp |
| `MACHINE_HABITABILITY_FLOOR` | 0.5 | Files: `trait_machine_unit` `habitability_floor_add` |
| `PLANET_FEATURE_MAX` | 3 | Files: the extracted `featureMax` in `worlds.json` |

Star-class odds, planet-class distance bands and odds, template odds and deposit chances are read straight from the extracted tables; see `star-classes.json`, `planet-classes.json`, `system-templates.json` and `deposits.json`.

Which parts follow the files exactly: shapes' parameters, lane rules and partitions, templates, star and planet class tables, deposit and blocker rules, the starting deposits. Which rebuild engine behavior: the arm curve (Stellaris documents the knobs, not the curve; this is the main fidelity risk), ring placement, the orbit geometry rules above, the resource-abundance multiplier, every star counting as primary, the nebula radius, home template choice, neighbor-system search, and the feature roll scaling.

Special, unique, utopia, federations and guardian systems are placed by `SPECIAL_PLACEMENT.assign` and described in `special-systems.md` (M24). Hostile (fauna) and pre-FTL systems are overlaid on ordinary systems by the actors module (`galaxy-actors.md`).

## Observed statistics (2026-12-15)

Configuration: `src/test/starreach/generation.smoke.test.ts` and `generation-stats.smoke.test.ts`; 20 seeds per shape, 1000 systems, 15 empires. Files: `stats/starreach/generation.json` (all 10 shapes, placement and lanes, unchanged by the system-content rewrite) and `generation-stats.json` (`spiral_2` only).

| Measure | Observed |
| --- | --- |
| Generation time | 0.04-0.09 s per seed for placement and lanes (all shapes); 3.2 s per seed for the full world (`spiral_2`) |
| Mean lane degree | 3.83-4.01 across shapes (`spiral_2` 3.89) |
| Lanes over the cap, home rerolls | 0 in every shape |
| Minimum home distance | 75-77 for most shapes; 61-66 for cartwheel, spoked and starburst (they fell back to the minimum spacing) |
| Systems inside half the radius | 24-30 % for most shapes; 3 % for ring |
| Bodies per system | 9.7 non-home (5.1 planets, 2.3 asteroids, 2.4 moons around planets), 13.1 home, 3.8 special-star |
| Multi-star and special-star share | 17.0 % and 6.5 % of non-home systems |
| Colonizable planets per system | 0.061 (excluding moons, homes and guaranteed colonies), 1.1 % of systems with one; volcanic or tomb share 12.9 % |
| Guaranteed-colony distance | first 1.99 jumps, second 2.68 jumps from home |
| Blockers per colonizable world | mean 2.85 (1: 9 %, 2: 28 %, 3: 34 %, 4: 25 %, 5: 4 %), 44 % large, mean city cap after blockers 12.4 |
| Non-blocker deposits per colonizable world | 7.1; mean district caps generator 5.0, mining 5.5, farming 4.9 |
| Orbital deposits | 28.2 % of non-colonizable bodies |
| Nebulas | 10 per galaxy, 6.9 % of systems inside |
| Planetary features | 94.8 % of bodies have none, 5.1 % one, 0.1 % two; 30.5 % of habitable-class worlds carry one |
| Ideal-class habitability | 0.79 mean over species |

Template shares match the file odds: basic-02 19.8 % and basic-01 19.2 % against 20 and 20; the three special-star templates 1.9-2.0 % each.

### Against a real 4.6.2 galaxy

The 2202 save of a medium, `spiral_2`, 9-empire game (592 systems, version 4.6.2) is the reference. Per-system means over ordinary systems (basic, binary, trinary and asteroid templates), real against ours over 3 seeds of 1000 systems (`stats.py` and the before/after table were kept outside the repository):

| Measure | Real | Ours |
| --- | --- | --- |
| Planets, moons, asteroids per system | 5.02, 3.01, 2.43 | 4.83, 2.87, 2.35 |
| Systems with 0 planets, 0 moons | 2.8 %, 14.8 % | 3.5 %, 17.1 % |
| Molten, frozen, toxic share of bodies | 14.9, 10.7, 6.3 % | 14.0, 11.0, 6.6 % |
| Molten share of moons | 27.9 % | 25.0 % |
| Habitable bodies per ordinary system, per neighbor system | 0.122, 0.60 | 0.118, 0.58 |
| Orbital deposits per ordinary system, amount | 4.11, 10.4 | 4.05, 10.1 |
| Orbital deposits per home, amount | 7.90, 29.7 | 7.91, 29.7 |
| Odds a secondary star carries a deposit | 1.00 | 1.00 |
| Multi-star homes | 50 % | 47 % |

Open gaps, none touched by this step: blockers per habitable body 2.82 against 2.47 and district deposits 6.9 against 8.1 (the blocker weights and the colony deposit roll count were not re-derived); real habitable bodies are 54 % moons against ours 45 % (52 real bodies, within sampling error); real homes hold 0.8 asteroids against ours 0.6 (10 homes).

## Re-extracting the tables

The generated JSON in `src/model/starreach/tables/generated/` is committed, because builds and Cloudflare deploys have no Stellaris install.

1. Install or update Stellaris locally. The script reads the path from the `STELLARIS_DIR` environment variable, defaulting to the Steam path.
2. Run `python scripts/starreach/extract-stellaris-tables.py`. It parses Paradox script with `scripts/clausewitz.py` (tokenizer extended with comparison operators and `@variable` resolution) and writes the JSON plus `REPORT.md`.
3. Read `tables/generated/REPORT.md`: it lists every row dropped for an unknown trigger in a `potential` or `possible`, every weight modifier dropped for an unknown trigger (the modifier is skipped, the row kept), every unmapped modifier by table and count, and rows excluded by rule. A growing dropped-row list after an update means the game added a trigger the condition vocabulary does not know.
4. Run the starreach smoke tests; the generation statistics catch drift in shape and deposit behavior.

Conditions are compiled into a small predicate tree over a closed vocabulary (planet, empire and logic terms) interpreted by `CONDITIONS`. Keys are renamed to our own names through one map in the script, so no Stellaris key appears in the game, and display names are written by us in `tables/text/`.

## Lane density against a real 4.6.2 galaxy

Measured on 2026-12-15 against an observer game's 2202 save (spiral_2, medium, default hyperlane density, 592 systems). The real galaxy averages 2.85 lanes per system: 32 % of systems have 1-2 lanes, 47 % have 3, 17 % have 4 and 4 % have 5 or more. With the files' 15 % prune share ours averaged 3.9 (15 / 23 / 27 / 35 %), and still 3.65 under the medium scenario's settings, so the gap is in the engine's edge rules, not the scenario. Pruning the longest 50 % gives 2.80-2.82 on three seeds (36-38 / 41-43 / 15-17 / 5 %); 40 % gave 3.13 and 60 % gave 2.6.
