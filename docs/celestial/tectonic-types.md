# Tectonic types

Scope: `:galaxy` for which body gets which type; the ground each type makes is terrain generation.

Every planet and moon with solid ground has a tectonic type: how its crust moves, or fails to, as the inside cools. It is shown on the **Seismology** line of the body's card, after the heat number, with a short description as a tooltip (hover, keyboard focus or tap). Bodies without a type show their heat regime there instead (dead, low, active or extreme); on every body the colored dot shows the regime. The texts are in `src/ui/wiki/stats/orbit/tectonic-types.ts`.

The twelve types are those the terrain generator can draw: [Mature Plate Tectonics](../terrestrial/tectonics.md), [Early Plate Tectonics](../terrestrial/early-plates-worlds.md), [Episodic Mobile Lid](../terrestrial/episodic-lid-worlds.md), [Sluggish Lid](../terrestrial/sluggish-lid-worlds.md), [Ridge-Only Sluggish Lid](../terrestrial/ridge-only-worlds.md), [Distributed Deformation](../terrestrial/distributed-deformation-worlds.md), [Squishy Lid](../terrestrial/squishy-lid-worlds.md), [Deformable Lid](../terrestrial/deformable-lid-worlds.md), [Drip and Plume](../terrestrial/drip-and-plume-worlds.md), [Heat Pipes](../terrestrial/heat-pipe-worlds.md), [Stagnant Lid](../terrestrial/stagnant-lid-worlds.md) and [Young World](../terrestrial/young-worlds.md).

## Changing it

On a generated main world the name on the line opens a list of all twelve with their descriptions. A pick is stored on the body (`OrbitBody.tectonicType`), so it is saved with the session, and becomes `GenesisParams.worldAge` the next time the world is generated. It changes nothing else in the system. A new seed, star or main world setting makes new bodies, which are given types afresh. The real Earth and every body without a map show their type without a list.

Sessions saved before bodies had a type load with a mature main world, which is what they had, and their other bodies are given a type.

## Which body gets which

`TECTONIC_TYPE.assign` (`planet/seismology/tectonic-type`) runs at the end of `applySystemSeismology`, after heat, water, temperature and class are final. A body that already has a type keeps it, so later edits to a planet do not swap it. The roll has its own seed, made from the body's place and size, so it moves no other roll.

Earth, Earth clones (with Luna or with rolled moons) and the homeworlds of galaxy capitals are always **Mature Plate Tectonics**. The main world of the Gas Giant Moon setting is a rolled moon and follows the table.

For every other body the first row that fits decides. Where a row has several types, the numbers are their weights.

| Body | Types |
| --- | --- |
| Gas giants, helium worlds, asteroid belts | none: there is no ground to shape |
| Regime "dead" (heat of 1 or less) | Stagnant Lid |
| Icy, regime "low" | Stagnant Lid |
| Icy, regime "active" or "extreme" | Squishy Lid |
| Still forming, or system younger than 0.5 billion years | Young World |
| Regime "extreme" (heat above 100) | Heat Pipes |
| Dwarf planet or small moon, "low" | Stagnant Lid |
| Dwarf planet or small moon, "active" | Drip and Plume 4, Heat Pipes 3, Squishy Lid 3 |
| Rocky planet, "low", with liquid water | Sluggish Lid 3, Ridge-Only 3, Stagnant Lid 3, Episodic 1 |
| Rocky planet, "low", dry or frozen | Stagnant Lid 5, Drip and Plume 3, Squishy Lid 1, Episodic 1 |
| Rocky planet, "active", system younger than 1.5 billion years | Heat Pipes 4, Squishy Lid 3, Deformable Lid 2, Drip and Plume 1 |
| Rocky planet, "active", 600 K or hotter, or 1.5 g or heavier | Deformable Lid 5, Squishy Lid 3, Distributed Deformation 2 |
| Rocky planet, "active", dry or frozen | Drip and Plume 3, Squishy Lid 3, Episodic 2, Deformable Lid 1, Distributed Deformation 1 |
| Rocky planet, "active", with liquid water, under 3.7 billion years | Early Plate Tectonics 4, Episodic 3, Sluggish Lid 2, Squishy Lid 1 |
| Rocky planet, "active", with liquid water, older | Mature Plate Tectonics 5, Sluggish Lid 2, Episodic 1, Distributed Deformation 1, Drip and Plume 1 |

Liquid water means some hydrosphere and a mean temperature between 0 and 100 °C. On the real solar system this gives Io Heat Pipes, Europa and Enceladus Squishy Lid, Venus Drip and Plume, and Mars, Mercury and the Moon Stagnant Lid.

## Where the rules come from

The source for the kinds, their order in a planet's life and what favors each is Worldbuilding Pasta's [Alternatives to Plate Tectonics](https://worldbuildingpasta.blogspot.com/2020/01/an-apple-pie-from-scratch-part-vb.html). Its author stresses that much of this is uncertain, that models disagree, and that two nearly identical planets can differ through history alone.

From the page:

- High internal heat, Io's above all, drives heat pipes, and a young Earth may have had them for over a billion years.
- Small bodies cool fast and end as stagnant lids, as do old ones.
- Water probably helps plates sink, so lasting plates are kept to worlds with liquid water. Venus, hot and dry, is read as drip and plume, squishy or episodic.
- Squishy and deformable lids suit a hot interior. High surface heat or gravity thins the stiff part of the crust.
- Subduction on Earth most likely began 1.4 to 2.1 billion years after it formed, and plates like today's about 3.7 billion years after. Between them came episodic or sluggish stages.
- A cooling world with water goes through a sluggish lid, perhaps ridge-only, before it turns stagnant, and may have a last episodic phase.
- Distributed deformation appears in models without a weak layer under the plates, which a dry world may lack.
- Movement of ice shells resembles a squishy lid more than plates. The generator has no ice type, so squishy is the nearest one.

Judgment calls, not from any source: every weight, the 0.5 billion year limit for a young world, the 600 K and 1.5 g limits (the page gives far more extreme cases), and reading the engine's heat regimes as stages of cooling. Hemispheric, lid-and-plate and ice tectonics are on the page but not in the engine, so no body gets them.

## How often each comes up

2,962 systems of two galaxies (seeds 1 and 2, 4,000 cells, Mature FTL), leaving out the 218 homeworlds, all mature:

| Type | Rocky planets with heat left | All bodies with ground |
| --- | --- | --- |
| Drip and Plume | 19.9% | 4.8% |
| Squishy Lid | 16.9% | 5.7% |
| Stagnant Lid | 15.7% | 73.4% |
| Heat Pipes | 13.8% | 12.0% |
| Episodic Mobile Lid | 11.1% | 1.2% |
| Deformable Lid | 7.8% | 0.8% |
| Distributed Deformation | 4.5% | 0.5% |
| Young World | 4.2% | 0.9% |
| Sluggish Lid | 2.3% | 0.2% |
| Ridge-Only Sluggish Lid | 1.4% | 0.1% |
| Mature Plate Tectonics | 1.1% | 0.1% |
| Early Plate Tectonics | 1.1% | 0.1% |

The first column covers 5,709 bodies and the second 52,991, most of them small, cold moons. "Rocky planets" includes moons of that size class.

## Limits

- A Gas Giant Moon main world keeps the size class of the small moon it was rolled as, although it is drawn at about three quarters of Earth's size. Its heat is computed from that size class, so about a quarter of them read "dead". Around a Sun-like star of the Sun's age, 500 seeds gave 33% Stagnant Lid, 27% Heat Pipes from strong tides, 8% Drip and Plume, 7% each Episodic and Mature, 6% Sluggish Lid, 5% Squishy Lid and 6% other types.
- A type is not re-rolled when a planet is edited, so a planet that is made much larger or moved keeps the type it was given.

## Checks

`src/test/celestial/tectonic-types.smoke.test.ts`: clones and homeworlds always mature, the solar system's bodies, no type without solid ground, a type that survives edits, every type turning up, and old saved sessions.
