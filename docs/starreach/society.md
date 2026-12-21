# Species, government and empire identity

Each of the 15 empires is rolled from a species, a government and an origin before the galaxy is built (generation reads the species' ideal class and traits). All three are validated and feed `MODIFIERS.of` at empire or species scope. Traditions and ascension perks are in [politics.md](politics.md).

AI roll weights (ethic, authority and civic `random_weight` values) are read from the extracted tables; the Stellaris values and how Stellaris rolls them are in [stellaris-empire-distributions.md](../celestial/stellaris-empire-distributions.md).

## Species

A species is `{ name, appearance, archetype, speciesClass, idealClass, traits }`. `archetype` is biological, lithoid, machine or robot; `speciesClass` is the portrait class (see Species classes below); `appearance` is one of our own portrait groups and has no mechanics. Names are built from prefix and suffix lists in `tables/text/species.json`.

`SPECIES.validate` requires all of: every trait is in `species-traits.json`; the trait is allowed for the archetype; no trait is chosen twice; summed trait cost is at most the archetype's trait points; the number of traits with non-zero cost is at most the archetype's cap; and no trait is in another chosen trait's `opposites`.

`SPECIES.roll` builds an AI species:

1. Pick the species class among the classes of the archetype by their weight (below), then the ideal class uniformly from the 9 colonizable classes of that class (infernal: the three cold classes are removed and volcanic added).
2. Draw a set of drawback costs from `DRAWBACKS` and add one fitting trait of each cost, uniform among those that fit. A set that cannot be completed is discarded and another is drawn.
3. Add positive traits, uniform among those that fit, until the points are spent exactly; a choice that leaves points unspendable within the trait cap is undone.

A trait enters the pool only when its row is `initial` and `randomized`, lists no allowed origin or civic (those come with the origin's start traits), is not cyborg category, and its `possible` holds for the species' class and ideal class. After the government is rolled, `SPECIES.conform` drops traits whose `forbidden` (forbidden ethics, civics or origins) holds for the empire, and the origin step below spends the freed points. The extra trait points of natural design and overtuned are not spent at generation: no empire in the two saves has either, so the AI's behaviour is unknown.

The archetype is drawn when the empire is rolled from the sum of its class weights (`SPECIES.archetypeWeights`): biological 13, lithoid 1, machine 1 (about 87 / 6.5 / 6.5 %). Cyborg-category traits are not rolled.

| Constant | Value | Citation |
| --- | --- | --- |
| Trait points | 2 | Stellaris `species_archetypes` `@species_trait_points` |
| Max traits | 5, traits costing 0 do not count | `@species_max_traits` |
| `DRAWBACKS` | costs -2 -1 (36), -1 -1 (36), -2 (14), -2 -2 (9), -1 -1 -1 (3), -1 (2), -3 (2), -2 -1 -1 (1) | Measured: the 103 randomly rolled biological and lithoid species in the all-DLC 2201 and the minimal-DLC 2202 save (scripted species left out). Every one has a drawback and spends its points exactly. The files give no rule. Machines use the same table: the saves hold only 5 random machine species, with drawbacks -1 -1 (3), -2 -1 (1), -1 (1) |

Kept traits are those with a mapped modifier. They reach the game through `MODIFIERS.of` at species-group scope (applied to that species' pop groups), and the founder species' leader traits at empire scope:

| Trait group | Mapped modifier |
| --- | --- |
| agrarian, industrious, ingenious (+15 % farmer, miner, technician) | `job-output:farmer`, `miner`, `technician` +0.15 |
| intelligent (+10 % researchers); natural engineers, physicists, sociologists (+15 % one area) | `job-output:researcher` +0.10; `job-output:researcher:<area>` +0.15 |
| strong, very strong, weak | `job-output:worker` (plus `army-damage` +20 % / +40 % for strong and very strong) |
| traditional, quarrelsome | `job-output:bureaucrat` +-10 % |
| extremely adaptive, adaptive, nonadaptive (+20 / +10 / -10 %) | `habitability` |
| rapid breeders, slow breeders (+-10 %) | `pop-growth` |
| communal, solitary | `housing-use` -10 % / +10 % |
| conservational, wasteful | `consumer-goods-upkeep` -10 % / +10 % |
| docile, unruly | `empire-size` -10 % / +10 % |
| venerable, enduring, fleeting (+80 / +20 / -10 years) | `leader-lifespan` |
| quick learners, slow learners | `leader-xp` +-10 % |
| talented | `leader-upkeep` -10 % |
| thrifty | `job-output:trade` +25 % |
| resilient | `army-damage:defense` +50 % |
| decadent | `happiness:worker` -10 % |

Traits whose only effects are unmapped are dropped, as are those not allowed for the archetype or with `initial = no` (for example charismatic and repugnant, nomadic and sedentary, conformists and deviants). Costs come from the files (agrarian 2, adaptive 2, rapid breeders 2, extremely adaptive 4, venerable 4, nonadaptive -2).

## Government

A government is `{ ethics, authority, civics }`. `GOVERNMENT.validate` checks all three; `GOVERNMENT.roll` draws them.

- **Ethics.** Four axes (belief, force, outlook and power) with two sides each, plus the gestalt ethic. A regular ethic costs 1 point and a fanatic one 2. An empire spends exactly 3 points (Stellaris `MIN_ETHIC_POINTS`), with at most one ethic per axis. The roll draws by `random_weight` until the points are spent. Collective (gestalt consciousness, cost 3) has weight 300 against the others' sum of 1965, about 13 %; machine species multiply it by 6.5 (Stellaris `preferred_ethics_weight`), about 50 %.
- **Authority.** One of the seven authorities (`autocrat`, `corporate`, `council`, `dynastic`, `elected`, `hive`, `machine-mind`), valid when its own `possible` block compiles true against the ethics. Corporate has no random weight in the files, so we give it weight 1 (about 14 % of empires, one or two of 15 measured over 3000 rolls); the other authorities keep their file weights.
- **Civics.** Total civic cost at most `2 + civic-point modifiers` (Stellaris `GOVERNMENT_CIVIC_POINTS_BASE`), each civic's compiled `possible` true against the authority, ethics and other civics. The roll draws by civic weight (5 default, 3 uncommon, 1 rare, from `@civic_*_random_weight`) until no civic fits.

Every ethic, authority and civic adds its mapped modifiers at empire scope:

| Source | Mapped effect (regular / fanatic) |
| --- | --- |
| authoritarian | `job-output:worker` +0.05 / +0.10; `influence-income` +0.5 / +1 |
| egalitarian | `job-output:specialist` +0.05 / +0.10 |
| xenophobe | `founder-growth` +0.10 / +0.20 |
| xenophile | `trade-output` +0.10 / +0.20 |
| militarist | `ship-fire-rate` +0.10 / +0.20 |
| pacifist | `empire-size:pops` -0.10 / -0.20; `stability` +5 / +10 |
| spiritualist | `unity-output` +0.10 / +0.20, edict cost and upkeep −10% / −20% |
| materialist | `research-speed:all` +0.05 / +0.10, robot upkeep −10% / −20% |
| authorities (elected, council, dynastic and autocrat) | `leader-pool` +1 / 0 / -1 / -1 (read by nothing until leaders exist) |
| civics, for example | technocracy `tech-alternatives` +1; mining guilds `job-output:miner` +0.25; functional architecture `building-cost` -0.15 and `building-speed` +0.15; meritocracy `job-output:specialist` +0.10; efficient bureaucracy bureaucrat upkeep -0.20; police state `stability` +3; warrior culture `army-damage` +0.20 |

### Modifier-key coverage (M20a, 2026-12-16)

A civic, origin or species-trait row is kept only when at least one of its modifier keys maps (`scripts/starreach/modifiers.py` `MODIFIER_MAP`); every unmapped key is listed per table in `REPORT.md` "Unmapped modifiers". M20a mapped the keys whose consumer already existed, ranked by how many excluded rows they unlock. Source: the civic, origin and trait blocks under `common/governments/civics/` and `common/traits/`, values as in the files.

| Stellaris key | Our key | Consumer |
| --- | --- | --- |
| `empire_size_colonies_mult`, `_systems_mult`, `_districts_mult` | `empire-size:colonies`, `:systems`, `:districts` | `COST.empireSize` scales each part before the empire-size multiplier |
| `tradition_cost_empire_size_mult` | `tradition-cost:empire-size` | `TRADITIONS.cost` scales the size excess only (edicts keep `sizePenalty`) |
| `leader_lifespan_mult` | `leader-lifespan-mult` | `LEADERS` death check adds `leaderLifespanDeathChanceAge` x mult to the lifespan bonus |
| `leader_trait_selection_options_add` | `leader-trait-options` | `PROGRESSION.choices` (3 + value) per level-up offer |
| `leader_initial_skill`, `commander_initial_skill`, `official_initial_skill` | `leader-initial-skill`, `:commander`, `:official` | `POOL.enlist` awards `XP_THRESHOLDS[skill - 1]` (engine-only: skill is levels above 1 through the normal level-up) |
| `leader_commanders_upkeep_mult` | `leader-upkeep:commander` | `LEADERS.refreshUpkeep` |
| `leader_skill_add`, `scientist_exp_gain`, `negative_traits_*`, `leaders_cost_mult`, `leader_*_<resource>_upkeep_add` | M49 keys | see [leaders.md](leaders.md) |
| `ship_weapon_range_mult` | `weapon-range` | `COMBAT` volley range, added to the design's range multiplier |
| `ships_upkeep_mult`, `ships_alloys_upkeep_mult`, `ship_military_energy_upkeep_mult` | `ship-upkeep`, `ship-upkeep:alloys`, `ship-upkeep:energy` (military ships only) | `SHIPS.refreshUpkeep` |
| `ship_military_alloys_cost_mult` | `ship-cost:military` | `SHIPS.spec` (combat hulls only) |
| `starbase_shipyard_build_speed_mult` | `ship-build-speed` | `SHIPS.spec` build days |
| `ship_base_speed_mult`, `ship_military_speed_mult` | `ship-speed` | existing consumer (applies to civilian ships too: deviation) |
| `owned_ship_fire_rate_mult` | `ship-fire-rate` | existing consumer |
| `planet_clear_blocker_speed_mult` | `blocker-speed` | `QUEUE` blocker plan days, rounded up to `queueDaysPerMonth` like other queue items |
| `pc_<class>_max_districts_add` | `district-cap-class:<class>` | `COLONY` city slot limit |
| `envoy_improve_relations_mult` | `envoy-improve` | `ENVOYS.month` monthly improve gain |
| `country_trust_cap_add` | `trust-cap` | `TRUST` cap of a held pact, per holder |
| `country_starbase_capacity_mult` | `starbase-capacity-mult` | `STARBASE_RECORDS.capacity` |
| `starbase_building_build_speed_mult`, `starbase_module_build_speed_mult` | `starbase-building-speed`, `starbase-module-speed` | `STARBASE_ORDERS` plan days |
| `pop_amenities_usage_add` | `amenities-use` | existing multiplier: valid because the per-pop usage `POP_AMENITIES_USAGE` is 1 |
| `planet_pops_robotics_upkeep_mult` | `pop-upkeep` | existing group key of the trait's species |
| `pop_government_ethic_attraction` | `government-ethic-attraction` | `POP_ETHICS.attractions` multiplies the government term |
| `pop_soldier_bonus_workforce_mult` | `job-output:soldier` | existing consumer |

Left unmapped, with the milestone that adds the consumer: `space_fauna_*`, `attached_space_fauna_*`, `*_artificial_*` (M16, space fauna and artificial ships); `terraforming_cost_mult`, `megastructure*`, `megastructures_*_cost_mult`, `starbase_*waystations*`, `planetary_ascension_*` (M18, megastructures and terraforming; ascension tiers have no consumer yet); `councilor_gestalt_*_exp_gain` (22, 22, 13 and 25 civics; needs gestalt councilor experience, to be added with the council milestone); `planet_building_refund_mult` (needs building demolition refunds, not yet planned); `job_*_automated_workforce_mult` and `planet_automated_jobs_upkeep_mult` (no automation jobs); `influential_jobs_bonus_workforce_mult`, `pop_livestock_*`, `pop_resettlement_cost_mult`, `leader_species_weight_mult` (no consumer; see the M20d section); `storm_*`, `country_astral_rift_*` (excluded content); `psionic_aura_intensity_add`, `specimens_produces_mult`, `ship_anomaly_generation_chance_mult`, `megastructures_grand_archive_cost_mult` (no consumer by design).

### Gate-only civics, DLC scope and conditional modifiers (M20b, 2026-12-16)

Civic and origin conditions compile with the Galactic Paragons, Grand Archive, BioGenesis, Shadows of the Shroud, Nomads and First Contact DLCs true and Willpower, Astral Planes and Cosmic Storms false (`scripts/starreach/triggers.py` `government_dlcs`; the other tables keep their own DLC set). The earlier `REPORT.md` line "possible is false after pruning references to dropped rows" for 65 civic and origin rows was a DLC gate in `playable`; the extractor now excludes such a row at extraction and names the cause.

| Excluded for | Civics | Origins |
| --- | --- | --- |
| Astral Planes (out of scope) | 12 | 1 |
| Cosmic Storms (out of scope) | 10 | 1 |
| Willpower (out of scope) | 10 | 3 |
| nomadic empire needed: built in M37 (see [nomads.md](nomads.md)); `is_nomadic` is the op `nomadic` now | 0 | 0 |
| species portrait class needed (before M20d; species now carry a class, see Species classes) | 9 | 2 |
| ship graphical culture needed (no ship graphical cultures) | 2 | 1 |
| legacy variant without the Megacorp DLC | 1 | 0 |
| no mapped modifier and nothing built gated on it (after M20e, which counts job variants and living standards as built gates) | 29 | 28 (no starting class either; M20c) |

A civic with no mapped modifier is kept when a built row is gated on it: a positive `has-civic` or `has-valid-civic` outside weights in any other table, found after scripted triggers are expanded (so `is_pleasure_seeker_empire`, `is_anglers_empire` and the other 170 triggers that name a civic count), or when its `alternate_civic_version` partner is kept. The first M20b description of these civics ("pleasure seekers gates holo-theatres") was wrong: it only looked for direct `has_civic` on built rows and missed the job swaps, living standards, policies and start buildings that the files drive through triggers. M20e (below) audits every kept civic and origin and builds the missing effects that existing systems can carry.

### Civic effects through scripted triggers (M20e, 2026-12-17)

The audit (`scratchpad/ms/m20e/audit.py`, output `civic-effects.md`; not committed) lists, for each kept civic and origin, its own modifier keys and every `common/` block that names its token or a scripted trigger that names it (transitively, 212 triggers). 161 civics are kept; they hold 279 mapped and 172 unmapped own modifier keys. Of 6104 effect sites (a site is one file and block; widely used triggers such as `is_homicidal` count once per block that uses them, so the total overstates distinct effects), 441 are built and 5663 are not; the missing ones sit in systems a later milestone owns (by target: M51 1383, M50 177, M21 109, M46 122, M28 119, M29 62, M24 54, M22 50, M23 35, M47 12, M20c start ops 281, and 3259 in blocks no milestone names, left to the M53 coverage audit: `scripted_effects`, `traits`, `technology`, job rows outside the 25-row table, and so on). `REPORT.md` has a "Partial civics" table naming, per civic, the unbuilt directories and their milestone.

Built by M20e:

- **Job variants.** Every job's `resources` blocks with a non-trivial `trigger` become `jobs[].triggered` rows (`when`, `produces`, `upkeep`, `amenities`), so a job's output depends on the empire and colony: technocracy politicians add 1 each of physics, society and engineering research and -1 unity (`politician_is_science_director`, `01_ruler_jobs.txt` lines 267-278), merchant guilds politicians add 6 trade and -1.5 unity (lines 253-266), anglers farmers and artisans add trade and swap food for minerals on wet worlds, galactic curators entertainers add society research, civil education telepaths 2.5 unity at 1 consumer goods, crafters artisans consumer goods and trade, catalytic processing artisans and metallurgists, the death cult and memorialist bureaucrats, and the ethic-based culture workers. 70 rows on 16 jobs. A trigger compiles in job mode (`triggers.job_mode`: `colony?` and `planet` scopes are transparent, `has_active_building` is `has-building`, branch offices and holdings are false until M31, the ruler-scope and country-flag clauses are false) and is kept only when every operation is one the colony context evaluates (empire facts, `has-building`, `has-deposit`, `planet-class`, `climate`, `has-colony-modifier`); the rest are listed in `REPORT.md` under dropped rows (`economy-jobs`). `JOB_VARIANTS.amounts` evaluates the matching rows once per colony per tick; `colonyFlows` adds `produces` through the job's output multipliers and `upkeep` through its upkeep multipliers; `amenityLines` adds the `amenities`. Stacking follows the files: every matching block adds.
- **Hedonists.** The civilian job (`00_other_jobs.txt` lines 5-135) now has `civilianJob.hedonist`: while `is_pleasure_seeker_empire` holds (pleasure seekers or corporate hedonism) each idle-civilian job makes 1 unity (`produces` trigger, line 103) and costs 0.25 consumer goods (`upkeep`, line 109) and houses no amenities; a dystopian society's civilians also house none (`civilianJob.amenitiesWhen`, from the `triggered_planet_modifier` on lines 117-130 without the Hedonism tenet clause, which needs Willpower).
- **Living standards.** `rights.livingStandards` gains `decadent` (`living_standard_decadent`, `00_living_standards.txt` line 1433), `shared-burden` (line 144), `dystopian-society` (line 228) and `worker-ownership` (line 364). Each row has `possible` (the `from = {...}` part of its `potential`, compiled; every other standard's potential now also excludes shared burden, worker coops and dystopian societies, and the regular ones exclude gestalt empires), `forbids` (citizenships its `allow` rejects: slaves and robot servitude for decadent, shared burden and worker ownership), and `aiFactor` (`ai_will_do.factor`: decadent 10, normal 1, the other three 1; the other standards stay 0, so the AI still never picks good, stratified, utopian, academic privilege or subsistence: their `ai_will_do` weighs income and ethics not yet evaluated). Modifiers include the file's no-consumer-goods-deficit happiness (deviation: applied always, since a deficit opens a shortage situation instead of lowering happiness, see `shortages.md`), `pop_amenities_usage_base` (as `amenities-use`), the per-category happiness (`happiness:ruler`, `:specialist`, `:civilian` join `:worker`, weighted by the group's share in that category) and the living standard trade terms. `set-living-standard` is rejected (`not-permitted`) unless `LIVING.permits` holds: the row's `possible` for the empire's government, citizenship not in `forbids` and not assimilation, and an undesirable species only under neutering. New species rights start on `LIVING.best` (the highest `aiFactor` among permitted rows: decadent for a pleasure seeker, the civic's own standard for shared burden, worker coop and dystopian society, else normal), and `AI_RIGHTS.step` moves a species off a standard that is no longer permitted or to one with a higher `aiFactor`. Decadent hedonists also add `decadent_growth_floor` 0.05 plus `decadent_growth_proportion` 0.25 times the hedonist share of the colony's pops to the founder species' growth (`has_decadent_hedonist_growth`, `00_script_values.txt` lines 954-990 and `02_other_categories.txt` lines 55-60).
- **Valid civics.** `CONDITIONS.empire` filled `civics` but left `validCivics` empty, so every `has-valid-civic` condition in every table was false (including the `countryBase` consumer goods row for machine servitors). `validCivics` now equals the held civics; a civic is never marked invalid at runtime (no civic can lose its conditions because governments are never reformed).

Not built, with the milestone that owns it: per-civic lists are in `REPORT.md` and `plans/starreach-m21-draft.md` ("M20e civic remainder"). The main groups are war goals and casus belli of the purifier and devouring-swarm families (M51), citizen-service, free-traders and similar policies and resolutions (M51), councilor agendas (M51), country focus cards (M28), decisions such as the resort colony and unshackled memorial (M50), the start buildings and flags of origins (M20c), and the job rows and buildings outside the current tables (M53).

Swap-type and triggered blocks: a `swap_type` modifier whose trigger is true (a kept DLC) is added to the civic (meritocracy +1 leader trait options; hive natural design +2 trait picks and +2 trait points; machine astromining drones). A trigger on static government facts becomes a `conditional` block on the civic row, evaluated by `GOVERNMENT.modifierSource` with the government's context and the species archetype: free haven gives +0.05 happiness when the species is a machine and the empire is not gestalt. Every civic with a `triggered_country_modifier` (warmongers, social concord, open stars sovereignty) needs Willpower, so none is kept. Variant rows (corporate, hive, machine) are separate rows of the same extractor; `alternate_civic_version` is not stored because governments are never reformed.

`GOVERNMENT.name` selects the highest-weight eligible title in file order. English labels for ethics, authorities, civics and resources come from the same lookup table. See [government-audit.md](government-audit.md) for coverage.

### Species classes and species traits (M20d, 2026-12-17)

**Classes.** `species-traits.json` `classes` holds the portrait classes of `common/species_classes/00_species_classes.txt` and `01_base_species_classes.txt` that a random empire can have: humanoid (HUM), mammalian, reptilian, avian, arthropoid, molluscoid, fungoid, plantoid, necroid, aquatic, toxoid, biogenesis (BIOGENESIS_01), infernal (INF), lithoid (archetype lithoid) and machine (archetype machine), plus robot (weight 0, the class of servitor species). A class is kept when its `playable` and `randomized` blocks hold with the in-scope DLCs (the six M20b DLCs plus the species packs); the file gives `random_weight` only to MACHINE (`base = 1`), so every other class has the engine default 1 (assumption, not a file value). Non-randomized classes (the PRE_ species, enclave and ship-set classes, PSIONIC, MINDWARDEN, SOLARPUNK) are not rows. Infernal also carries `removed_planet_types` (arctic, alpine, tundra) and `added_planet_types` (volcanic), which become the class' ideal-class set; volcanic is a `classPreferences` row in `habitability.json`, so `SPECIES_HABITABILITY` now falls back to it when no base preference row matches. The class trait (`trait_infernal`, `16_infernals_traits.txt` modifier `pc_volcanic_habitability = 0.2`) adds 0.2 on volcanic worlds to every infernal species (`addedHabitability` on the class row, read by `SPECIES_HABITABILITY`), so an infernal homeworld is 0.6 + 0.2 + 0.3 = 1.1, clamped to 1; the trait's cold-climate tolerance malus and its volcanic habitability floor (`triggered_planet_growth_habitability_modifier`) are still not modelled.

`species_class` blocks and `is_species_class` compile to a `species-class` predicate leaf (`CONDITIONS` reads `EmpireContext.speciesClass`, filled by `EMPIRE_TYPES.context` and the government context); a class that is not a row compiles false. Five civics turned from class-excluded to kept (scorched earth and its hive variant, galvanic symbiosis and its hive and corporate variants, all infernal-only); idyllic bloom stays out because it has no mapped modifier and nothing built is gated on it (its game content, the plantoid garden, is not built); tankbound is kept since M31 because the branch-office buildings are gated on its corporate variant (`14_branch_office_buildings.txt:381,419,2278,2306`) and a base follows a kept variant. The origins cosmic dawn (infernal) and fruitful (fungoid or plantoid) are kept (M20c).

`Government` functions now take `speciesClass` next to `archetype` (civic `possible` rows can test the class). `SPECIES.validate` also requires the class to belong to the archetype and the ideal class to be in the class' ideal set.

**Traits.** `TRAIT_FILES` gained `09_tox_traits.txt`, `15_biogenesis_species_traits.txt`, `16_infernals_traits.txt`, `17_shroud_species_traits.txt` and `18_nomads_species_traits.txt`; trait `host_has_dlc` is checked against the in-scope DLC set. Kept rows went 103 to 130 (creation-time 93 to 119, modification-only 10 to 11): 27 new rows (the toxoid inorganic breath and noxious, the BioGenesis shelled, camouflage, chromalogs, brittle, seasonal dormancy and spatial mastery, the Nomads photoadaptive, solar cells and reavers, the overtuned origin set and the genetic exotic metabolism). New row fields: `randomized` (the file flag), `possible` (species class and home planet class gate: `species_class`, `allowed_planet_classes`), `origins` and `civics` (the creation-screen allow lists, kept as data for origin start traits), `forbidden` (forbidden ethics, civics, origins) and `weight` (`ai_weight`, base 1 when absent, the old `factor` form read as the base). Class locks apply to creation and modification (`validateWith`); `species_class_override` (the phenotype and transgenic gene-mod unlocks) is not modelled, so a class-locked trait can only be added to a species of its class. The AI trait planner (`AI_SPECIES`) skips candidates whose `weight` is 0 for the empire (`SPECIES_MODIFICATION.traitWeight`).

`planet_pops_upkeep_mult` now maps to `pop-upkeep` (before, the generic job-upkeep pattern turned it into the dead key `job-upkeep:pop`, which is why a few Shroud and tradition values never acted); `livestock_jobs_bonus_workforce_mult` is no longer mapped to a job that does not exist.

Left out, each in `REPORT.md` "Rows excluded by rule": 25 kept rows carry `triggered_*` blocks that are not modelled (K4: wartime growth, planet-class or edict conditions), and 40 rows have no mapped static modifier and are not kept (egg laying, genetic memory, familial, hollow bones, incubator, the humanoid wartime and infertility traits, pyroclastic, the budding and lithoid resource traits, spare organs, charismatic, repugnant, nomadic, sedentary and the infernal traits, whose effects are triggered blocks, resources or unmapped keys); four rows need the PSIONIC class. Rows needing PSIONIC (a ship-set class), ark worlds or habitats are excluded with that reason. Unmapped keys with the reason: `leader_species_weight_mult` (24; leaders are not drawn by species), `influential_jobs_bonus_workforce_mult` (6; the game applies it to entertainers, rulers and drones together, which needs a ruler-category output key), `negative_leader_traits_species`, `leader_skill_add`, `commander_skill_add`, `councilor_skill_add` (leader trait and skill gain by species is not modelled), `pop_resettlement_cost_mult` (resettlement has no cost), `army_damage_taken_mult` (no damage-taken key), `habitability_floor_add` and `habitability_ceil_add` (the clamp is a table constant), `pop_slave_happiness`, `pop_cat_purge_bonus_workforce_mult`, `pop_livestock_*`, `planet_pops_organics_*_upkeep_mult`, `planet_pops_energy_upkeep_mult`, `civilian_and_maintenance_drone_cat_bonus_workforce_mult` (no consumer).

## Empire type and origin

`EMPIRE_TYPES.roll` gives each empire a kind (regular, megacorp, hive or machine, from its authority) and one origin among the kept origins, drawn by `random_weight` among those whose compiled `possible` holds for the species and government (the weight of the plain default origin is 100, the others 0-10). An origin adds its mapped modifiers at empire scope and runs its start ops (below). `maxOnce` (`max_once_global`) origins go to at most one empire per galaxy, and an origin with `blocksMachine` (`blocks_random_machine_empire_generation`) is not rolled for a machine-authority empire. An origin whose founder ops cannot be fitted to the rolled species (see Founder ops) is rejected and the roll is repeated without it.

### Origin start ops (M20c, 2026-12-17)

`origins.json` rows carry `start`, a list of ops each gated by a compiled `when` predicate over the empire (`maxOnce`, `blocksMachine` and `weight` as above). The op list is closed; `scripts/starreach/tables_origins.py` compiles it from three sources: the origin block (`starting_colony` and `habitability_preference` give `home-class`, `traits` and `soft_traits` give `founder-trait`, `initializers` give `home-template`, `flags` give `flag`), the inline script `common/inline_scripts/game_start/origin_<name>.txt` that `generate_start_buildings_and_districts` (`scripted_effects/01_start_of_game_effects.txt` 1590-1683) calls, and a short table (`CURATED`) for what the pop and event scripts do per origin (`generate_start_pops` 1854-2237, `game_start.1`). Each op is implemented once in `src/model/starreach/generation/origins` (`ORIGIN_START`) and runs at three points of `STARREACH_GENERATION.create`: `founder` right after the origin roll, `applyWorld` after the systems and deposits are built and before the generation steps, `applyColonies` after the generation steps.

| Op | Effect | Phase |
| --- | --- | --- |
| `home-class` | the home planet class and the species' ideal class | founder (species), systems |
| `home-template` | the origin's home system template replaces the random home template (the engine still draws the random one, so seeds stay aligned) | founder, systems |
| `founder-trait` | adds the origin trait to the founder species (soft traits are ignored) | founder |
| `home-size` | home planet size | world |
| `deposit` | adds a deposit and its district caps to the home body | world |
| `pops` | adds or removes pops (hundredths) on the capital | colonies |
| `districts` | adds or removes capital districts against the baseline 2 city, 2 generator, 2 mining, 3 farming | colonies |
| `building` | adds a capital building (slot government, city-1 or city-2) | colonies |
| `secondary-species` | carves pops out of the founder groups into a robot species (`POPS.robotSpecies`) or a clone of the founder with a stratum (`SpeciesRights.citizenship`) | colonies |
| `stockpile` | adds a resource to the stockpile | colonies |
| `tech` | grants a technology and redraws the research offers | colonies |
| `capital-modifier` | a timed planet modifier on the capital (the `SECTOR_RECORDS` modifier list the decisions use; days from the file, -1 permanent) | colonies |
| `flag` | appends to `state.originFlags[empire]` for later events | colonies |

The start capital of the economy table is now the file baseline (4800 pops; city 2, generator 2, mining 2, farming 3; `rural_districts_initializer.txt`); the default origin adds +1 generator, +1 farming (+1 mining for a non-biological empire), 400 pops and the 7200-day `prosp_uni_mod` capital modifier (`origin_default.txt`, `generate_start_pops`), so a default-origin empire starts as before (5200 pops, 3/2/4) and other origins start from the baseline. Gestalt empires get `prosp_uni_mod_gestalt` (no happiness term). Capital modifier rows come from `common/static_modifiers` through the decisions table (`decisions.json` `modifiers`).

**Founder ops.** An origin's home class and traits are applied to a copy of the founder species and kept only if `SPECIES.validate` passes. The origin trait counts against the points, as in the all-DLC 2201 save (ocean paradise founder: aquatic 2, docile 2, phototrophic 1, rooted -3, net 2). When the origin trait or a forbidden trait leaves the set invalid or short of points, `SPECIES.assignTraits` draws the other traits again around the origin's; when no trait can be dropped (a class the species class does not allow, as lithoid and habitat) the origin is rejected for that empire and the roll repeats. A deviation: tomb for post-apocalyptic and machine for the machine origin set the ideal class directly (the `survivor` and cave dweller traits are not in the trait table yet, so these origins grant the home class without the trait's habitability row).

**Home systems.** Home templates come from `solar_system_initializers` (`ocean_paradise_start`, `mindwarden_system_init`, `toxic_knights_start`, `origin_unplugged_starting_system_init`) with group `origin`; `starting_planet = yes` marks the home planet and clears blockers. Initializers that name a class this game has not (`pc_broken`, `pc_shattered` and the ring classes, rare crystal asteroids) are excluded from the template table with a REPORT line and their origin keeps the standard home shape.

**Per-origin status** (REPORT.md `origin-start` lists every op dropped because its target row is not built; `origin-start-deferred` lists every missing piece with its milestone):

| Origin | Status | Built | Missing (milestone) |
| --- | --- | --- | --- |
| default | built | districts, 400 pops, `prosp_uni_mod` | nomad ark districts (M37) |
| mechanists | built | robot assembly plant, 800 robot pops | none |
| syncretic evolution | built | 2400 pops of a slave-stratum clone species | `syncretic-proles` trait (not in the trait table) |
| necrophage | partial | 2400 (1200 for purifiers and gestalt) residence-stratum pops | necrophage trait, elevation chamber (M48) |
| life seeded, post-apocalyptic (+machines), ocean paradise, ocean machines, red giant, machine | built | home class; ocean origins also size 30, template and aquatic trait | gaia terraforming, survivor trait, machine prototype and construction blockers (home district recount, unscheduled), red giant system (M18, M43) |
| cosmic dawn | partial | volcanic home size 14, 2200 pops | template (rare crystal asteroid class) |
| void dwellers (+machines) | partial | habitat home class | habitat districts, three habitats, void dweller traits (M18) |
| fear of the dark | partial | 4000 pops | home system, chain (M24, M26) |
| arc welders | partial | home size 15, +2 generator, -2 mining | ruined arc furnace (M47) |
| synthetic fertility | built (M40) | size 20, 5700 pops, powered exoskeletons, identity repository, `pathogenic-genes` (growth -100%, `infertile = yes`), fertility digitization situation at start, three synth surrogates at `robotic-workers`, synthesization on `synthetics-adopt` | abandoned gene clinic (tooltip-only), two abandoned-city blockers, the surrogate flavour events |
| toxic knights | partial | home template | deposits, habitat colony, 1100 fewer pops (M48) |
| mindwardens, unplugged | partial, AI weight 0 (`is_ai` multiplies the file weight by 0) | home templates | ancient ward (unscheduled, M46: no AI empire holds the origin), cyberization chain (M45) |
| shroud forged | partial | 200 consumer goods | nexus zone, foundry (unscheduled, M46: weight 0 for AI) |
| progenitor hive, evolutionary predators, galactic doorstep, starlit citadel, subterranean (+machines), overtuned | modifiers only | mapped modifiers | citadel, gateway, cave dweller trait, urban zone (M24, M47) |
| payback, broken shackles | partial (file weight 0) | district, building, modifier and pop ops where the rows exist; payback also opens its dig site on the capital (M29b) | blockers, crashed ship, low-tech buildings (M23) |
| remnants | partial, AI weight 0 | relic home class, archaeostudies tech and faculty (M29b) | ruined-arcology blockers, colony chain |
| shoulders of giants | partial, AI weight 0 | ex-gravitas site and its home-system follow-up sites (M29b) | extra planets, closure weights |
| fruitful, primal calling, treasure hunters | flags only, AI weight 0 | flags | Tyanki, hunting and treasure chains (M36, M39) |
| cybernetic creed (M40) | built | the four creed buildings at start, creed flags (`cybernetic_creed_*`) written by the creed choice event, creed cyberization situation on `cybernetics-adopt` | creed chain flavour events (machine_age.2201-2230), ritualistic implants trait |
| clone army, doomsday, endbringers, legendary leader, lithoid, shattered ring, shroudwalker apprentice, star slingshot, tree of life | kept for gating, AI weight 0 | none | their starting content (M26, M34, M42, M46-M48) |

Out of scope and reported in `REPORT.md`: scion, imperial vassal, common ground, hegemon, lost colony and here be dragons (the start script creates NPC empires or countries; M34), wilderness (M36), the legendary leader death, imperial and dictatorial successors (M42), the nomad origins (Nomads milestone), and the Willpower, Astral Planes and Cosmic Storms origins.

Gestalt jobs and rules (drone jobs, assembly, gestalt stability, total war) are in `politics.md` (Gestalt and machine empires). Megacorp branch offices, syndicates and the Caravaneers are in `megacorp.md` (M31).

## Species rights

Each empire holds one rights record per species, with citizenship (full, residence, slave or undesirable), a living standard and a purge type. Commands: `set-citizenship`, `set-living-standard`, `set-purge`. Living standards: normal, good, stratified, subsistence, utopian, servitude, and the four civic standards decadent, shared burden, dystopian society and worker ownership (M20e, below). Their mapped modifiers apply to that species' pop groups through `POPS.modifierSource`, and citizenship decides which job categories the group may fill: full citizens fill ruler, specialist and worker jobs; residence fills specialist and worker jobs (-0.1 happiness, -0.25 amenity use); slaves fill worker jobs only (+0.1 output, -0.5 consumer-goods upkeep, -0.3 happiness); undesirables fill none and take -10 happiness.

Purge types (`purge_types/00_purge_types.txt`) remove a fixed number of pops a month (`pop_decline_rate`): normal 100, neutering 10, displacement 25, labour camps 50, processing 50, times 1 + `purge-speed` (`pop_purge_speed`). Our reading: the rate counts per species and colony, shared over its groups by size. A group below 1 pop is deleted. The share `pop_escape_chance` of the removed pops become refugees: 0.05, 0, 1, 0.25 and 0.2. A colony with the robot assembly building and the robot tech assembles 2 robot pops per full roboticist job each month before modifiers into a robot species with residence citizenship.

| Constant | Value | Citation |
| --- | --- | --- |
| `roboticistPoints` | 2 per filled roboticist job per month | `planet_pop_assembly_add = 2` in `pop_jobs/02_specialist_jobs.txt` |
| `decadentGrowth` | floor 0.05, proportion 0.25 | `@decadent_growth_floor` and `@decadent_growth_proportion`, `scripted_variables/01_scripted_variables_megacorp.txt` lines 61-62 |
| Robot citizenship | `servitude-worker`, `servitude-specialist`, `servitude-any` by stage | `citizenship_robot_servitude`, per stage by DP45 (see Robots below) |
| `MIN_GROUP_POPS` | 1 | Ours: groups never linger at fractional size |
| `RESETTLE_UNEMPLOYED_BASE_RATE` | 10 raw pops a month per planet | `common/defines/00_defines.txt` line 2037, times `1 + migration` (`planet_resettlement_unemployed_mult`: +1 under the `resettlement_not_allowed` option, `policies/00_policies.txt` lines 3003-3030). Destinations are scored by habitability times `1 + migration-pull` (`planet_resettlement_unemployed_destination_mult`, colony types and static modifiers) and need `HABITABILITY_AUTO_MIGRATION` 0.20 (line 2287). Replaces our former documented 5 % share |

## Species modification, hybrids and refugees

`modify-species { empire, species, addTraits, removeTraits }` is valid when the species' archetype is allowed by `species-ext.json` `moddingRules` (biological and lithoid need `gene-tailoring`, robot and machine need `robomodding`), the result passes `SPECIES.validateWith` with the empire's trait points (`trait-points`, `trait-points:robot`, `trait-points:machine`, plus the cyborg bonus) and no project is running for that species. The cost is `base + (per point x changed trait points + per pop) x pops`, times 1 + `modify-species-cost`: 1500, 10 and 5 society research for living species, 750, 20 and 10 engineering research for robots and machines (`00_defines.txt` 1818-1825). Pops are raw pops: the saves fit this, since 4 of 10 empires hold modified robot species by 2230 while modified living species stay rare until after 2300. The cost makes the area's progress negative, and a new project is refused while it is. The project ends when that research is paid; the whole species then becomes a subspecies (`form` modified, `parents` = the old species) with the changed traits and the parent's rights. `Species` carries `parents` and `form` rather than an optional parent id.

With the `xeno-compatibility` perk, a colony holding two biological, non-hybrid species of at least 500 pops each adds hybrid pops each month at `0.1 x growth rate x (A + B)`, bounded by free housing. The hybrid species (one per pair) takes the greedy union of the parents' traits that stays valid. A subspecies' rights row carries an `integration` option (`set-integration`): under `integrate-into-default` 2.5 % of its pops move back to the parent each month.

Purged pops queue the type's escape share of the removed pops as refugees (`state.refugees.pending`). `REFUGEES.month` finds colonies of non-gestalt empires within 15 jumps whose `refugees` policy accepts the species (allowed, or only-citizens with full citizenship), scores them by `(1 + refugee-attraction) x free housing x habitability`, and settles the pops there with the default rights (`residence`, `stratified`). Refugees with nowhere to go are lost. The last 100 flows are kept in `state.refugees.flows`.

Species ids are stored in colony groups, rights rows, species `parents`, modification projects and hybrids, conversion projects and refugee batches. `POPS.insertFounder` shifts all of them through `SPECIES_IDS.shift`; any new record that stores a species id must be added there.

AI (`AI_SPECIES`, in the DP9 society step): chooses the `refugees` policy (allowed for xenophiles and multispecies behaviour, otherwise only citizens), sets subspecies to integrate when their job value is worse than the parent's, and every 20 years modifies its largest founder-lineage species by a greedy search over trait steps when the project costs at most 24 months of society income.

## Robots, cyborgs and synthetics

Robot stages come from `species-ext.json` `robotStages`: `robotic-workers` (worker jobs), `droid-workers` (specialist and worker), `synthetic-workers` and `synthetic-leaders` (any job). The stage sets the stratum of assembled robotic species (outside the founder lineage and every synthetic): `servitude-worker`, `servitude-specialist` or `servitude-any` with the `servitude` living standard (no happiness; -0.5 housing and amenities use). The robot policy outlawing robots makes them `undesirable`; the AI policy `ai-full-rights` makes them `full`. Servitude groups do not enter the stability average. `ROBOTS.sync` applies this monthly. Assembled robotic species do not grow; robots come from assembly and conversion only. `synthetic-workers` adds `robot-output` to assembled groups' `job-output:all`. Robots in a machine empire are the empire's own pops: `ROBOTS.governed` is false for authority kind "machine", so none of this applies to them (see `politics.md`, Gestalt and machine empires).

There is no convert-species command: species convert only through the machine age situations, assimilation and the Unplugged project (4.6.2). `CONVERSION` (`pops/conversion`) holds the shared batch: `cyberize_pops_effect` and `synthesize_pops_effect` (`02_machine_age_effects.txt` 196, 557) loop `count` times, pick an owned group of the exact changing species weighted by size, and move 100 pops (`BATCH_POPS`) to the cyborg child (or the empire's single synthetic species). `MACHINE_AGE_CONVERSION.month` supplies the count each month from the running situation: cyberization approach 1/2/4 plus `prioritizing_cyberization` +2, `prioritizing_resources` -1, plus built augmentation centers and bazaars, zero without the ongoing flag or a building (`04_script_values_machine_age.txt` 5-36); digitization 1/2/4 plus identity complexes and robot assembly plants/complexes (173-188), the fertility synthesization 1/2 with no building (243-257); the creed floor((1 + technophants + haruspices + buildings) / 3) (76-98), after converting groups under 5 pops. Cyberization converts all remaining pops when fewer than 100 non-spiritualist pops are left (cyber.3), and every situation sweeps the rest at completion. The synthetic fertility digitization kills up to 15 pathogenic pops a month and all at completion instead of converting them (`origin_events_machine_age.txt` 2219-2282, script value 311). The Unplugged origin skips the situation: tradition adoption starts the Flesh is Weak project, charged to engineering research as 500 + 1 per capital pop (`00_projects_utopia.txt` 3-14), and completion converts every eligible group at once (utopia.2501). Assimilation runs monthly in each colony outside cosmogenesis worlds: `auto_mod_monthly_add x (1 + auto_mod_monthly_mult) + 5d20`, divided by 5 and rounded, loops each moving 5 pops from a random assimilation-stratum group to the assimilator's cyborg child (`00_scripted_effects.txt` 3948, 4097). AI (`AI_ROBOTS`) only revises the robot policy and plants robot pops; it no longer converts.

The machine uprising follows `situation_machine_uprising`; since M22 its stage ends, stage output rows (`-0.2`, `-0.5`), initial progress (20), base (-2) and completion (100) are read from that row ([situations.md](situations.md)), not copied into `species-ext.json`. `robotValue = min(5, strength / 100) + min(5, 10 x strength / pops)`, with strength 2 per robot specialist and 0.5 per other robot (a quarter of that when AI is outlawed). It starts through the files' gate (4.6.2, `events/synthetic_dawn_events.txt` 319-520, `common/on_actions/00_on_actions.txt` 301): every decade pulse (`uprisingPulseYears` 10; once the year reaches `midGameStart` minus `uprisingGateYearsBeforeMid` 10, as `mid_game_years_passed >= -10`) each regular, non-gestalt empire with `combat-computers-3` or `synthetic-workers`, without full rights, outlawed robots or an earlier start, rolls `uprisingDecadeChance` 0.3 (syndaw.400). On a hit it needs an unoccupied colony with robots and either more than `uprisingGroupsMin` 75 robot pop groups or a robot share of pops above `uprisingShareMin` 0.25 (syndaw.401); then a weighted draw of `uprisingWarnWeight` 2 (warning, syndaw.500; weight 0 once warned) against `uprisingNowWeight` 1 (start now). The warning is answered with its first option (the AI does not pay the 500 energy of the second): `uprisingFalseAlarmWeight` 1 against `uprisingConfirmWeight` 2 to start after `uprisingWarningDelayDays` 180 plus a random 0 to 180 days (`country_syndaw545_in_days`, which also needs an unoccupied robot colony). Our pop groups are per colony, species and stratum, so the 75-groups count is the number of such robot groups (the game also splits by faction and ethic, so it is reached later here; the share test is scale-free and is the usual path). `robotValue` is no longer a start condition and only drives the monthly progress. Once started, progress starts at 20 and changes monthly by -2, plus the value if above 0.5, plus 5 once cruelty exceeds 20, minus 5 under full rights, minus 20 when the value is at most 0.5, the empire has fewer than 3 colonies, or full rights hold with a value below 7.2. At 33 and 67 it cuts robot job output by 0.2 and then 0.5; at 100 the colonies where robots are the majority (outside the capital system) break away as a machine-intelligence empire through the DP42 breakaway path, at war with the old owner; at 0 it fails. Cruelty rises 1 a month while a robot group is purged and 10 once when robots or AI are outlawed with robots present. `AI_ROBOTS` grants full rights when `synthetic-workers` is known and the empire has received the syndaw.500 warning (engine deviation: the files give the AI no rule), unless the personality is purger or the ethics are xenophobe and authoritarian; purgers and spiritualists outlaw instead, and the rest keep servitude. `AI_RIGHTS` leaves robotic species and the founder lineage alone.
