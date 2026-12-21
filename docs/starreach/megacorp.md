# Megacorp: branch offices, criminal syndicates and the Caravaneers

Built in M31 (DP80). Source: Stellaris 4.6.2 (`C:/Program Files (x86)/Steam/steamapps/common/Stellaris`). Tables: `branch-offices.json` (`scripts/starreach/tables_branch_offices.py`), `caravaneers.json` (`scripts/starreach/tables_caravaneers.py`). Model: `src/model/starreach/branch-offices` (with the leaf `footprint`), `src/model/starreach/actors/caravaneers` (`tour`, `deals`, `casino`), AI in `ai/branch-offices` and `ai/caravaneers`. Tests: `src/test/starreach/megacorp.smoke.test.ts`.

## Branch offices

A branch office is a megacorp's holding on one colony of another empire (`BRANCH_OFFICES`, state `state.branchOffices`).

**Who may build one** (`game_rules/00_rules.txt` 2045-2260): the owner has the `corporate` authority (`can_build_branch_offices`, 2045); the host is a regular empire's colony (`can_support_branch_offices`, 2056; fallen empires, gestalts, AI and nanite worlds are refused, 2096); the host is not a fanatic purifier of another species; and the two empires hold a commercial pact, a federation or a subject tie (2096-2160). A criminal syndicate needs none of these but must not be at war or under truce with the host (`BRANCH_OFFICE_CRIMINAL_HERITAGE_HAS_TRUCE`) and observes a cooldown after an office closes. One office per owner and colony.

| Constant | Value | Source |
|---|---|---|
| `incomeScale` | 0.5 of the host colony's trade | `defines/00_defines.txt` 668 `BRANCH_OFFICE_INCOME_SCALE` |
| `influenceCostBase` / `PerJump` / `Max` | 75 / 5 / 1000 | 669-671 |
| `baseSlots` / `maxSlots` | 0 / 4 buildings per planet | 659-660 |
| `empireSizePerOffice` | 5 | 1120 `EMPIRE_SIZE_FROM_BRANCH_OFFICES` |
| `aiMinWorth` | 2.0 | 2770 `AI_MIN_BRANCH_OFFICE_WORTH_TO_ESTABLISH` |
| `syndicateHighCrimeMult` / `LowCrimeMult` | 0.75 / -0.5 | 688-689 `CRIMINAL_SYNDICATE_*_CRIME_MULT` |
| `criminalHostCrime` | 25 | `static_modifiers/00_static_modifiers.txt` 301-306 `has_criminal_branch_office` |
| `crimeCloseChance` / `Days` / `RandomDays` | 1 in 20 / 360 / 40 | `events/crime_events.txt` 2610-2660 (`crime.1000` monthly, `crime.1001`) |
| `criminalCooldownDays` | 3600 | `crime_events.txt` 2695 |

**Price.** `min(1000, 75 + 5 x jumps)` influence, where jumps are lane hops from the owner's capital system to the host system, times `1 + branch-office-cost` (country authority -0.4, civic -0.2, perk -0.15, edict -0.25; `branch_office_influence_cost_mult` and `planet_branch_offices_cost_mult` in `modifiers.py`).

**Value and income.** `value = incomeScale x host colony trade (ECONOMY.colonyFlows on a scratch record) x (1 + branch-office-value) x syndicate mult`. The value is recomputed monthly and paid as `pactTradeIncome` (`PACTS.month`, the same slot commercial pacts use), so it enters the owner's trade split. Syndicate mult applies to an illegal office only: `1 + low + (high - low) x host crime / 100`, i.e. 0.5 at no crime and 1.75 at maximum crime (the define names are the offsets -0.5 and +0.75; the plan's wording "x0.75 / x-0.5" was read as the multiplier added to 1, because a negative income multiplier would pay the host).

**Buildings** (`buildings/14_branch_office_buildings.txt`, 33 rows; 25 kept). Only capital planets have slots: `branch_office_target_max_buildings_add` on the capital tier (`buildings/00_capital_buildings.txt` 181 capital 1, major capital 2, system capital 4; hab, resort, slave and imperial variants in `capitalSlots`), capped at 4. A building costs 500 or 800 minerals plus 10 to 60 influence (the `nomadic_cost_switcher` inline script, non-nomadic branch), builds in 360 or 480 days, pays energy upkeep 2 to 3 and `produces x (1 + value / 100)`. Per row:

- jobs added on the host (`job_*_add`, pops units, 100 per job), merged into `COLONY.capacity` through the `footprint` leaf;
- host modifiers (`planet_*_trade_produces_add` become `job-extra:<job>:trade`; each civic-conditional copy has `needs` atoms), crime (`planet_crime_add 25`, scaled by `branch-office-holding-crime`) and crime floor 5 (`planet_crime_floor_add`, syndicate only);
- owner modifiers (`country_naval_cap_add` scaled by value; `job_capital_trader_add 200` for the row's civics, added to the owner's capital);
- `ownerNeeds` from `potential` (civic, legit, illegal, syndicate, origin atoms), `destroyedBy` and `convertTo`: a legit building becomes its illegal counterpart (and back) when the office's legality flips;
- `aiWeight`, `aiIncome` (the `has_monthly_income` factors).

Dropped, reported in `REPORT.md` under `branch-offices`: 19 conditional modifiers whose `potential` needs order buildings, councilor, dystopia or tradition state; 8 rows with unsupported conditions (`ai-emporium`, `clear-thought-clinic`, `psionic-offices`: synthetic corporate flags and `on_built` effects; `industrial-subsidiary`, `imperial-concession-port`, `living-metal-clinic`, `knightly-theme-park`: owner triggers not modelled); `executive-retreat` and `xeno-tourism-agency` (their techs are not in the tree); AI weight modifiers for galactic community membership and `num_jobs_with_tag` scaling.

**Legal and illegal.** `is_legit_or_legal_criminal` (`scripted_triggers/00_scripted_triggers.txt` 5514-5580) is "not a syndicate, or a syndicate with a tie to the host". An office stores `legal`, refreshed monthly. An illegal office adds 25 crime to the host and its income depends on host crime; every month the first illegal office whose host crime is below 1 may be flagged (1 in 20), and closes 360 to 400 days later; the owner then cannot open a new office for 3600 days.

**AI** (`ai/branch-offices`): for every megacorp, one new building per office with a free slot (best `aiWeight` times the `aiIncome` factors, 0 if `buildCheck` fails), and one new office a month on the colony with the best `value / price` among those with `value >= 2.0` and affordable influence.

**Empire size.** `COST.empireSize` adds `5 x offices x (1 + branch-office-empire-size)` (`research/cost`).

**Country focus.** `has_established_branch_office` and `branch_offices_established` are derived flags (`flags/derived`), which keeps `core-139` and `development-330` (88 of 147 cards, was 86).

## Criminal syndicates

A syndicate is a megacorp with `criminal-heritage` (`FOOTPRINT.syndicate`). Behaviour above: no pact needed, illegal offices, crime-scaled income, +25 host crime, counterpart buildings, exposure and cooldown. The yearly `crime_lord_deal` and syndicate councilor stay in the deferral list.

## The Caravaneers

An actor kind `caravaneer` (`actors/caravaneers`): one home trade station placed like an enclave on a standard star (`ENCLAVE_PLACEMENT.pick`, `megacorp_intializers.txt` `megacorp_caravaneer_init`), and **two** roaming fleets, not three. `megacorp_intializers.txt` 548-575 rolls one of the pairs 1-2, 1-3, 2-3 (`random_list`), launches the first at `@caravaneerfleetlaunch1` 9000 days and the second at `@caravaneerfleetlaunch2` 14400 days (lines 2-3), in random order; the user's saves agree (the home plus fleet 1 and fleet 2, never fleet 3).

**Tour** (`CARAVAN_TOUR`). On launch the fleet (10 destroyers and 6 cruisers, `megacorp_intializers.txt` fleet 1) picks `tourCounts` regular empires from the eligible ones by country count (`events/caravaneer_events.txt` 1324-1435: more than 29 empires 10, more than 14 five, more than 11 four, more than 8 six (the file's literal), more than 5 two, otherwise one), always flying to the closest remaining home system; at each it makes first contact (`RELATIONS.meet`) and offers a deal. After the last it returns home and starts a new tour 3600 days later (`caravaneer_scripted_effects.txt` 1866-1868). Deals decay after `@fleet1dealdecay` 4800 days (`scripted_variables/01_scripted_variables_megacorp.txt` 7). `recentVisitDays` 540 and `reofferDays` 360 are the timed flags `recent_cara_N010` and `cara_fleetN_getback`.

**Deals** (`CARAVAN_DEALS`; `cara_generate_deal1/2/3` 176, 506, 928 and `cara_execute_deal1/2/3` 350, 725, 1368 of the scripted effects). Fleet 1 draws a cost (a pop, 1200 alloys, 500 unity, a 180-day `6monthsocietycost`) and a product independently (1000 consumer goods, `vengralian_sales_contingent` 28800 days, `atmospheric_deodorizer_ready` flag, `spawn_pool_stimulants`, 2000 energy for gestalts); fleet 2 weights 100 per deal and 1 per repeatable (tech `prescient-data-modeling` for 3500 energy, sell a pop for 200 crystals, 2500 energy for a cruiser, 1700 energy for 200 nebular gas, 500 alloys for 3000 energy, 300 alloys for 750 minor artifacts); fleet 3 has the year-banded food-for-minerals swap, the strategic-resource swap and 2000 minerals for a destroyer. Weights and `needs` rules restate the `modifier = { factor = 0 ... }` blocks. Excluded with reasons in `REPORT.md`: the deals that need buildings, deposits, leaders or species made by an event (fleet 2: 1, 2, 3, 5, 8, 9, 10; fleet 3: 2, 3, 5, 6, 7, 8), and fleet 1's science-ship and housing/food-upkeep rows.

**AI answer.** The files give the deal options no `ai_chance`, so the default applies: uniform among take (if affordable), keep for later (`getback`), and exit (`CARAVAN` `AI_CARAVANEERS.answer`). A kept offer is answered again at the next visit.

**Home casino** (`CARAVAN_CASINO`, `cara.150` 332, `cara.200/210` 465-536, `cara.300/310` 721-817, `cara.333` 5643). CaravanCoinz packages 2600/3900/8450 energy for 8000/12000/26000; a slot spin costs 2783.92 and pays a weighted outcome (`slots` rows); a reliquary box costs 6194.21 coinz, with a 500-day cooldown, then from the sixth box 8450 energy growing 1.05 each time. Box contents: 1 Galatron (zero once any empire holds it), 59 empty, 140 regular split over 14 rows (100 each, the psionic one 1); the rows that give income grants (`add_monthly_resource_mult`) use `GRANTS.apply`. The AI visits the casino once a year (month 5) when it has contact with the home and either 10000 energy with +50 income or 3000 coinz, repeating until it exits: slots weight 1 (needs 3000 coinz), box 10 (needs 7000 coinz and not in energy mode), coinz 5 (energy 10000 or coinz below 50000), exit 1 (`cara.100` `ai_chance`).

**Galatron.** Relic row `galatron` (`relics.txt` 405). While held it adds `galatron_modifier` (+2 influence; its unity part has no counterpart) and the relic's `produces influence 3` (`galatronRelicInfluence`), plus the relic row's diplomatic weight 1.0.

**Timed deal modifiers** are mapped from `static_modifiers/08_static_modifiers_megacorp.txt`: `vengralian_sales_contingent` trade +15%, `6monthsocietycost` society research -1 per researcher, `spawn_pool_stimulants` growth +10%, `atmospheric_deodorizer_deployed` migration pull +1, `ancient_trade_route` trade +10%, `galatron_modifier`, and the payouts `extended_payout_goodest` / `extended_payout_good` (+40 / +6 energy and minerals a month, `payouts`). `bunkbeds_deployed` and `tupperware_deployed` have no counterpart (housing and food-upkeep multipliers), so their fleet 1 products and decisions are excluded.

## Deviations and deferrals

Engine-only or simplified:

- **Fleets are neutral.** Nothing attacks the caravan fleets, so `cara.x001` (evade), `cara.1002`/`900`-`940` (destruction rewards, the station re-founding) and the Galatron changing owner in war are not built. The user's fleet 1 disappeared around 2280 in the real game; the model's never does.
- **Visits** happen when the fleet reaches an empire's home system, not on every border crossing (`cara.N010`); the offer can be answered while it lasts (4800 days), not only when the fleet is present.
- **Yearly random events** `cara.4000`-`4932` (pops join the caravan or a colony, hulks, opinion events, theft) are not built.
- **Subsidiaries.** The subject-of-a-megacorp rules (`BRANCH_OFFICE_MEGACORP_OVERLORD`) are reduced to "a subject tie counts as a pact".
- **Value of an office** is `0.5 x` the host colony's monthly trade; the files say only "determined by the total trade of the colony".
- **Caravan-masters civics** (`civic_caravan_masters`, `00_civics.txt` 4471, and its corporate twin, `03_corporate_civics.txt` 2777) need `is_nomadic = yes` (Nomads DLC), not the Caravaneers. They stay dropped until M37; the plan's "unblocks caravan-masters" line was wrong.
- Tests do not model the real game's casino use: none of 299 saves holds `owned_cc_var`. The model's AI uses the casino only with contact to the home.

Real-game comparison (`C:/Users/rayou/Downloads/stellaris-observer`, 299 autosaves 2202-2500): no megacorp empire and no branch office anywhere (the only `auth_corporate` country is the Caravaneer home), so the branch office baseline is zero. The Caravaneers exist as the home plus fleets 1 and 2; unique empires that had a first contact with a caravan fleet: 1 (2202), 3 (2222), 11 (2242), 18 (2262), about 10 after fleet 1 vanished (2282-2342), 11-13 by 2362-2402. See the 2026-12-17 M31 entry in `plans/starreach-4x-game.md` for the model's 60-year run.
