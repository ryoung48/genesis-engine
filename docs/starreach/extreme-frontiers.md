# Extreme Frontiers (M45, DP94)

Source: Stellaris 4.6.2 `common/anomalies/103_anomaly_categories_extreme_frontiers.txt`, `events/extreme_frontiers_events.txt`, `common/special_projects/05_projects_extreme_frontiers.txt`, `common/buildings/22_extreme_frontiers_buildings.txt`, `common/technology/00_extreme_frontiers_tech.txt`, `common/situations/13_extreme_frontiers_situations.txt`, `common/decisions/14_extreme_frontiers_decisions.txt`, `common/scripted_effects/extreme_frontiers_scripted_effects.txt`. Extractor: `scripts/starreach/tables_extreme_frontiers.py` writes `extreme-frontiers.json`; runtime `src/model/starreach/frontiers/{index,outcome,toxify}`.

## Anomaly categories

35 categories (levels 2-8) plus the four Machine Legacy ones of Unplugged share the table `categories`. Each row holds the planet-side weight (`spawn_chance`: `add = 3` per matching modifier, base 0), a survey gate, the `max_once` and `max_once_global` flags, and the `on_success` event compiled by `story_effects.event_ops` into story ops (resources, `income`, deposits, `clear-deposits`, techs, projects, sites, flags).

Extreme Frontiers shares the weighted anomaly roll. Regular empires use the human survey gate. For example, Subglacial Vibrations requires a non-machine surveyor, while the AI-only gate stays closed. Category claims are per empire or per galaxy. Forced jobs retain their mechanical identity and use the expansion reward operations at the target body.

New condition leaves (`tables/types`, `conditions`, `triggers.py`): `has-station-deposit` (`has_deposit_for = shipclass_mining_station | research_station | observation_station`), `has-strategic-deposit` (`has_any_strategic_resource`, deposits of category `rare`), `deposit-count` (`has_deposit = yes | no`), `system-planets`. New story op `clear-deposits` (`clear_deposits = yes`), and `if` tests that read the planet (`PLANET_OPS` in `story-effects`) now evaluate on the body the effect lands on.

## Special projects

The 19 projects of `05_projects_extreme_frontiers.txt` (two dendritian chronicle projects take their cost and success event from the inline script `extreme_frontiers/dendritian_chronicles`) are compiled with the archaeology story projects (`tables_archaeology.relic_project_rows` now reads `STORY_PROJECT_FILES`). `story_effects.py` emits deposit ids through `renames` (the deposit table is keyed by renamed ids, so earlier raw ids were ignored).

## Buildings and techs

`22_extreme_frontiers_buildings.txt` is now extracted: pinniped sanctuary (empire limit 1, 420 days, 250 minerals, 3 energy upkeep, `potential` owner flag `found_subglacial_pinnipeds`, so the AI never builds it), cryovault (420 days, 300 minerals, 4 energy, housing, needs `tech_cryovault`), bio furnace (420 days, 300 minerals, 3 energy and 3 food upkeep, 3 alloys, needs `tech_alloy_fossilization`). The six techs of `00_extreme_frontiers_tech.txt` are kept (`EXTRA_TECHS`, weight 0, banked by the story rewards).

## Toxify World

`situation_toxify_world` is built (M26 tables: status `built`, scope colony, start `decision`): stage end 1000, +10 progress a month (`13_extreme_frontiers_situations.txt:1`), approaches georadiation (dark flux 1 and lattice crystals 2 a month) and killswitch (1000 unity).

The decision `decision_toxify_world` (`14_extreme_frontiers_decisions.txt:60-107`) is a row of the decision table (`toxify-world`, `renames.DECISIONS`): `potential` is the file's own (`tech_georadiation_terraforming` held by the owner and `is_starting_planet_type`, `00_scripted_triggers.txt:583-595`, the planet classes of `potential`), `ai_weight 5`, so `AI_SECTORS` enacts it once the tech is known, never on the empire's capital and on one world at a time (`TOXIFY.aiMayStart`; approved by the user 2026-12-19, the files give no pace) (weight 5 is the AI minimum, `ai/sectors`). Enacting runs the file's effect: the `situation_toxify_world` starts on that colony (`start-situation` decision effect) and the 180-day `recently_toxified_planet` flag is set (a flag ledger entry holding the expiry day). The flag is read by `extreme_frontiers.2000` (`extreme_frontiers_events.txt:5520-5538`), which the situation runs monthly: while the flag is unset it adds 20 progress and runs `toxify_world` (`extreme_frontiers_scripted_effects.txt:583-670`): remove one random other deposit, add `d_georadiation_displacement`, set the flag for 180 days and pay the random, climate and class monthly income bonuses (`add_toxified_resource_big|medium|small`, `:536-565`, mult 2, min/max 100-500, 100-250, 10-75). `TOXIFY.registration` runs this cycle monthly. On completion (`finish_world_toxification`, `:676-749`) pops resettle on the capital, the colony is razed (`PLANET_EFFECTS.destroyColony`), deposits are cleared, the climate deposit (dry alloys, wet energy, cold minerals) and the class deposit (exotic gases, rare crystals or volatile motes) are added and the class becomes `toxic`. As in the file, nothing excludes the capital.

## Technologies

The six techs have `weight = 0` (`00_extreme_frontiers_tech.txt`). `tech_georadiation_terraforming` is given outright at the end of the analysis chain (`give_technology`, `extreme_frontiers_events.txt:5458`), a story op `grant-tech` (`RESEARCH.grant`, shared with the origin chains). `add_research_option` (`:2599`, `:2896` for alloy fossilization and cryovault) is the story op `research-option` (`RESEARCH.addOption`): the tech joins `EmpireResearch.options` and is drawn into the offers of its area whatever its weight, until known; `add_tech_progress` (`:1986`, `:2665`, `:3202`) is `RESEARCH.bank`, which adds the share of the tech's cost to the running research when it is the current one and banks it otherwise. The same API now serves the country focus rewards and the crisis path level techs.

## Deposits

`d_alloys_4`, `d_food_5`, `d_food_6`, `d_society_7` (`01_orbital_deposits.txt:746, 1713, 1827, 1842`), the toxify climate and class deposits and `d_georadiation_displacement` are extracted although their `potential` is `always no` or a planet class never drawn: the deposits table keeps rows that a story op or the toxify effect adds (`tables_special.frontier_deposits`).

## Needs approval (not built or kept)

- `has_shroud_dlc` read as owned, `has_encountered_tiyanki` treated as true (when an empire has communications with the tiyanki country is an engine rule). The survivalist scru branch, `from.controller` and the `is_ai` gate follow the files (see `unplugged.md`).
- The New Bratulla system, dendritian species creation, the first-use event, the chain counter UI.
- `ap_galactic_wonders` (and `ap_voidborn_habitat`) `add_research_option` effects are still a perk gate on the tech's `potential` (`tables_technology.RESEARCH_OPTION_TECHS`): they need a hook where an ascension perk is taken, which is outside this API.
- The `scripted:tech:*` ops of the distant stars tables (`tables_distant_stars.py:66-77`, `distant-stars/index.ts:30`) have no handler and merge `add_research_option` with `give_technology`; they need two ops and a handler each.
