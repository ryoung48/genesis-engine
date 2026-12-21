# Espionage and intel

Intel limits what an empire knows about another, spy networks raise it, and operations spend influence and network level for effects. Code: `src/model/starreach/espionage/` (`ESPIONAGE`, with sub-modules `intel` = `INTEL`, `networks` = `SPY_NETWORKS`, `operations` = `OPERATIONS`), the extractor `scripts/starreach/tables_espionage.py` (`espionage.json`) and the AI stand-in `ai/espionage`. State `GameState.espionage = { intel, networks, operations, records }`; `intel` is an N x N holder-major `Float64Array` that grows with the empire count.

## Intel

Each ordered pair (holder, target) of met empires holds intel from 0 to 100. Monthly (`INTEL.month`) it moves toward a floor: +12 a year (x `1 + intel-gain-speed`) when below, -1 a year when above, both applied as a twelfth each month. The floor is the highest value among the relations the pair shares (contact 10, non-aggression, commercial and guarantee 20, research, migration, galactic community and subject 30, defensive pact and overlord 40), plus 20 for the holder's embassy, plus half the trust, plus the spy network level. The level is the intel divided by 10, rounded down (0-10). The five categories unlock at government 1, diplomacy 2, economy 3, technology 3 and military 3 (the first level whose row in `intel_levels` is non-zero).

`INTEL.estimate({ state, holder, target, category, truth })` is what the AI reads: the truth at or above the category's unlock level, otherwise the truth times `1 + spread x (2u - 1)`, where `spread` is 0.5 at level 0 shrinking linearly to 0 at the unlock level and `u` is a hash of the pair, the category and the year (stable within a year, no random stream used). DP9 owns the readers; the observer view of a selected empire reads the same levels.

## Spy networks

`build-spy-network { empire, target }` needs contact and a free envoy slot (a network counts as one envoy in `ENVOYS.used`). Daily progress is `1 + size / 400 + spy-network-daily` with `size` the target's empire size (`COST.empireSize`); a level costs `5 + 5 x level`. The maximum is `50 - 10 x (target encryption - own decryption)` with the gap term clamped to 50 each way and the total capped at 100. With no free envoy (used above capacity) or above the maximum the network loses 1 level a month.

## Operations

`start-operation { empire, target, operation }` pays the influence and energy, reserves the operation's `spy_power_cost` of the network level and rolls once every 30 days (the monthly pass). A roll is `U(1,10) + infiltration bonus + floor(level / 5)`; a total of 14 or more is a success, and the operation completes after `difficulty` successes. The infiltration bonus is `clamp(-0.1 x (encryption - decryption), -0.4, 0.4) x 10`. A roll of 1 reveals the operation once: the target adds a `caught-spying` record against the empire and loses 10 trust. The reserved level is refunded when the operation ends.

| Operation | Influence | Energy | Spy power | Difficulty | Effect on success |
| --- | --- | --- | --- | --- | --- |
| Gather information | 20 | 4 | 10 | 4 | +10 intel |
| Diplomatic incident | 30 | 5 | 25 | 5 | every empire in contact with the target (other than the actor) gets a `diplomatic-incident` record against the target |
| Extort favors | 60 | 7 | 35 | 6 | moves up to 25 influence from the target to the actor |
| Smear campaign | 60 | 7 | 35 | 7 | a `smear-campaign` record from every other contacted empire against the target |
| Steal technology | 80 | 8 | 40 | 8 | 25 % of a technology's cost (the actor's cost) as progress in that technology's area, for a tech the target has and the actor lacks |
| Sabotage starbase | 100 | 9 | 45 | 9 | destroys one module of a random target starbase |
| Spark rebellion | 250 | 14 | 70 | 11 | only against the galactic emperor with imperial authority 50 or less and no civil war running: the owner leads a galactic rebellion (`galactic-politics.md`) and its spy network loses 50 levels |


## AI stand-in

`AI_ESPIONAGE.step` is a minimal stand-in for DP9: for each rival and each war enemy in contact it builds a network if an envoy slot is free; with a network it starts one operation at a time chosen at random from the affordable ones (sabotage and spark rebellion only at war), but only when a roll succeeds with probability at least 0.2 and influence is at least twice the operation's cost.

## Constants

| Constant | Value | Citation |
| --- | --- | --- |
| Intel floors, cap 100, +12 and -1 a year, trust 0.5, embassy 20 | as above | Stellaris `defines` `INTEL_*` |
| Spy network | 1 a day + size / 400, 5 + 5 x level, base 50, 100 max, decay 1 a month | `defines` `SPY_NETWORK_*` |
| Operation rolls | every 30 days, 1-10, 14 | `defines` `ESPIONAGE_OPERATION_*` |
| Operation costs, spy power and difficulty | as the table | `espionage_operation_types/operations.txt` |
| `levelRollDivisor` 5 | one roll point per 5 network levels | Documented: with the bonus at most 4, a score of 14 is unreachable without a network term; at 5 a level-50 network (the base maximum) adds 10 and succeeds 70 % of the time, a level-20 network 10 % |
| `estimateError` 0.5, `infiltrationDiceScale` 10 | | Documented: the files give only which categories a level reveals |
| `opIntelGain` 10, `opStealTechShare` 0.25, `opRevoltProgress` 25, `opExtortInfluence` 25 | | Documented: one operation's effect is about a year of the matching slow process |
| `opDetectionRoll` 1, `opDetectionTrustLoss` 10 | | Documented: a 10 % detection chance per roll, trust loss equal to 10 years of the monthly pact trust |
| AI minimum roll chance 0.2 | | Documented: keeps the AI from queuing operations that cannot finish |

## Deviations

- The plan's roll has no network term; `floor(level / 5)` is added (see the constant above).
- Spy networks are their own records rather than a `spy` envoy mode, so the diplomacy AI's envoy steering cannot overwrite them; they count against `ENVOYS.capacity` through `ENVOYS.used`.
- Encryption and decryption read the `intel-encryption` and `intel-decryption` modifier keys; only civics carry them today (some techs and traditions may add more), so most gaps are 0.
- Federation intel bonuses and the galactic custodian and emperor floors are not built.

## Observed

From `stats/starreach/espionage.json` (2 seeds, 30 years, 15 empires, the AI stand-in). Mean intel is 4-5 at year 5, 14-18 at year 10 and 38-42 at year 30 (mean level 3.5-4.0, so the five categories are open between most contacted pairs by year 25-30). Networks appear from year 7 on (3-4 at year 30, mean level 36-49 of the 50 base maximum). Operations completed by year 30: 44 and 23, by kind 15/4 diplomatic incident, 7/9 gather information, 8/4 smear campaign, 10/4 extort favors, 4/2 steal technology; none of sabotage or spark rebellion because no AI target is at war with a network. Of those operations 27 and 14 were revealed at least once (a roll of 1 in some roll of a 4-11 roll operation). Soak cost with these systems on: about 0.75-0.9 s of simulation per game year.

## Reproducing

`python -I -B scripts/starreach/extract-stellaris-tables.py` writes `espionage.json`. `src/test/starreach/espionage.smoke.test.ts` covers the rules above and writes `stats/starreach/espionage-unit.json`; the soak writes `stats/starreach/espionage.json`.
