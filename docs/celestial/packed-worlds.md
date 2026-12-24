# Packed worlds

Generated planets, belts and moons are kept for a whole galaxy as flat typed arrays, one entry per world, instead of as `GalaxySystem` objects. `GALAXY_WORLDS` in `src/model/celestial/galaxy/worlds` builds and reads them.

Opening a system regenerates it in full from its seed, so only the fields that whole-galaxy features read are packed.

## How a system is packed

- `GALAXY_SYSTEMS.generate` still rolls each system's planets and moons as objects, which are dropped once their rows are written.
- `SEISMOLOGY.settleSystem` then works out each world's internal heat, final classification, water, atmosphere, temperature, life and habitability. With `onSettled` set, generation hands these values over and stops there, and they go straight into the arrays.
- `SEISMOLOGY.applySystemSeismology` uses the same settled values for an opened system, then adds what only the system view shows, such as weather, light, cloud cover and magnetic field. Both paths therefore always agree on a world.
- The reasons behind a tide lock, a biosphere or a habitability score are only written when a system is opened. Packing keeps the scores and passes `withTrace: false`.

## Layout

- Rows follow system order, then star order, then body order. Each planet is followed directly by its moons.
- `systemStarOffset` is the galaxy's own star offset array. `starWorldOffset` gives the first row of each star, so a star's or a system's worlds are one contiguous range.
- `parent` is the planet's row for a moon and -1 for anything else. `position` is the index into the star's bodies or the planet's moons.
- Categories such as classification and zone are stored as codes, with 255 for an absent value. Levels such as habitability use -128 for absent. Temperature uses NaN.
- Diameter, land coverage, eccentricity, tilt, day length and mean temperature stay 64-bit, because rounding could change a population or move a world across a category boundary.

## When it runs

`GALAXY.spawn` builds the arrays before surveying systems for colonies and stations. They cover every claimed system, or every system when "Pre-generate all systems" is on. The survey behind colonies and stations, the galaxy statistics and the system filter all read them. Stations build a second small set for the few unclaimed systems they use. The worker transfers them to the page without copying, and only when every system was generated.
