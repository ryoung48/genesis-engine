# Volcano catalog and eruptions

Scope: terrain generation outputs and the genesis map. Placement and hazards are in [volcanism.md](volcanism.md). Code: `src/model/geography/terrain/eruptions`.

Display only. Nothing here changes the history simulation, elevation or hazards beyond the land volcano shapes described in [volcanism.md](volcanism.md).

## Catalog

`world.volcanism.volcanoes` has one entry per active site in `presentTectonics.sites` (arc and Andean cones, hotspot volcanoes under 2 Myr, and land hotspots); satellite vents are part of their site. An entry is `{ id, region, setting, supervolcano, last, next, largestPastVei }`: `id` is the site index, `region` the primary vent's mesh region, `setting` one of `arc`, `andean`, `hotspot` (oceanic), `continentalHotspot`. Earth imports store an empty list. Default-world runs give 340 to 430 volcanoes.

## Last and next eruption

Times are years relative to the present, VEI 4 and larger only. Global annual rates are scaled by `(planetRadiusKm / 6371)²`:

| VEI | Label | Rate per year | Source |
|---|---|---|---|
| 4 | Large | 0.544 | Papale 2018, Table 2 |
| 5 | Very large | 0.0731 | Papale 2018 |
| 6 | Huge | 0.0139 | Papale 2018 |
| 7 | Colossal | 3.56e-4 | Papale 2018 |
| 8 | Super | 5.9e-5 | Rougier et al. 2018 (1 in 17,000 years) |

The labels are display wording. Each class rate is split equally among its eligible volcanoes: VEI 4 all; VEI 5 to 7 all except oceanic hotspots (mainly effusive); VEI 8 supervolcanoes only. Return times are exponential (Papale 2018), so the process is memoryless: from a stream seeded by the world seed and the volcano id, the time to the next eruption and the time since the last are each one exponential draw at the volcano's total rate, and each size is drawn in proportion to its class rates. No schedule or eruption list is stored.

`largestPastVei` is the largest VEI in the last 10,000 years (about the Holocene, 11,700 years), counting the last eruption; each larger class occurred earlier than the last eruption with probability `1 - exp(-rate * (10000 - timeSinceLast))`. It is `null` when the last eruption is older than that.

## Map display

In the volcanic danger sub-mode each volcano is a dot coloured by `largestPastVei` (grey for none, then VEI 4 to 8); a supervolcano has a second, black dot beside it. Hover lists the setting, "Supervolcano", and the last and next eruption with size and label. A legend sits under the danger mode selector. Ocean regions are tinted by volcano danger in this sub-mode only, so active submarine volcanoes show.

## Constants

| Constant | Value | Basis |
|---|---|---|
| rates, labels | table above | Papale 2018; Rougier et al. 2018 |
| `pastYears` | 10,000 | about the Holocene |
| `supervolcanoCount` | 3 | Yellowstone, Toba, Taupō; a design choice |
| `superRiseKm` / `superRiseRadiusKm` | 0.6 / 100 | scale of the Yellowstone plateau (from memory, not verified) |
| `superDipKm` / `superDipRadiusKm` | 0.2 / 35 | Yellowstone's roughly 70 by 45 km caldera (from memory, not verified) |
| `landHotspotMaxKm` | 2.5 | Emi Koussi stands about 2.3 km above its surroundings (from memory, not verified) |

## Not modeled

Damage footprints, eruption lists, time-window controls, climate cooling, tsunamis, new islands, ridge eruptions, underwater supervolcanoes, per-volcano rate weighting, and Earth heightmap imports.
