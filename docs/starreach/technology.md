# Technology and modifiers

Research is a Stellaris-sized tech tree extracted from the game files, offered by weighted draw and bought with three monthly research areas. Every tech effect reaches the game as a modifier on a closed key list, so the tree adds no per-tech code.

## Extraction and filter

`scripts/starreach/extract-stellaris-tables.py` reads the physics, society, engineering and weapon tech files plus `technology/tier` and `technology/category`, and writes `tables/generated/technology.json`: per tech its area, tier, category, cost, prerequisites, weight with its compiled weight modifiers, `potential`, `start_tech`, mapped modifiers and the content it unlocks (the reverse of every other table's `prerequisites`); per tier its `previously_unlocked` count and weight rule. It keeps a tech when either:

- **(a)** its `potential` compiles and it has a supported effect: a mapped modifier, or an unlock of a kept row (building, zone, blocker clear, capital tier, hull, weapon tier, ship component, station on a strategic deposit); or
- **(b)** it is a prerequisite ancestor of a kept tech. These **foundation** techs keep their cost and weight but have no effect, so prerequisite chains stay as in Stellaris.

Every other tech is dropped and listed in `tables/generated/REPORT.md`. Our hulls and weapon tiers map to the tree's own unlock techs; other weapon lines' techs survive only as foundations or through the components they unlock. A tech whose `potential` uses a trigger outside the condition vocabulary is dropped whole (for example `federation-code`, `xeno-linguistics` on `has_menace_perk`).

Reading `REPORT.md`: the Summary counts dropped rows, dropped weight modifiers and unmapped modifier keys; "Dropped rows" lists each row removed for an unknown trigger with the trigger's name; "Dropped weight modifiers" counts modifiers skipped per table (the row stays, that modifier acts as factor 1); "Unmapped modifiers" lists each modifier key with no `MODIFIER_MAP` entry and how many rows carried it. A modifier you want to support is added to `MODIFIER_MAP` in the script and the tables regenerated.

## Megastructure and terraform techs

`technology.json` also keeps the techs that unlock megastructure stages and terraform links (`mega-engineering`, `habitat-1`, `terrestrial-sculpting`, `dyson-swarm` and the `00_megastructures.txt` techs); the unlock kinds are `megastructure` and `terraform`. `dyson-sphere`, `ring-world` and `matter-decompressor` have file weight 0 and are offered only to an empire holding the Galactic Wonders ascension perk, with their file weight as the offer weight.

## Tiers, offers and costs

- Each area offers `3 + tech-alternatives` techs at a time (Stellaris `NUM_TECH_ALTERNATIVES`; technocracy-type civics add 1).
- A tech is eligible when its prerequisites are researched, its `potential` holds, it is neither researched nor offered, and its tier is unlocked. Tier 1 is always unlocked; tier `n >= 2` unlocks once the area has researched `previously_unlocked` (6) techs of tier `n - 1`.
- Offers are drawn by weighted sampling without replacement: `weight = base x product of compiled weight-modifier factors x tierWeight`, where `tierWeight` adds 0.2 per researched tech two tiers up (Stellaris `00_tier.txt`). Tier base weights run from 100/95/90 at tier 1 to 30/25/20 at tier 5.
- When a tech completes, that area redraws all its offers, as Stellaris does, and a tech that was among the previous offers weighs `TECH_WEIGHT_PREVIOUS_OPTION` (0.5, `defines/00_defines.txt` line 1144) times as much in the new draw (the draw cannot offer it twice in a row at full weight). Each area researches one chosen tech at a time; monthly points go into it and overflow carries over. Start techs (`start_tech`, 30 in our table, 27-30 per empire in Stellaris) are granted at setup; tech counts compared with the reference saves must include them (see `economy.md#tech-count-and-unity-follow-up-2026-12-14`). The command is `choose-research { area, tech }`, valid only for a currently offered tech.
- Research speed of an area is `1 + research-speed:all + research-speed:<area>`; no leader heads a single area. While nobody holds a seat of `COUNCIL_RESEARCH_POSITIONS` (`defines/00_defines.txt` line 586: gestalt cognitive, research, nomadic research) every area takes `TECH_RESEARCH_NO_LEADER_PENALTY` (-0.25, line 1142; `leaders/effects`). The holder adds 2 % per level and its council traits. Measured in the 2202 save: progress over research income is 1.02 in every area for empires with a level 1 Head of Research and no other bonus. Technology weights read councilors' traits through `has_trait_in_council` (`council-trait`, 303 conditions).
- The tier gate counts researched techs of tier `n - 1` in the tech's own area, start techs (tier 0) and repeatables never counting. The files give the count (`tier/00_tier.txt`, `previously_unlocked` 6 for tiers 2-5) but do not state whether it is per area; we keep per area.
- Each tech row also carries `aiWeight` (its `ai_weight` block, factor times ethic modifiers; `inline_script` modifiers are dropped and counted in the report). The AI chooses with it, not with the draw weight; see `ai.md` step 5.
- Cost is `@tier{t}cost{k} x (1 + 0.002 x max(0, empireSize - 100)) x (1 + sum of tech-cost modifiers)`, with `k` (1-3) the tech's position in its tier. Empire size is `1 x systems + 20 x colonies + 0.5 x districts + 0.005 x pops`, with the pop term reduced by `empire-size:pops` and the total scaled by `empire-size`.

| Tier | Costs (k = 1, 2, 3) |
| --- | --- |
| 0 | 500, 625, 750 |
| 1 | 1000, 1250, 1500 |
| 2 | 2000, 2500, 3000 |
| 3 | 4000, 5000, 6000 |
| 4 | 8000, 10000, 12000 |
| 5 | 16000, 20000, 24000 |

All from Stellaris `scripted_variables` (`@tier*cost*`); empire-size weights and penalty from `defines` `EMPIRE_SIZE_*` and `EMPIRE_SIZE_TECH_COST_PENALTY`.

## Repeatable techs

Repeatables (`levels = -1` in the files) are extracted with their mapped modifiers per level, base cost and `cost_per_level`; 13 are kept. A repeatable is offered like any tech once its prerequisites are done. Each completion adds one level, raises its cost by `cost_per_level`, and adds its modifier once more (the level count is summed into the research modifier source). For example the improved armor repeatable costs 50000, 55000, 60000 for levels 1-3 and gives +0.05 per level.

## Modifier keys

`MODIFIERS.of` accepts only keys from the closed `ModifierKey` union in `modifiers/types.ts`, and `MODIFIER_MAP` in the script maps Stellaris modifier names onto it (for example `farmer_jobs_bonus_workforce_mult` to `job-output:farmer`, `logistic_growth_mult` to `pop-growth`, `pop_environment_tolerance` to `habitability`). The groups:

- jobs: `job-output:<job>`, `job-output:researcher:<area>`, group keys `job-output:worker` (farmer, miner, technician, clerk), `job-output:specialist`, `job-output:trade` (clerk, trader) and `job-output:all`; `job-upkeep:<job>`
- pops and housing: `pop-growth`, `habitability`, `housing-use`, `consumer-goods-upkeep`, `migration`, `assembly-speed`
- research and empire size: `research-speed:<area>`, `research-speed:all`, `tech-cost`, `tech-alternatives`, `empire-size`, `empire-size:pops`
- colony development (M59): `colony-development-speed` (`planet_colony_development_speed_mult`: both cryostasis techs +0.5, planetary infrastructure +0.25 each); research category keys are generated for all 13 categories, so the research policies' `category_<name>_research_speed_mult` and `_draw_chance_mult` options map
- economy: `trade-output`, `unity-output`, `influence-income`, `outpost-cost`, `district-cap`, `district-cap:<rural type>`, `building-cost`, `building-speed`, `district-cost`, `district-speed`
- stability: `amenities`, `amenities-use`, `happiness`, `happiness:worker`, `stability`
- ships and armies: `ship-fire-rate`, `ship-hull`, `ship-speed`, `ship-cost`, `ship-armor`, `ship-shield`, `ship-evasion`, `weapon-damage`, `war-exhaustion`, `logistic-upkeep`, `army-damage`, `army-damage:defense`, `army-damage:attack`, `army-morale-damage`, `army-health`, `defense-armies`, `army-cost`
- class keys (tech track A, 2026-12-16): `ship-hull:<hull>` (`shipsize_<class>_hull_mult`), `ship-build-speed:<hull>` (`shipsize_<class>_build_speed_mult`, build days divided by `1 + x`, floor 0.1), `ship-cost:<hull>` (`ship_<class>_cost_mult`), `weapon-damage:<kinetic|energy|explosive|strike-craft>` and `weapon-fire-rate:<...>` (`weapon_type_<type>_weapon_*_mult`; `damageType` on each weapon row comes from its `weapon_type_*` tag in `component_templates`, point defence keeps its own damage type). `weapon-damage` and `ship-fire-rate` without a class remain global. Kinetic keys were global before track A and are now per class (deviation: the old mapping over-applied them to energy and explosive weapons)
- stations and starbases: `station-output:<mining|research>` multiplies each owned station's deposit output (stations refresh monthly), `station-hull` and `platform-hull` scale starbase hull in `STARBASE_DEFENSE.maxOf`, `station-damage` scales outpost and starbase fire in `COMBAT.fireOutpost`, `starbase-upgrade-cost`, `starbase-upgrade-speed`, `starbase-building-cost`, `starbase-module-cost` scale the level, module and building plans in `starbases/orders`
- exploration and colonies: `survey-speed` (survey progress per day is `1 + x`), `anomaly-chance` (spawn chance), `anomaly-research-speed` (anomaly projects only, not archaeology), `terraform-speed` (project days removed per day), `habitat-district-cap` (added to district slots of habitat bodies in `COLONY.slotsOf`), `habitability:<class>` (`pc_<class>_habitability`, added to every pop's habitability on that class in `GROWTH.habitability`), `job-extra:<job>:<resource>` (flat resource per filled job on top of the job row, used by strategic-resource buildings and bio-reactors; multiplied by the job's output multiplier)
- keys read by traditions and perks: `ascension-slots`, `tradition-cost`, `trait-points` (the last is read by nothing until species modification)
- keys reserved for unbuilt systems (extracted and typed, read by nothing yet): edicts, ethic attraction, envoys, naval and starbase capacity, bombardment, megastructures, diplomatic weight, command limit, jump drives, intel and espionage, species modification, refugees and robot output.

Unmapped modifiers are dropped and counted per row in the report. A modifier source is a function `({ state, scope }) => ModifierSet` registered by its domain; the empire, colony, fleet, area and group scopes pick which sources contribute.

Not mapped, with the reason: `councilor_skill_add` (councilors have no skill), `frigate_*`, offspring and space-fauna keys (offspring is DLC, fauna is M16), `tech_space_*_nomads_mult`.

## Bio ship and vivarium techs (M35)

`EXTRA_TECHS` gained `00_biogenesis_tech.txt` (the four hull techs, their `_growth_1/2` and `_build_speed` lines) and `00_grand_archive_tech.txt` (`gravity-wells`, `gravity-snare-capacity-1..3`, `alien-cloning`). Their `country_uses_bio_ships` potential compiles to the country flag `uses_bio_ships` (tech mode only), so the bio techs exist only for bio-ship empires. `shipsize_<family>_stage_N_build_speed_mult` maps to `ship-build-speed:<family>-N`; new keys `capture-chance`, `capture-amount` and `vivarium-capacity-mult` feed the vivarium. `gravity-wells` and `alien-cloning` have no modifier of their own and are kept through `gated` (the bio-ships table names them). Not in the tree: `tech_mandibles_2-3`, `tech_weaver_bio_*`, `tech_growth_chamber_1-2` and `tech_controlled_mutations`.

## Tech names

No Stellaris tech name is used. A tech's display name is built from its main effect through our phrase table `tables/text/tech-names.json`, keyed by unlock kind or modifier key plus tier (for example a mineral-output modifier at tier 3 becomes a three-numeral "Mining" name); foundation techs are named from their area category with a tier numeral. Names are baked into the generated JSON by the script.

## Tech track A (2026-12-16)

Reconnection of base-game techs to systems that already exist. Coverage over the core tech files plus `00_strategic_resources_tech.txt` (script `scratchpad/techcov/cov2.py`): 248 of 398 techs present before, 311 after; core repeatables 22 of 24 present before, all 24 after. Changes in the extractor (`scripts/starreach/tables_technology.py`, `modifiers.py`, `triggers.py`, `tables_buildings.py`, `tables_economy.py`, `tables_ships.py`):

- `00_strategic_resources_tech.txt` joined `CORE_FILES`: refinery, chemical plant, crystal plant, mote harvesters, gas extractors and crystal mines are now extracted (see economy.md, Strategic resources). This also removes the four armor/shield-hardener "unknown trigger" cascades (their prerequisites were in this file).
- Tech `potential` triggers compile in a tech mode: `days_passed` and `any_relation` read as true (`TECH_SCALAR_LEAVES`, `TECH_BLOCK_LEAVES`), which reconnects federation-code, xeno-diplomacy and xeno-relations. Deviation: federation-code's date and contact conditions are not modelled, so it is open to every empire.
- A tech is kept when another table gates on it (`gating_techs` reads `potential`/`possible` predicates of every non-tech table) or when `capitalProductivity` names it. Capital-productivity 1-3 (`on_all_capital_buildings.txt`: `pop_bonus_workforce_mult` 0.05, 0.10, 0.15 from capital tier 2, 3, 4 of the game, our tiers 1, 2, 3) are read by `BUILDINGS.modifierSource` as `job-output:all` on the colony, the highest researched row whose tier is met winning, as the file's "unless the next tech and tier" clauses do.
- `tomb-world-adaption`: `pc_nuked_habitability` 0.2 maps to `habitability:tomb`.
- `planetary-shield-generator` and `bio-reactor` (1 and 2) are now extracted. The shield's `planet_orbital_bombardment_damage = -0.5` is `bombard-damage`, applied per bombarded colony in `BOMBARDMENT.strike`.
- The two explosive repeatables have an OR prerequisite (`tech_missiles_3` or `tech_swarmer_missiles_2`); the tree only supports AND, so the first member present in the tree is used. Deviation.

Track B (computers, combat roles, ship components) is built, see [military.md](military.md) "Computers, roles and track-B components": 18 techs added (afterburners, armor and shield hardeners, auxiliary fire control, combat computers 1-3 and autonomous, energy torpedoes, kinetic artillery, regenerative hull tissue, shield rechargers, space defense station) and 10 dropped as event-only (crystal armor 1-2, extradimensional weapon, scourge missile, swarm, amoeba, mining drone, space cloud and space whale weapons, skrand strike craft). `computer` and `platform` join the unlock kinds.

Remaining dropped techs, by reason (`REPORT.md` names it per tech): track B (10: event-only), track C (see "Tech track C" below), track D (none left: built, see "Tech track D"), not-built systems (12: hive/wilderness/volcanic-forge nodes, transcendent faith, wormhole stabilisation, agrarian idyll housing, autocurating vault), strategic deposits not modelled (4: zro, living metal, dark matter, betharian mines).

## Tech track D (2026-12-16)

Added: `penal-colonies`, `resort-colonies`, `slave-colonies` (gate the three colony decisions, [economy.md](economy.md) "Penal, resort and slave colonies"), `cloning` (prerequisite of `gene-banks`), `gene-banks` (clone army), `gene-seed-purification` (gene warrior), `morphogenetic-field-mastery` (xenomorph army; the three army techs stay in the tree because the army rows name them as prerequisites, [military.md](military.md) "Special armies"), `existential-campaigns` (gates the `wipe-them-out` war goal, military.md "Existential campaigns") and `ecological-adaptation` (`terraform_inhabited`, `technology/00_soc_tech.txt` line 2082; the loc text says "We need Ecological Adaptation to terraform inhabited planets"). Behaviour change: every terraform link now lists `ecological-adaptation` as a prerequisite, so colonies cannot be terraformed until the empire has it; its AI weight is the file's `@terraforming_tech_ai_factor` weight. Country focus rewards guarantee offers of several techs ([country-focus.md](country-focus.md)). Clone vats are built since M27 ([economy.md](economy.md) "Pop assembly"); still out: the clone-army building, the psionic army (needs `telepathy`, track C), the Shroud pleasure world.

## Observed statistics (2026-12-13)

From `stats/starreach/research.json` and `soak.json`.

- **Tree** (`research.json`): 164 techs, of which 94 carry a mapped modifier, 100 carry unlocks, 8 are foundations; 13 repeatables. The tree sits in the 150-220 estimate; foundations are far below the 30-60 estimate because the hull, component and building tables pulled most ancestors into real unlocks. The tier/area spread is physics 0-4 (8, 11, 11, 8, 11), society 0-5 (5, 14, 19, 15, 7, 1), engineering 0-5 (8, 10, 12, 11, 12, 1).
- **Start**: 20-21 start techs per empire; the start empire size is 57; each area starts at 16.6 research per month. Tier-1 techs cost 1000, so an empire with no expansion finishes about 3.3 techs in 10 years.
- **With expansion** (`expansion.json`, 3 seeds, 10 years): 23.8-24.1 techs per empire at year 10 (3.1-3.3 gained), and 32.7 at year 30 in the 30-year run.
- **Offer frequency**: over 10000 single draws among 12 eligible techs, the largest gap between a tech's drawn share and its weight share is 0.5 percentage points (test limit 2).

## Tech track C

Present now: `psionic-theory` (its `has_relic r_zro_crystal` leaf compiles to false because the model's relics are a different set, so the tech is reachable through its other branches), `telepathy`, `thought-enforcement`, the covenant techs `covenant-composer`, `-cradle`, `-eater`, `-instrument` (kept because the Shroud patron rows gate on them, M46; the old delve vision techs `precognition-interface`, `psi-jump-drive-1`, `psionic-shield` are gone with the visions), `epigenetic-triggers`, `gene-expressions`, `glandular-acclimation`, `subdermal-stimulation`, `gene-tailoring`. A tech with no modifier stays when a table row gates on it: `GATE_FIELDS` now also scans `add`, `remove` and `unlock` predicates and the `awards` lists of agendas and Shroud rows.

Still dropped, with reasons in `REPORT.md`: `psionic-barrier` (only the Dimensional Portal and astral rift events grant it), `node-culling-1..3` and `node-reformatting-1..3` (gateways to agendas that restore a culled gestalt node leader; gestalt node leaders are not modelled), `leviathan-techgenesis` (needs leviathan remains), `alien-life-studies` (granted by an event, used by a deposit building not built), `nanite-transmutation` (granted by the nanotech tradition as a research option, used only by the nanite transmuter, which needs the nanites resource), `xeno-linguistics` (`has_menace_perk`).

Agenda awards add banked progress: `RESEARCH.bank` stores a fraction of a tech's cost per tech (`EmpireResearch.banked`, capped at 1); choosing the tech to research adds `banked * cost` to the area progress. When the tech is the one under research the progress is added to it at once. `RESEARCH.addOption` (story op `research-option`, `add_research_option`) puts a tech into `EmpireResearch.options`: it is drawn into the offers of its area whatever its weight until known.
