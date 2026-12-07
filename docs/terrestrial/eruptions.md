# Eruptions: the 10-year eruption history

Scope: terrain generation outputs and the genesis map. Placement and hazards are in [volcanism.md](volcanism.md). Code: `src/model/geography/terrain/eruptions`, `src/model/shared/random/poisson`. The same approach is used for quakes in [earthquakes.md](earthquakes.md).

Display only. Nothing here changes the history simulation, elevation or hazards beyond the land volcano shapes described in [volcanism.md](volcanism.md).

## History

`world.volcanism.eruptions` lists every VEI 4 or larger eruption of the last 10 years, sorted by `years` (years before the present). One entry is `{ volcano, region, setting, supervolcano, years, vei }`: `volcano` is the site index in `presentTectonics.sites`, `region` the primary vent's mesh region, `setting` one of `arc`, `andean`, `hotspot` (oceanic), `continentalHotspot`. Volcanoes are the active sites (arc and Andean cones, hotspot volcanoes under 2 Myr, and land hotspots); satellite vents are part of their site. Earth imports store an empty list. There are no future eruptions: nothing is stored or shown about the next one.

## Rates and draws

Global annual rates are scaled by `(planetRadiusKm / 6371)²`:

| VEI | Label | Rate per year | Source |
|---|---|---|---|
| 4 | Large | 0.544 | Papale 2018, Table 2 |
| 5 | Very large | 0.0731 | Papale 2018 |
| 6 | Huge | 0.0139 | Papale 2018 |
| 7 | Colossal | 3.56e-4 | Papale 2018 |
| 8 | Super | 5.9e-5 | Rougier et al. 2018 (1 in 17,000 years) |

The labels are display wording. Each class rate is split equally among its eligible volcanoes: VEI 4 all; VEI 5 to 7 all except oceanic hotspots (mainly effusive); VEI 8 supervolcanoes only. Return times are exponential (Papale 2018), so the process is memoryless: per volcano, from a stream seeded by the world seed and the volcano id, exponential waits at its total rate run backward from the present until 10 years are passed, and each eruption draws its size in proportion to the class rates. About 0.63 eruptions a year on Earth means roughly 6 in the window, so the map is sparse by design.

## Map display

In the volcanic danger sub-mode every eruption is a dot at its volcano's vent. Five bins by VEI (4 to 8) each have a colour and a radius scale (4.0, 5.5, 7.0, 8.5, 10.0 times the site-symbol radius; larger than the earthquake dots because only about six eruptions are shown), so size and colour grow with severity. There is no legend. Hover on a vent region lists the VEI with its label, the setting, "Supervolcano" if it is one, and the years ago. Ocean regions are tinted by volcano danger in this sub-mode only, so active submarine volcanoes show.

## Constants

| Constant | Value | Basis |
|---|---|---|
| rates, labels | table above | Papale 2018; Rougier et al. 2018 |
| `historyYears` | 10 | fixed by the requirement |
| dot radius scales | 4.0 to 10.0 | linear in VEI (1.5 per class); the first picture run with 2.0 to 5.0 left the few dots hard to spot |
| `supervolcanoCount` | 3 | Yellowstone, Toba, Taupō; a design choice |
| `superRiseKm` / `superRiseRadiusKm` | 0.6 / 100 | scale of the Yellowstone plateau (from memory, not verified) |
| `superDipKm` / `superDipRadiusKm` | 0.2 / 35 | Yellowstone's roughly 70 by 45 km caldera (from memory, not verified) |
| `landHotspotMaxKm` | 2.5 | Emi Koussi stands about 2.3 km above its surroundings (from memory, not verified) |

## Not modeled

Eruptions below VEI 4 (no rates were available for them: the Papale 2018 table could not be read from this environment), last and next eruptions per volcano, damage footprints, time-window controls, climate cooling, tsunamis, new islands, ridge eruptions, underwater supervolcanoes, per-volcano rate weighting, and Earth heightmap imports.
