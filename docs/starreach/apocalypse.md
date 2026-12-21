# Apocalypse (M32)

Colossus, planet killers, titan auras, capital yards and the doomsday origin countdown. Code: `src/model/starreach/apocalypse/` (`weapons`, `targets`, `effects`, `orders`, `project`, `doomsday`, `auras`, `aura-picks`), `fleets/capital-yards`, `ai/apocalypse`. Tables: `scripts/starreach/tables_apocalypse.py` writes `apocalypse.json`. Tests: `src/test/starreach/apocalypse.smoke.test.ts`.

## Colossus project and weapon techs

- `ap_colossus` (`ascension_perks/00_ascension_perks.txt:1244`) lets an empire run the colossus project (`special_projects/00_projects_apocalypse.txt`): cost 50000 engineering (`engineering_technology`), at 50% progress the weapon choice (`apoc.110`, `events/apocalypse_events.txt:436`), on success `apoc.120` (`:553`) gives `tech_colossus` plus the chosen planet-killer tech and sets flag `colossus_project`. Progress per month is `research-speed` multiplier x max(income floor, net engineering) / cost (`EVENT_PROJECTS.costRate`, shared with distant-star projects). The AI takes the weapon with the highest `ai_weight` among those whose `potential` holds (`choose-planet-killer` command for a human player; default is that favourite).
- Planet-killer techs (`technology/00_apocalypse_tech.txt`: cracker 60, shielder 100, neutron 155, godray 215, nanobots 268, star cracker 313, smelter 339) are tech rows with prerequisite `colossus` and a potential gated on that flag (mapped to the perk) and on ethics: shielder pacifist, godray spiritualist or psionic ascension (`scripted_triggers/02_scripted_triggers_machine_age.txt:19`), smelter `can_get_planet_smelter` (`08_scripted_triggers_infernals.txt:42`).

## Weapons (10 files rows, 8 built)

All `PLANET_KILLER_*` in `00_weapons_planet_killer.txt`: power -7500 (colossus reactor 10000), minimum windup 90 days, cooldown 30 days, accuracy 1 (`weapon_components.csv:194-202`). Effects are `events/planet_destruction_events.txt` (smelter `infernals_1_events.txt` infernals.36). Target legality is `scripted_triggers/01_scripted_triggers_planet_killers.txt`: never shielded or star classes; cracker needs a hostile world, or an own/unowned test-fire planet; shielder needs a hostile or primitive world.

| Weapon | Effect on target | Source |
| --- | --- | --- |
| cracker | kill all pops, destroy colony, class shattered, clear deposits, add one random deposit set (10+6, 10+2, 8, 4), `colossus_victim` on populated worlds, capital sets `exterminatus` | planet_destruction_events.txt:20 |
| shielder | class shielded, clear deposits, society-10 deposit | :525 |
| neutron | kill all pops, destroy colony, `neutron_bombarded` 3600 d | :791 |
| godray | kill pops without an ethic, others take the spiritualist ethic, `god_rayed` 3600 d, own target also `uneasy_faith` 3600 d | :1114 |
| nanobots | kill hive/mechanical/machine pops, firer occupies the colony | :1381 |
| deluge | kill non-aquatic pops, class oceanic | :1881 |
| toxifier | destroy colony, class toxic, clear deposits (needs toxic god hull, not buildable) | :2264 |
| smelter | class volcanic with rerolled deposits, kill non-infernal/lithoid/machine pops, survivors' world occupied by firer | infernals_1_events.txt |

Victim and third-party opinions (`cracked_my_world`, ...) come from the `OPINION` rows added for each weapon; third parties are regular empires with contact to firer or victim who are in the victim's federation or hold equality or openness ethics. Each kill adds the pops to the victim's `popsKilled` ledger, which `WAR_EXHAUSTION` already reads. Every shot is logged in `state.apocalypse.shots`; `PLANET_KILLERS.firedWithin({ state, empire, days })` is the hook for the galactic community (M51).

## Fleet order

`destroy-planet { empire, fleet, body, weapon }` needs a colossus ship in a stationary fleet at the target system, an unlocked weapon, a legal target and no charge in progress. The shot fires after the windup if the fleet stays and the target stays legal; the ship cools down for 30 days. Casus belli `colossus` and goal `wg_colossus` (total war, surrender acceptance -1000, `casus_belli/00_casus_belli.txt:375`, `war_goals/00_war_goals.txt:634`) are legal when the attacker holds a colossus ship and policy flag `unrestricted-wars`; `stop-colossus` / `end-threat-colossus` (`:407`) are the defender-side goals.

## Titans and capital yards

- Titan hull and cap (1 per 4 upgraded starbases) already existed. M32 adds the capital-yards starbase building (`starbase_buildings:509`: 720 days, 1250 alloys, 25 energy upkeep, +2 shipyard capacity, shown by `tech_titans`) and the build gate: titan, colossus and juggernaut need a starbase with it (`CAPITAL_YARDS.allows`, `no-capital-yards` rejection). The files also allow a mega shipyard or an arkship; Starreach has a single home yard, so only the building gate exists.
- Titan auras (`00_utilities_auras.txt`, range 80): shield dampener (enemy shield), quantum destabilizer (enemy fire rate), subspace snare (enemy disengage chance), inspiring presence (own fire rate), targeting grid (own tracking), nanobot cloud (own armor/hull regeneration). Same-stack auras do not add; the higher priority wins. A titan design carries one aura chosen by `AURA_PICKS.pick` (weight 10 each; dampener x2 for energy lines and targeting grid x2 for kinetic lines, an engine rule). Enemy shield auras clamp current shields, as station auras do. Detection scrambler belongs to M29b and is not extracted.

## AI (`AI_APOCALYPSE.step`)

Titans: target `min(15, 1 + floor(0.1 x colonies))` under the hull cap, built when alloys are at least twice the cost and a capital yard exists. Colossus: built when the empire knows `colossus`, is at war and has none. Fire: the colossus fleet picks the best-weighted unlocked weapon with a legal target in an enemy colony system (pacifists use the shielder first, matching its x8 weight), else moves to the nearest enemy colony system. The war AI does not declare the `colossus` goal itself (a colossus is built during an existing war).

## Doomsday origin

`origin_doomsday` chain (`events/origin_events_1.txt:2129-2500`): origin.60 starts the countdown, doomsday_2 five days later, then three further stages of 3150 plus up to 900 days (`doomsday_3-5` modifiers on the capital: habitability, job output, stability, migration; `11_static_modifiers_federations.txt:377-428`), then 260 plus up to 80 days to origin.80, which acts as a cracker shot on the capital (shattered, deposits cleared and rerolled). The origin has AI weight 0 so only players and forced empires run it. Nomad escape (M37), planet devastation and the end-of-empire handling are not modelled; an empire whose capital dies keeps its other colonies.

## Deviations

- A colony cannot leave `state.colonies` (ids are indexes and 36 sites index by empire), so destruction zeroes pops, buildings, districts and queue and records the colony in `apocalypse.razed`.
- The weapon is chosen when the order is given, not by refit; the colossus design keeps an empty planet-killer slot.
- Nanobot cybernetic conversion, devolved species (stratum becomes residence) and threat are not modelled. Toxifier (toxic god hull), star cracker (crisis hull `star_eater`) and devolution (tech from M29b) are deferred.
- The colossus and juggernaut stay capped at one ship (existing rule).
- The 100 percent damage planet "armor" and exact windup variation from engine code are not extracted; 90 and 30 days are the file minimum and cooldown.
