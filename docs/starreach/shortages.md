# Resource shortages

Stellaris 4.6.2 replaced the flat deficit modifiers of energy, minerals, food, consumer goods, alloys and the three strategic resources with shortage situations (`common/situations/02_deficit_situations.txt`). Starreach ports them in `src/model/starreach/shortages` (`SHORTAGES`, with `BANKRUPTCY` for the default). Since M22 the situation rows (stages, approaches, monthly terms, endings) live in `situations.json` and run on the shared engine ([situations.md](situations.md)); `shortages.json` keeps the resource list, the progress-value and bailout-scale constants and the defaulted modifier, extracted by `scripts/starreach/tables_shortages.py`. The monthly step runs right after the economy; the AI approach step is `ai/shortages`.

## Old flat modifiers

`static_modifiers/09_static_modifiers_deficit.txt` still defines `energy_deficit`, `minerals_deficit`, `food_deficit`, `consumer_goods_deficit` and `alloys_deficit`, but `strategic_resources/00_strategic_resources.txt` gives these resources only `deficit_situation` (lines 25, 46, 74, 176, 228, 260, 288, 316), and a search of `common` and `events` finds no other reference. They are dead in 4.6.2 and are not applied, so no happiness -0.25, no output halving and no damage halving remain (`FOOD_DEFICIT_HAPPINESS`, `CONSUMER_GOODS_DEFICIT_HAPPINESS`, `deficitOutputMult` and `deficitDamageMult` were removed). `deficit_modifier` is set only for influence, unity, trade and five rare resources (file lines 138-546); the unity (-20 stability) and trade (worker output -25 %, empire size +100 %) deficits stay as they were.

## Audit against the files (M17, 2026-12-16)

Re-read `situations/02_deficit_situations.txt` and `static_modifiers/09_static_modifiers_deficit.txt` against `shortages.json`.

- Stage ladders match the files for all eight situations: `@stage_N_workforce_penalty` -0.33 / -0.5 / -0.66 / -0.75, `@stage_N_ship_penalty` -0.2 / -0.4 / -0.6 / -0.8 and `@stage_N_disengage_penalty` -0.1 / -0.25 / -0.5 / -0.75 (lines 1-14); the per-situation literals (pop growth -0.2 / -0.33 / -0.5 / -0.75, alloys ship armor and fire rate -0.33 / -0.66 / -0.99, strategic resource job output and weapon or speed penalties) were compared key by key.
- No double count: only `country_defaulted` from the static file is applied (bankruptcy); `energy_deficit` is commented out in the file and the other flat `*_deficit` modifiers are not applied (see "Old flat modifiers"). A test asserts the energy ladder and the alloys stage 4 values appear once on top of the empire's base modifiers.
- Food ship penalties (`ship_disengage_chance_mult`, `ship_weapon_damage`, `ship_speed_mult`, lines 936-942) hold only for `country_uses_bio_ships = yes`; energy's hold for `= no`. Starreach has no bio ships, so energy applies them to every empire and food never does, as the extractor already rewrites.
- Mismatches fixed: `ship_disengage_chance_mult` was unmapped, so the energy disengage ladder was lost; it now maps to `ship-disengage-chance` and the combat disengage roll reads it ([military.md](military.md#disengage-m17)). `ships_energy_upkeep_mult` (alloys, +0.1, +0.2, +0.2, +0.3) now maps to `ship-upkeep:energy`, which `SHIPS.refreshUpkeep` already consumes, and `starbases_energy_upkeep_mult` to `starbase-upkeep` (deviation: that key scales all starbase upkeep, which is energy in Starreach).
- Still unmapped (no consumer): `habitat_stability_add`, `planet_pop_assemblers_upkeep_mult`, `ship_sensor_range_add`, `deposit_blockers_cost_mult`, and the others listed under "Not ported".

## Lifecycle

| Rule | Value | Source |
| --- | --- | --- |
| Actual deficit | stockpile at 0 and net income below 0 (`has_actual_deficit`) | `politics/edicts` uses the same test |
| Start | a deficit exists, the situation's `potential` holds and none of that resource is active; progress 15 | `initial_progress = 15` in every situation; the files do not say when a situation is created, so starting at the first deficit month is a deviation |
| Monthly rise | `min(5, (1 - income / expenses) x 10)` while in actual deficit (monthly term 1; the two falls are terms 2 and 3, read from the row); income is `net + spent`, expenses are `spent` (`stock.spent`, the month's gross negative flows) | `situations/02_deficit_situations.txt` `monthly_progress`; `script_values/00_script_values.txt` line 57 (`deficit_situation_progress_value`: base 1, mult 10, max 5) |
| Monthly fall | -5 when net income is at least 0, -1 when the stockpile is positive but net is negative | same blocks (`resource_income_compare >= 0`, `has_negative_income_with_stockpile`) |
| Stages | progress below 25, 50, 75, 100 | `stage` blocks, each situation |
| Cleared | progress reaches 0: the situation ends, no effect | `on_fail` (`destroy_situation`) |
| Bankruptcy | progress reaches 100 | `on_progress_complete` |
| Abort | food for machine empires, consumer goods for gestalts (`country_uses_food`, `country_uses_consumer_goods`); `on_abort` then runs with its guard (`country_uses_food = yes` is false when the trigger holds, so no bailout) | `abort_trigger`, `on_abort` (M22: the engine runs the file's ops instead of a hard-coded no-bailout abort) |

Difficulty multipliers on the progress rate apply to players only and are not ported.

## Stage effects

Each stage gives a `modifier` and `triggered_modifier` rows; the model turns them into `ModifierSet` entries through one modifier source (`SHORTAGES.modifierSource`, label "Shortages"). Archetype rows (biological, lithoid) go through group scope, empire-kind conditions are evaluated against the empire context. Workforce penalties use `@stage_N_workforce_penalty` -0.33, -0.5, -0.66, -0.75, ship penalties -0.2, -0.4, -0.6, -0.8, disengage -0.1, -0.25, -0.5, -0.75 (file lines 1-14).

| Situation (file line) | Effects at stages 1-4 | Mapped to |
| --- | --- | --- |
| Energy (16) | researcher output -0.33 to -0.75; economic diplomatic weight and ship assembly -0.1, -0.2, -0.33, -0.5; weapon damage and ship speed -0.2 to -0.8; disengage chance -0.1 to -0.75; stage 4 all job output -0.1 | `job-output:researcher:<area>`, `diplomatic-weight:economy`, `assembly-speed`, `weapon-damage`, `ship-speed`, `ship-disengage-chance`, `job-output:all` |
| Minerals (316) | researcher, artisan and metallurgist output -0.33 to -0.75; pop growth -0.2 to -0.75; lithoid happiness -0.1 to -0.25 | `job-output:*`, `pop-growth`, `happiness` (lithoid group scope) |
| Food (815) | pop growth -0.2, -0.33, -0.5, -0.75; biological happiness -0.1 to -0.25 | `pop-growth`, `happiness` |
| Consumer goods (1304) | happiness -0.05 to -0.2, unity output -0.15 to -0.6, researcher output -0.33 to -0.75 | `happiness`, `unity-output`, `job-output:researcher:<area>` |
| Alloys (1556) | all job output -0.1, -0.2, -0.3, -0.5; ship assembly -0.25 to -1; ship armor and fire rate -0.33 to -0.99 from stage 2; ship and starbase energy upkeep +0.1 to +0.3 | `job-output:all`, `assembly-speed`, `ship-armor`, `ship-fire-rate`, `ship-upkeep:energy`, `starbase-upkeep` |
| Lattice crystals (1771) | all job output -0.05 to -0.2; weapon damage -0.3 to -0.9 | `job-output:all`, `weapon-damage` |
| Volatile particulates (1951) | same as lattice crystals | same |
| Nebular gas (2133) | all job output -0.05 to -0.2; ship speed -0.2 to -0.8 | `job-output:all`, `ship-speed` |

Mapping deviations: `weapon_type_energy_weapon_damage_mult` maps to the global `weapon-damage` (the same precedent as kinetic damage); `planet_pop_assembly_reduction` maps to `assembly-speed` with the sign reversed; `country_cost_mult` maps to building, district, ship, army and outpost cost; consumer goods upkeep keys are covered by `consumer-goods-upkeep`.

## Approaches

Each situation lists approaches (file lines per situation). The empire may switch with the command `set-shortage-approach { empire, resource, approach }` (rejected as no shortage, already that approach, or an approach whose `potential` fails). The default is `do-nothing`. The AI (`ai/shortages`, in the AI step of the shortages domain) weighs each approach as `ai_weight` base plus the stage bonus (file: +2 at stages 2 and 3 for the invest and cut approaches, `do-nothing` base 1) and takes the highest, first in file order on a tie. Only approaches with at least one modelled effect compete with `do-nothing`, so recycling (`planet_structures_cost_mult` and `planet_structures_<resource>_upkeep_mult` have no model) is never picked. Modelled approach effects: energy cut-science-investment (researcher -0.5, building energy upkeep -0.2), minerals cut-investment (researcher, artisan, metallurgist output -0.25 and upkeep -0.5), food invest-in-farmers (farmer output +0.083333, trade upkeep +1 per farmer job), alloys invest-in-alloys-production (metallurgist output and upkeep +0.5), consumer goods cut-investment (consumer goods upkeep -0.5, unity output -0.5, researcher -0.5).

## Bankruptcy

At progress 100 (`on_progress_complete`, events `deficit.1x0`):

- the empire receives the bailout `@bailout_*_base_amount` times `bailout_scaling_factor` of the resource (basic 1000, consumer goods 500, alloys 250, strategic 100: `scripted_variables/01_scripted_variables_megacorp.txt` lines 76-79; scale `min(15, floor(years / 10) + 1)`: `script_values/00_script_values.txt` line 1312), capped by the stockpile cap;
- `country_defaulted_effect` (`scripted_effects/00_scripted_effects.txt` line 6270): the `country_defaulted` modifier for 10 years (lines 6275, 6281: building, district, ship, army and outpost cost +25 %, influence output -50 %, unity output -50 %, weapon damage -25 %, from `09_static_modifiers_deficit.txt`), every building one tier down (`BANKRUPTCY`, from the building `upgrades` chain), each non-civilian ship lost with probability 0.5 (line 6296), and non-defensive armies destroyed;
- the other shortages of the empire are aborted and pay their own bailouts (their `on_abort`).

## Surfacing

Active shortages appear in the outliner's "In progress" group as `shortage:<resource>` rows ("stage N, progress P, approach"). The history log does not record them. Records of ended shortages are kept in `state.shortages.records` with the outcome (cleared, aborted, bankruptcy).

## Not ported

- Stage-4 `on_first_enter` events (`deficit.100` to `deficit.215`: faction loans, planet looting, deposit sacrifices) and the random `origin.4170` event.
- `deficit_trade_conversion_mult` (market conversion of deficits).
- Unmapped keys (see `src/model/starreach/tables/generated/REPORT.md`, section shortages): `pop_government_ethic_attraction`, `planet_jobs_consumer_goods_upkeep_mult`, `planet_pop_assemblers_upkeep_mult`, `habitat_stability_add`, `planet_buildings_hab_capital_upkeep_mult`, `ship_sensor_range_add`, `planet_building_refund_mult`, `planet_structures_cost_mult`, `planet_structures_<resource>_upkeep_mult`, strategic producer job outputs and upkeeps, `deposit_blockers_cost_mult`, `planet_clear_blocker_speed_mult`, `terraform_speed_mult`; cosmogenesis effects are dropped (no such planet class).
- Overlaps owned by other work: `colonies/growth` still skips growth during a food deficit (a stand-in for the dead static modifier) on top of the situation's pop growth penalty, and `colonies/queue` pauses on a minerals deficit.

## Soak comparison (100 years, soak-a/b/c, 2026-12-16)

Same code (including other agents' work in progress at 00:14) with and without this port; "before" restores the flat modifiers. Means over regular and gestalt empires at the year shown.

| Year | Stability before / after | Colonies under 25 | Techs | Physics per month | Empires in food / energy / CG / minerals deficit (before -> after) |
| --- | --- | --- | --- | --- | --- |
| 27 | 70.0 / 69.8 | 0 / 1 % | 49.8 / 50.0 | 36.7 / 36.1 | 0 / 2 / 0 / 2 % -> 0 / 0 / 2 / 0 % |
| 40 | 66.1 / 65.2 | 0 / 1 % | 58.4 / 58.9 | 43.5 / 45.7 | 0 / 2 / 0 / 0 % -> 0 / 2 / 0 / 0 % |
| 75 | 59.7 / 61.5 | 2 / 0 % | 75.1 / 76.7 | 52.5 / 58.0 | 4 / 21 / 8 / 10 % -> 0 / 2 / 0 / 2 % |
| 100 | 51.5 / 57.2 | 8 / 0 % | 84.9 / 86.5 | 50.8 / 61.5 | 14 / 38 / 17 / 14 % -> 0 / 4 / 0 / 0 % |

Breakaway revolts over three seeds: 26 before, 14 after (16 and 1 revolt starts seen at monthly sampling). The shortage situations punish gradually and the bankruptcy bailout refills the stockpile, so the late-game deficit collapse of the flat halvings (energy deficit in 38 % of empires at year 100) does not occur. Shortage records over the three seeds: energy 39 bankruptcies, 14 cleared, 14 aborted; lattice crystals 15 bankruptcies; minerals 6 bankruptcies, 20 cleared; consumer goods 5 cleared, 9 aborted; nebular gas 6, volatile particulates 2 bankruptcies; food 5 aborted. Energy and lattice crystals dominate because the strategic resources have no producer jobs in Starreach (only stations feed them), so any building upkeep that needs them drains the stock; this is an engine gap, not a file rule. Whether bankruptcy frequency is realistic against the real 4.6.2 saves was not checked beyond `deviations.md`.
