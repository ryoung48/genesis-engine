# Crises, raids and the Great Khan (M52)

The three end-game crises, the Gray Tempest, the Great Khan horde, the marauder raids and mercenaries, and the War in Heaven (DP101). All numbers come from `tables/generated/actors.json` (`crisisTypes`, `marauders`, `grayGoo`, `constants`), extracted by `scripts/starreach/tables_actors.py` and `scripts/starreach/tables_marauders.py` from the 4.6.2 files named below; `tables_war.py` adds the `war-in-heaven` war goal. Names are ours, mechanics and numbers are the game's except where a line says deviation. See [galaxy-actors.md](galaxy-actors.md) for the actor roster and the fallen empires.

## One scaffold for the crises

`CRISIS` (`actors/crisis`) is rows-driven. A `crisisTypes` row says what triggers the crisis (`end-game` or an L-Cluster hook), its archetype, ship group and mix, how it reinforces (`home` fleets or `gates`), how it harms (`conquer` or `devastate`) and how it ends (`fleets` or `factory`). The primitives are shared:

- `CRISIS.create` makes the crisis empire and survey; `CRISIS.addFleets` draws fleets from the row's mix; `CRISIS.declareWars` declares `ae-total-war` on every regular and awakened empire; `CRISIS.conquer` takes a system whose owner has no fleet there and sends idle fleets to the nearest prey; `CRISIS.defeat` gives taken systems back and releases the empire.
- The end-game crises (swarm, machine, dimensional) are the same code as before M52: `CRISIS.month` rolls one of the three rows, spawns `10 x crisisStrength` fleets and reinforces with 3 fleets every 360 days. `state.actors.crisis` is their record; mid-game crises (the Gray Tempest) live in `state.actors.midCrises`, and the Khan's record in `state.actors.khan.record`.
- Subjects of the crisis (the horde's satraps) are never declared on and never conquered.
- `ACTOR_SCHEDULE` (`actors/schedule`) holds the shared timing: the monthly chance for a half-life of N months (`1 - 0.5^(1/N)`, the model for an `mean_time_to_happen`), the yearly pulse (`state.day % 360 === 0`) and the era years.

`AI_CRISIS` answers every active crisis, and the Khan, with `end-threat-ae` (awakened empires with `ae-total-war`). Peace with a crisis, guardian or horde is refused.

## Gray Tempest

Source: `events/gray_goo_events.txt`, `common/scripted_effects/gray_goo_effects.txt`, `common/ship_sizes/14_graygoo_ships.txt`, `common/country_types/00_country_types.txt:2465-2496`.

- Trigger: the L-Cluster opens with the `gray-tempest` outcome (`distant_stars_events_3.txt:1362-1369`, `graygoo.1`); `state.lcluster.hooks` carries the hook and `GRAY_GOO.month` spawns the empire (tech tier 3, line 2496, machine archetype).
- Forces (`graygoo.1`, lines 12-280): a nanite factory (ship size multiplier 160, speed 0, armor +50000) at the cluster's `lcluster-5` system, 4 garrison Tempest fleets there (1 mothership, multiplier 80, and 5 interdictors, multiplier 20: `create_graygoo_ships_1`), one such fleet at every gray goo world in the cluster, 7 roamers of 3 interdictors each (a mothership joins roamer 1 above difficulty 1, roamers 2-5 above difficulty 2, roamers 6-7 above difficulty 3; at the default difficulty 3 that is 1-5 with a mothership) and one fleet at each L-Gate.
- Waves (`graygoo.3`/`.4`, lines 329-457): every 3600 days a fleet at each gate, or 3 fleets at the factory when another empire holds a cluster system.
- Harm (`graygoo.2`, line 282): a gray goo fleet that bombards a colony to 100 devastation (`BOMBARDED.run`, armageddon stance, daily) kills all pops, destroys the colony and turns the planet into a gray goo world (`PLANET_EFFECTS.run` with kill-pops, destroy-colony and set-class).
- Victory (`graygoo.6`, line 460): destroying the factory fleet removes every gray goo fleet and ends the empire.
- Deviations: Roamers wander the cluster by random move orders instead of the game's aggro range 500. The gate fleet of the opener's own gate is skipped by owner (the game flags it `lcluster_lgate`).
- Not built: the Dessanu Consonance outcome (`graygoo.100+`, the `gray-goo-empire` hook).

## Marauder raids

Source: `events/marauder_events.txt`, `common/scripted_effects/marauder_tribute_effects.txt`, `common/scripted_triggers/02_scripted_triggers_marauders.txt`, `common/scripted_effects/mercenary_fleet_effects.txt`, `common/scripted_variables/00_scripted_variables.txt`. The old stand-in (plunder wars every 1800 days from the mid-game start, tribute shares, `khanYears`, `hordeMeanYears`) is gone.

| Step | Rule | Source |
|---|---|---|
| Contact | every month a clan has a half-life of 160 months to meet a regular empire that borders one it already knows | `marauder.2`, line 248 |
| Yearly check | from year 25, one pulse a year: 30 to start, 60 to do nothing (1 in 3 years); a target regular empire with contact to a clan that is neither raiding nor resting, and not raided in the last 1800 days | `marauder.100`, lines 4298-4350; `marauder.101`, 4355-4444 |
| Tribute tier | by the target's monthly mineral income: at most 50, 100, 150, 200, 250, above: 250, 500, 1000, 1500, 2000, 2500 energy, minerals or food; the same fleet still in the target's space costs 500, 1000, 2000, 3000, 4000, 5000 | `marauder_tribute_effects.txt:2-12`, `02_scripted_triggers_marauders.txt:5-10` |
| Raid fleet | years before 40: 6 outriders, 4 lancers, 1 void champion; before 60: 12/6/2; before 80: 18/10/3; later 24/14/4 | `create_marauder_raiders`, `mercenary_fleet_effects.txt:324-480` |
| Respite | 600 days after the raid ends (paid, driven off, destroyed or withdrawn) the clan raids nobody; the target is not raided again for 1800 days | `@raidcooldown`, `scripted_variables.txt:144`; `marauder.101` line 4444 |
| Hit | at an undefended planet (once per planet per 600 days): non-gestalt empires lose resources or, below 100 pops on the planet, 2 pops (50/50); machine or hive empires lose resources; servitor machines lose 4 non-robot pops. Energy and minerals 200, 300, 500, 700, 900, 1100 and food 50, 100, 150, 200, 250, 300 by tier | `marauder.103-108`, lines 5334-5631 |
| Withdraw | the fleet leaves 20 days after the hit and is gone after 360 days | `marauder.110`, `marauder.118` |
| Drive-off | a fleet that has lost half its power retreats; a destroyed fleet starts the 600 days | `marauder.113-115`, line 5967 |

`RAIDS.start` spawns the fleet at the clan's home and sends it to the nearest system with a populated colony of the target, sets the target's flags and hostility between clan and target only (no war). The AI decides the tribute through `AI_CRISIS`: a uniform choice between every resource it can afford at the quoted cost and refusing (`marauder.101` options carry no `ai_chance`). Paying subtracts the amount from the payer, deletes the fleet and starts the clan's 600 days; the clan keeps nothing, as in the file. A refused first offer is repeated at the higher cost when the fleet reaches the planet. Idle fleets of an empire at peace move to the raid fleet when their power matches it.

Deviations: the raid fleet bombards (indiscriminate) and the hit lands the day the colony reaches 15 devastation (`marauder.103`); the retreat threshold is the file's fleet power of 1500 / 2500 / 3500 / 6500 for raider fleet 1 to 4 (`raidRetreatPowers`, `marauder.113`, `marauder_events.txt:5985-6036`; our four raid fleets measure 2289 / 4102 / 6391 / 8679 on the current marauder classes); the withdrawn fleet is deleted at once instead of flying home.

### Hiring

- AI hires a raid (`marauder.150`, lines 6388-6670): from year 50, not genocidal, 5000 energy, a regular rival that is not raided and not a hired target, contact with a ready clan; weight 3 against 110, times 0 for honorbound warriors and xenophobic isolationists and 0.6 for peaceful traders; costs 3000 energy (`@raidcost`, line 162) and marks the target for 7200 days.
- AI hires mercenaries (`marauder.151`, lines 6675-7125): from `mid_game_years >= -10`, 6000 energy, no hire in the last 1800 days, at war with an equal or stronger empire, a contacted clan with an available fleet; 10 for each available size against 100 for none. Fleets (`mercenary_fleet_effects.txt:42-135`): large 16 outriders, 8 lancers, 6 void champions; medium 12/6/4; small 8/4/2. The contract ends after 1800 days (`marauder.50`, the AI never renews); a destroyed fleet is rebuilt after 300 plus 0-100 days (`marauder.51-54`, line 3417). The AI event charges no energy; the player prices (9000, 6500, 4000) are kept in the table.
- Availability (`marauder.85`, lines 4066-4190): from the mid-game start each clan gains one of its three fleets each year (30, 30, 30 against 80).

## The Great Khan

Source: `marauder.500` (line 7206) to `marauder.604`, `marauder_scripted_effects.txt`.

- Rising: from 3 years after the mid-game start and before the end-game start, each dormant clan rolls a monthly chance with a half-life of 100 years (times 0.66 from 50 years after the mid-game start, times 1.5 with exactly 2 dormant clans, times 2 with 3 or more; lines 7237-7266). More clans therefore raise the total rate but lower each clan's.
- Starting force (`make_khan_effect`, line 1315; `create_1st_khan_fleet`, lines 2-60; `create_marauder_fleet`, line 1545): the clan record becomes `horde`; the first Khan fleet is 12 outriders, 9 lancers, 4 void champions and 1 ancestral glory, plus 3 marauder fleets of 11/5/4/1. The Khan is safe for 7200 days and dies of old age 10800 plus 0-5000 days after the rise; afterwards he dies with 2 in 100 each month (`marauder.511`). Armies and constructors are not built.
- War: the horde declares `ae-total-war` on every regular empire; its fleets take undefended systems. Reinforcement fleets (11/5/4/1) arrive 180 days after the rise and every 340 days, unless the horde's power exceeds the cap: `marauder.520` (`marauder_events.txt:8165-8263`) stops at fleet power 100000 (difficulty 2 or lower), 250000 (3), 450000 (4), 600000 (5), 1000000 (6) (`khanFleetPowerCaps`).
- Defeat and return: when the Khan's fleet is lost (`marauder.505`, line 7619) he is exiled and returns after 180 plus 0-180 days with the second Khan fleet (12/9/4/1) and a marauder fleet (line 7653). The second loss (`marauder.509`, line 7770), or his death, ends the horde's leadership; the splinter event follows 200 plus 0-100 days later (line 7806).
- Satrapies (`marauder.555`, lines 8908-8990): a regular empire at war with the horde that has lost more than 2 systems and is weaker submits with a mean wait of 5 years (halved above 10 losses, tenth above 20, times 0.5 peaceful traders, 3 honorbound warriors, 2 xenophobic isolationists). It becomes a `satrapy` subject, the war ends and a garrison fleet of 22/14/8 (`marauder.553`, line 8775) sits at its home. Auxiliaries arrive every 400 plus 0-400 days (line 9039) by the satrap's naval capacity: below 100 small, 100-199 medium, 200-299 large, 300 or more very large (`create_*_marauder_auxiliaries`, lines 1667-1933).
- Splinter (`marauder.600`, lines 9084-9145): weights 60 Diadochi (0 below 6 planets), 10 New Khanate (0 without planets), 10 Democratic Federation (0 below 2 satrapies or without planets), 10 Old Ways (0 while the horde has planets). Diadochi: 2 successors below 10 planets or 4 systems, else 4, each taking the nearest share of systems around a settled seed, through `BREAKAWAY.create`. Every successor and the reborn horde receive 20000 minerals, energy, alloys, consumer goods and food and 1000 influence (`marauder_scripted_effects.txt:193-198`). The New Khanate and the Democratic Federation remove the actor record, so the horde empire becomes a regular empire (honorbound warriors and peaceful traders personalities). Old Ways returns the clan to dormant and the Khan can rise again. All satrapies are released.
- Deviations: the 4.6.2 file has no rule that a horde with fewer than 4 systems is destroyed (the plan said so); none was built. The Democratic Federation is a New Khanate with another personality. The Diadochi keep no fleets (the horde's fleets are disbanded). Starbase flipping, liberation events and the Khan's exile travel are not built.

## War in Heaven

Source: `events/war_in_heaven_events.txt`, `common/war_goals/02_event_war_goals.txt:29`.

- The first awakened fallen empire is the first sleeper. Each month, with a half-life of 5 years (`war_in_heaven.1`, line 97), a dormant non-machine fallen empire with a strong enough fleet wakes as its ancient rival. Every regular empire may not start wars for 3600 days (`ai_no_wars`, lines 110-121) and a 720-day timer runs (line 122).
- After the timer, with a half-life of 1 year (`war_in_heaven.3`, line 299), the rival declares the `war-in-heaven` war goal (total war, surrender acceptance -1000, war exhaustion 0.25, no surrender or demand surrender) on the first sleeper.
- Every regular empire picks a side or stays out (`war_in_heaven.4`): weight 100, times 5 next to the sleeper, times 2 within 2 jumps. A side joins the war as an ally (`WAR_RECORDS.enroll`).
- The war ends with the loss of either awakened empire (`war_in_heaven.10`, line 1089) or when it ends in a peace.
- A sleeper needs a fleet power above 60000 (`wihMinFleetPower`, `war_in_heaven_events.txt:86`, `:281-294`); fallen fleets now measure 255000 to 370000 (M55, `galaxy-actors.md`). Joining empires do not become preset subjects (thrall, signatory, dominion, satellite, political client, herald); the preset agreements belong to M34. The league of non-aligned empires and the galactic community branch are not built; staying out is the "league" side.

## Voidworm plague (M39b)

A fifth roaming actor reusing the scaffold's pieces rather than its `CRISIS` records: the voidworm actor stays a fauna actor and only its `ActorRecord.kind` flips to `crisis` while the plague runs, so `ACTOR_HOSTILITY.sync` makes it hostile to everyone and `ACTOR_ROSTER.PEACELESS` stops peace, then it flips back at the end and hostility is cleared. It is not in `state.actors.midCrises`, so `AI_CRISIS` never declares war on it; the empires meet it through the plague situation instead. Fleets come from `ACTOR_FLEETS.spawn` (`designOf` is now exported). Victory is per empire: completing the plague situation grants bombardment immunity, and the crisis ends once every regular empire is immune or the last nest is dead. Details and constants in [grand-archive.md](grand-archive.md).

## Machine Age crises and menace (M41)

Two player-style crisis paths (the `ap_cosmogenesis` and `ap_become_the_crisis` ascension perks) and the Synth Queen end-game crisis. Rows come from `tables/generated/crisis-paths.json`, extracted by `scripts/starreach/tables_crisis_paths.py` from `common/crisis_paths`, `crisis_levels`, `crisis_objectives`, `menace_perks`, the Synaptic Lathe buildings and the cosmogenesis megastructures; the code is `CRISIS_PATH` (`crisis-paths`, with the sub-domains `objectives` and `lathe`), `SYNTH_QUEEN` (`actors/crisis/synth-queen`) and `PAPERCLIPS` (`situations/paperclips`). Only regular empires hold a path. The paths are held with perks that the AI takes through `AI_TRADITIONS` like any other perk (rows `cosmogenesis` and `become-the-crisis`); the extractor now keeps their gates (`CRISIS_PERK_CONSTANTS` in `tables_traditions.py`: no galactic emperor, no ambitions, the Nemesis and Machine Age DLCs owned; `is_player_crisis` reads the two perks; `galaxy_percentage` is the share of systems owned, new condition op `galaxy-percentage`, so both perks weigh 0 under 10 percent of the galaxy and x2 above 20 percent) and the flag `crisis_perk_held_elsewhere` stands in for the "another empire already holds it" term (raised on every other empire when a nemesis starts).

### Levels

A record (`state.crisisPaths.records`) is made the first month an empire holds the perk and opens level 1. One level a month at most, when all gates hold (`CRISIS_PATH.advance`): the currency, the level tech, the theses, the special project and independence.

| Path | Level currency | Gates | Source |
| --- | --- | --- | --- |
| Cosmogenesis (advanced logic) | 0, 4000, 10000, 22000, 60000 | `tech_cosmogenesis_crisis_1` to `_4` for levels 2 to 5; level 5 also needs 2 applied theses and not being a subject | `crisis_levels/00_crisis_levels.txt:545-662` |
| Nemesis (menace) | 0, 1000, 2000, 5000, 10000 | special projects 1 to 4 (3000, 6000, 12000, 20000 society research points); level 5 not a subject | `crisis_levels/00_crisis_levels.txt` (nemesis levels), `special_projects/00_projects_nemesis.txt:97-480` |

Each unlock applies the level's menace perks as a modifier source (`menp_cosmo_objectives` +10 percent physics output, `menp_cosmo_features_2/3/4` +10 percent society, engineering, physics output, `menp_easily_replaced` +50 percent ship build speed, `menp_ship_chipper` +50 percent weapon damage, `menp_relentless_aggression` -75 percent war exhaustion, `menp_paid_in_ambition` -30 percent ship upkeep; `menace_perks/00_menace_perks.txt`). The unlock tooltips (ships, purge, star eater, megastructure) have no effect here. Cosmogenesis unlocks also raise research option flags (`research_option_tech_*`, from `add_cosmogenesis_level_N_perks`, `scripted_effects/02_machine_age_effects.txt:15-90`) that gate the technology rows `cosmogenesis-crisis-1..5` and `cosmogenesis-world`; the Synaptic Lathe techs are ordinary tier 5 rows behind `cosmogenesis-world`. `MENACE_PERK_MINIMUM_ACTIVATION_TIME` 360 days (`defines/00_defines.txt:1455`) is read as the minimum time at a level before the next one (our use; the game uses it as the swap lock of an activated perk).

### Objectives

Rewards are `max(min, round_to(base - n x playable [+ m x galcom members]))`, divided by the galaxy system count for the ship, base, purge and world rows (`crisis_objectives/00_crisis_objectives.txt`). Built:

| Objective | Event | Source |
| --- | --- | --- |
| Research tech (100 - 10n, round 5, min 10) | each tech learned | `events/machine_age_crisis_menace_objective_events.txt:9-24` |
| Research thesis (8000 - 400n, round 500, min 1000) | thesis project done | same file:28 |
| Neural chips | advanced logic the world produced that month | same file:164-200 |
| Scholarium vassals (150 - 10n, round 30, min 30) | yearly, per scholarium subject | same file:33-70 |
| Science nexuses (600 - 50n, round 200, min 200) | yearly, per `research-nexus-3` or `-restored` | same file:200-240 |
| Galcom science resolution (100 - 2.5n, round 10, min 50) | yearly, 1 to 5 times per active galactic studies resolution | same file:78-160 |
| Destroy enemy ships (3000 / systems, min 3) | each destroyed ship of a war enemy where the nemesis has a fleet | `nemesis_crisis_menace_objective_events.txt:57-85` |
| Conquer worlds (100000 / systems, round 50, min 100) | each colony taken from another owner | same file:195-225 |
| Vassalise empires (300 - 25n, round 50, min 100) | each new subject | same file:228-250 |
| Have vassals (35 - 2.5n, round 5, min 10) | yearly, per subject | same file:252-282 |
| Destroy empires (700 - 25n, round 50, min 100) | an empire eliminated in a month the nemesis conquered a world | same file:15-30 |

The thesis and the special projects are research sinks of our own: each month `0.5 x` (the empire's net physics, for the thesis; net society, for the projects) is added to the project (`PROJECT_SHARE`, deviation: the game spends scientists and a research slot). The thesis costs 75000 plus 70000 per thesis done (`technology/00_machine_age_tech.txt:374`, `@fallentechcost` 70000). Not built: destroy starbases (the same reward as ships, folded into ships), purge pops, destroy worlds, upsetting operations, breaches of galcom law.

### Synaptic Lathe and the cosmogenesis world

The world and the needle are not megastructure sites; the record carries them (`PathRecord.worldDone`, `capital`, `modules`, `needleDone`). Costs are paid in monthly instalments over the build (deviation; the megastructures pay up front), one project at a time, chosen by the AI in order: world, needle, major capital, super capital, then the modules `life-support`, `overclocker`, `resonator`, `preserver`, `stabilisator`, `reactor` (`validator` and `cogitator` are never built: their country modifiers are not extracted). Numbers: world 2400 days, 300 influence and 15000 alloys (`megastructures/16_cosmogenesis_world.txt`); needle 4800 days, 17500 advanced logic, 1000 dark matter and 50000 alloys (`16_cosmogenesis_needle.txt`); capital housing 2000, 4000 and 10000, major and super capital 2500 alloys over 480 and 600 days, modules 1500 alloys, 300 of the rare resource and 600 advanced logic over 480 days, two of each (`buildings/20_machine_age_buildings.txt:1455-2075`). Pops are uploaded as neural chips from non-capital colonies, `resettleDeclineRate` 100 a month (`purge_types/00_purge_types.txt:462`; our reading of the unit), up to the housing. Chips make `0.375` research of each area and `0.025` advanced logic times `pops x 0.01 / 20`, `+1` research and `+0.5` logic per overclocker, `x(1 + 0.01 x raw)` per resonator, and cost `4.5` energy times `pops x 0.01 / 40` (`pop_jobs/13_machine_age_jobs.txt:193-232`, `script_values/04_script_values_machine_age.txt:464-506`).

The needle ending (`events/machine_age_crisis_events.txt:2753-3160`, 7500 to 7516) is reduced to: 32 days after the needle (10 + 7 + 15 from events 7510, 7515, 7516) every ship of the empire is disbanded, every colony of the empire and of a tenth of the stars is emptied and destroyed, the empire's systems and outposts are released and the record ends, so the empire is eliminated. The game destroys 18, 36, 52 or 70 systems by galaxy size; the tenth is ours. The fallen empires' war on the cosmogenesis empire at level 5 (event 7120), the thesis random events (7200-7240), the materialist "cease and desist" choice (7285, `cosmogenesis_aborted`) and the exodus travel are not built.

### Level 5 nemesis

`declare_crisis_effect` (`scripted_effects/galactic_community_effects.txt:40`) passes the community resolution that declares the crisis. Here every other regular empire declares `end-threat-crisis` on the nemesis (the goal was unbuilt; `CASUS_BELLI` now allows it against a record with `declared`). Leaving the federation and the community is not built.

### Synth Queen

`synth-queen` is a fourth end-game row (weight 10 beside swarm 10, machine 10, dimensional 8, `events/crisis_trigger_events.txt:59-278`; `CRISIS.spawn` now draws by weight, and the row's `reinforce: none` makes `CRISIS.month` leave the queen to `SYNTH_QUEEN.month`). Ship classes `queen-titan`, `queen-royal-guard` and `queen-harrier` read `ship_sizes/26_synth_queen.txt` (lines 7, 59, 90). Timeline from the spawn day:

| Time | Effect | Source |
| --- | --- | --- |
| 0 | a titan and 6 war fleets of 9 harriers and 2 royal guards at the home system | `scripted_effects/02_machine_age_effects.txt:680-1190`, `synth_queen_create_war_fleet` 1418 |
| 0, 360, 720 days | the storm covers the home system, then every system within 1 and 2 jumps; colonies in it are killed and become gray goo worlds | `machine_age_crisis_events.txt` 8005, 8010, 8015 (+360 days each) |
| 1080 days | the fallen empires are weakened: 80 percent of their fleets disbanded once, then one colony destroyed every 180 days, non-capital first | 8030, 8042 |
| no fallen colony left | the doomclock starts: `3 x cuberoot(crisisStrength)` a month, stages end at 500, 800, 900, 1000 | `situations/08_machine_age_situations.txt:608`, event 8043 |
| stage 3 (800) | the queen declares war on every regular and awakened empire and conquers (`CRISIS.declareWars`, `CRISIS.conquer`) | 8510 |
| stage 4 (900) | every regular empire gets +50 percent ship build speed (`queenslayer`) | 8530, `static_modifiers/22_static_modifiers_machine_age.txt` |
| 1000 | the queen wins: every regular and awakened empire's systems are transferred to her | 8500, 8506 |

The queen loses like every end-game crisis, when none of her fleets is left (`CRISIS.defeat` gives taken systems back); the game's own defeat rule is not in the files (deviation). The storm radius, the 80 percent, the 180-day hits and the queenslayer damage bonus against the queen are partly ours: the damage bonus, the queen's regeneration debuff, her combat modifier, the player-facing situation (712), convoys, outposts and the queen's dialogue are not built. The spawn site is the scaffold's farthest free system, not a fallen empire's capital (deviation).

### Paperclips

`situation_paperclips` (the Obsessional Directive civic, `08_machine_age_situations.txt:1459`) runs 119 months of countdown. At the end the consumer goods stock is compared with the quota (6000, `@paperclip_quota_ensign`, `07_scripted_variables_machine_age.txt:39`): above it, the stock buys `stock / 3` unity (`machine_age_events_2.txt` cyber.5005, option a) and the quota stays; below it, the quota falls by 1.2 (`@paperclip_scaling_factor`), unity output is -50 percent (`paperclip_failure`, the influence half has no mapped modifier) until a quota is met. A new run starts 30 days after the last. The other four rewards (energy, influence, research, victory score) and the nomad deposit are not built.

## Constants

All in `actors.json` `constants` (cited per line in `tables_actors.py`): `raidStartYears` 25, `raidPulseWeight` 30, `raidPulseNoneWeight` 60, `raidCooldownDays` 600, `recentlyRaidedDays` 1800, `raidWithdrawDays` 20, `raidKillDays` 360, `raidPopsKilled` 2, `raidServitorPopsKilled` 4, `raidPopsCeiling` 100, `contactSpreadMonths` 160, `hireRaid*` 50 years, 5000 energy, 3 against 110, `raidCost` 3000, `hiredRaidTargetDays` 7200, `merc*` -10 years, 6000 energy, 10 against 100, 1800-day contract and hirer flag, 300 + 0-100 rebuild, `mercAvailable*` 0 years, 30 against 80, `khan*` 100 years, 3, 50, 0.66, 1.5, 2, 180, 340, 180 + 180, 200 + 100, 10800 + 5000, 7200, 0.02, `satrapy*` 5 years, 2, 10, 20, 400 + 400, 100/200/300, succession weights 60/10/10/10, minimums 6, 2, 10, 4, grants 20000 and 1000, `wih*` 5 years, 1 year, 3600, 720 days, fleet power 60000 and side weights 100, 5, 2, 2 jumps. Retreat power `raidRetreatPowers` 1500 / 2500 / 3500 / 6500, Khan cap `khanFleetPowerCaps` 100000 / 250000 / 450000 / 600000 / 1000000. Tables: tribute tiers, raid fleets, mercenary fleets, Khan fleets, garrison, auxiliaries and the Gray Tempest rows.

## Verification

`src/test/starreach/marauders.smoke.test.ts` (contact spread, raid start at year 25 and only with contact, tribute tier by income, fleet size by age, payment and the 600-day respite, the AI decision, hit and withdrawal, drive-off, raid and mercenary hiring, mercenary contract and rebuild, Khan odds by clan count, the rise and its starting force, return after the first defeat, splinter after the second, old age) and `src/test/starreach/machine-crises.smoke.test.ts` (M41: path tables, level gates and the 360-day minimum, objective rewards, the world, lathe and needle, the nemesis objectives and level five, the Synth Queen timeline, the paperclip quota) and `src/test/starreach/crises.smoke.test.ts` (the shared scaffold for the three end-game crises, the Gray Tempest spawn, waves, devastation, victory and AI response, the War in Heaven wake-up, war and side taking).
