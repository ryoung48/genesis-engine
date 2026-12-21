# Worlds

How made worlds join the galaxy after generation. Generated classes and features are in [galaxy-generation.md](galaxy-generation.md); megastructure stages and costs are in [economy.md](economy.md#megastructures-terraforming-and-rare-resources).

## New bodies

Bodies are arrays indexed by body id, laid out system by system at generation. A body made later (habitat, ring segment) is appended at the end of every body, deposit and feature array and listed under its system in `worlds.systems.madeBodies`; `BODIES.ofSystem` returns a system's generated and made bodies and is the only way systems are walked by the knowledge, colonization and station code. `BODIES.remove` blanks a body (class `removed`, no deposits, slots or caps) without shifting ids.

## Habitats

Finishing `habitat` (central complex: 1500 alloys and 200 influence, 1800 days, `tech_habitat_1`) appends a `habitat` body to the host planet's system: size 6, `habitability` 0.4 for any species, `district_set = habitat`. Districts: floor(6 + 0.25 x the system's major planets) slots (`max_habitat_districts_value`, `00_script_values.txt`); generator and mining caps equal the slots when the host planet has an orbital mining deposit, half of them otherwise; no farming. One habitat per system. The habitat is colonized with an ordinary `colonize` command and colony ship.

## Ring worlds

`ring-world-1` (5000 alloys, 300 influence, 1800 days) needs a single normal star, no colonizable planets and at least one planet. `ring-world-2` (10000 alloys, 4800 days) removes the system's planets and leaves four sections. Each `ring-world-3` upgrade (10000 alloys, 3600 days) appends a `ring-segment` body: size 10, ideal for every species (habitability 1.0), `district_set = ring-segment`, caps equal to its district slots.

## Class change

`WORLDS.changeClass { body, to, clearBlockers, rerollDeposits }` is the single entry point. It sets the body's class, optionally re-rolls the deposits, blockers and district slots (`DEPOSITS.rollOne`, the generation roll), optionally clears the blockers, and zeroes colony districts the new class's set does not allow. Terraform projects (`terraform/`, flags from the link row) and the arcology decision (`sectors/decisions`) are its callers. `WORLD_DISTRICTS` (`worlds/districts`) answers `districtSet`, `allowed` and `cityRow` for a class; `COLONY.districtLimit` returns 0 for a district the set forbids and `COLONY.districtRow` picks the city row the set names (`standard`: `city`; `ecumenopolis`: `arcology-housing`).

## Special worlds (DP48)

**Generated.** Volcanic (orbit 40-80, odds 0.2) and tomb (orbit 60-110, odds 0.15) are in the generation class pool from `planet-classes.json` (`common/planet_classes/00_planet_classes.txt`); nothing about generation changed in M10. Volcanic uses district set `volcanic-world` (city, generator, mining; the `geothermal` and `melting` rural districts map to generator and mining), tomb uses `standard`. Habitability is the DP1.6 preference table: 0 for species without a preference, and at least 0.5 for machine species (`machineHabitabilityFloor`).

**Made.** Ecumenopolis, hive and machine worlds never spawn (odds 0). Class modifiers (`planet_classes` `modifiers`: output, assembly speed, pop growth, housing use, volcanic metallurgist output) are a colony-scope source, `WORLDS.modifierSource`; the `habitability` key is left to `SPECIES_HABITABILITY`. District sets: `ecumenopolis`, `hive-world` and `machine-world` allow only `city`, and the ecumenopolis city district is the `arcology-housing` row (1500 housing, 500 alloys, 600 days, 5 energy upkeep, +300 housing from each of `housing-1` and `housing-2`).

**Conversions.** `terraform.json` carries 193 links, 103 of them `special` (`02_special_terraform_links.txt`; M50 added the candidate, barren, gray-goo and tomb-to-world links):

| Link | Energy | Days | Gate |
|---|---|---|---|
| habitable to gaia (`garden`) | 7500 | 3600 | perk `world-shaper` |
| habitable to hive | 10000 | 7200 | perk `hive-worlds` |
| habitable to machine | 10000 | 7200 | perk `machine-worlds` |
| hive or machine to habitable | 10000 | 7200 | `climate-restoration`; clears blockers and re-rolls deposits |
| hive to machine, machine to hive | 10000 | 7200 | `climate-restoration` and the target's perk |
| tomb to habitable | 10000 | 7200 | `climate-restoration` |
| tomb to gaia | 12500 | 9000 | `climate-restoration`, `world-shaper` |
| barren, barren-cold to a habitable class (candidate) | 5000 to 15000 | 3600 to 7200 | `climate-restoration` and the planet feature `terraforming-candidate` (static modifier at `static_modifiers/00_static_modifiers.txt:995-1013`, placed by the special-system templates) |
| gray goo to a habitable class | 1000 | 360 | `climate-restoration` and the candidate feature |
| any class to volcanic | file cost | file days | country flag `allow_terraforming_into_volcanic` (set only by the infernal crisis, M43) |

The link's `potential` (perk checks) is a predicate evaluated in the colony context, `TERRAFORM.available` and `validate` (rejection `not-available`). The arcology project is the decision `arcology-project` (200 influence, 10000 alloys, 3600 enactment days, half with Megacity Architects): it needs the `arcology-project` perk, no free district slot, no farming, mining or generator district and no uncleared blocker. Enacting it records a pending conversion on the colony (`ColonyRecord.conversions`); `DECISIONS.month` completes it through `WORLDS.changeClass`. A terraform project is keyed by the body, not the colony (M50): a body in an owned system with no colony can be terraformed, as the files allow for uncolonized planets, and only a body with a colony needs `tech_ecological_adaptation` (`technology/00_soc_tech.txt:2073-2083`, feature flag `terraform_inhabited`). A body runs one terraform or one conversion at a time. Toxic and frozen links (`ap_detox`, `ap_hydrocentric`), the Cosmic Storms gaia links, nanotech links, the evolutionary-predators and wilderness links (M36) and the tomb links that need the Toxoid policy or the Azaryn nucleus are not extracted (`REPORT.md`).

**AI.** `AI_WORLDS.step` runs before `AI_TERRAFORM` (which skips special links). Each month every AI empire scans the bodies of its owned systems and starts at most one project (several may run at once, M50). Links the files gate with `should_terraform_trigger` (`scripted_triggers/00_scripted_triggers.txt:4010-4033`; `gated` in the row) count only when the target is the main species' ideal class and that species is not lithoid, machine, robot or cyborg; their score is the file weight. The other links score the file weight times the habitability gain (over 0.1). The empire must hold the cost plus 250 energy (engine reserve, a deviation: the files budget terraforming as a 0.3 share of energy income, `ai_budget/00_energy_budget.txt:242-290`). `AI_SECTORS` enacts the arcology decision like any decision with weight 5 or more.
