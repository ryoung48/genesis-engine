# Crime and deviancy

Port of Stellaris 4.6.2 planet crime (regular empires) and deviancy (gestalt empires). Design and citations: plan DP50 (`plans/starreach-4x-game.md`). Branch-office crime and criminal syndicates are in `megacorp.md` (M31: `+25` crime on a host with an illegal office, the crime floor 5, the `crime-floor` clamp in `CRIME.level`); `crime_lord_deal` stays out of scope.

## Level
`crime = clamp(0, 100, (sum over groups count x 0.02 x (1 - happiness) + crime modifiers) x (1 + crime-mult))`, run at the end of each colony's stability pass (`CRIME.level`, `defines/00_defines.txt` 684-687). Gestalt empires use `deviancy` and `deviancy-mult` and scale by `1 - stability/100` (inference, calibrated on an observed machine capital). Stored in `colony.stability.crime`.

## Sources
`MODIFIER_MAP` maps `planet_crime_add/mult` and `planet_crime_no_happiness_add/mult` to `crime`, `crime-mult`, `deviancy`, `deviancy-mult`, so every civic, tech, tradition, edict, authority, councilor, perk and trait carrying them is extracted. Enforcer job -25 crime and patrol drone -20 deviancy (`job_enforcer.txt`, `04_gestalt_jobs.txt` 1818) on one `enforcer` slot; capital tiers 100/200/300 (`enforcers_add`); `sentinel-posts` un-skipped (`02_government_buildings.txt` 421); anti-crime campaign decision (`03_crime_decisions.txt`) -10 per 100 enforcers.

## Underworld and incidents
Yearly per colony: appear 25 / disappear 25 / nothing 50 (`00_on_actions.txt` 4074-4077; `crime.40`, `crime.41`). Underworld modifiers and incident modifiers come from `08_static_modifiers_megacorp.txt`; the yearly per-empire draw is `crime.50-53`. Criminal, deviant-drone and corrupt-drone jobs get 100 + 0.03 x crime slots (`CRIME_JOBS.slots`).

## AI
`automate_crime_management` (`00_crisis_exceptions.txt`): precinct house / state academy (max 3) or sentinel posts at crime > 30; crime > 15 with x1.5 score means from crime 20. Job micro: enforcer cut +1 a month below crime 1, -10 above crime 25 (`AI_AUTOMATION.enforcerMicro`); this is what keeps real enforcer jobs 36-41 % filled. The jobs fallback no longer offers enforcer-only buildings.

## Deviations
Incidents fire at once (not 1-300 days later); follow-up events and experimenter variants skipped; anti-crime energy upkeep not charged; micro tick assumed monthly; one AI rule for both score bands; `(1 - happiness)` and the gestalt stability scaling are readings.

## Soak (100 years, soak-a/b/c, regular empires; reference = real 4.6.2 saves)
| | year | real | before | after (a / b / c) |
| --- | --- | --- | --- | --- |
| crime median | 27 | 3.5 | 0 | 3.3 / 4.5 / 3.8 |
| | 60 | 1.6 | 0 | 6.1 / 1.7 / 2.3 |
| | 100 | 2.1 | 0 | 11.8 / 11.0 / 7.5 |
| crime p90 | 27 / 60 / 100 | 20 / 12 / 25 | 0 | 12 / 25 / 24 ; 10 / 12 / 52 ; 12 / 14 / 23 |
| share > 25 | 27 / 60 / 100 | 3 / 2 / 10 % | 0 | a 2/9/23 %, b 0/0/18 %, c 0/4/7 % |
| enforcer share of pops | 27 / 60 / 100 | 1.4 / 1.7 / 1.8 % | 0.4-0.8 / 7.7-10.9 / 11-12 % | 2.1-2.3 / 2.6-3.1 / 2.5-3.0 % |
| criminal share | | 0.1-0.3 % | 0 | 0-0.6 % |
| stability mean 27 / 60 / 100 | | | 67-74 / 63-70 / 52-54 | 72-74 / 61-66 / 55-60 |
| breakaways at year 100 | | | 1 / 2 / 6 | 4 / 5 / 5 |

Year-27 crime matches. Later years run high because the simulated colonies hold 2-4x the real pops (median 4-9k raw against 1.5-2.2k) and capitals reach tier 2-3 (200-300 enforcer slots against mostly tier 1), so crime per colony and enforcer share are above the reference; those come from growth and capital-upgrade behaviour, not from the crime rules.
