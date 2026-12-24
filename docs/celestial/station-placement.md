# Station placement

Stations are placed after colonies, from the same survey of claimed systems. Each has a job, and the job decides where it goes. See [galaxy populations](population.md) for how many people live there.

| Kind | Where it goes |
| --- | --- |
| Mining | The richest belt in a claimed system, when its resource rating meets the tech scale's minimum |
| Trade hub | The claimed systems most often on the shortest routes from capitals to settled worlds up to 12 lanes away, at least four lanes from a capital or another hub |
| Science outpost | Claimed systems around a black hole or neutron star with nothing else there |
| Military outpost | Claimed systems one lane from another nation with nothing else there, spaced apart |
| Fuel | Gas giants that are far enough from every colony and other station except habitats |
| Habitat | The capital system of a nation with too few colonies for its size |
| Independent | Well-connected unclaimed systems one to three lanes from a nation, one per 100 unclaimed systems |
| Pirate haven | Poorly connected unclaimed systems two to five lanes from a nation, one per 150 unclaimed systems |

Independent stations and pirate havens are at least four lanes from each other.

## Tech scale

| Rule | Early FTL | Established FTL | Mature FTL |
| --- | --- | --- | --- |
| Minimum belt rating | 12 | 11 | 9 |
| Fuel spacing (lanes) | 4 | 3 | 2 |
| Military spacing (lanes) | 6 | 5 | 4 |
| Nations per trade hub | 20 | 6 | 3 |
| Systems per expected colony | 24 | 12 | 6 |

| Average count | Early FTL | Established FTL | Mature FTL |
| --- | --- | --- | --- |
| Mining | 25 | 130 | 305 |
| Fuel | 4 | 68 | 217 |
| Trade hub | 2 | 9 | 18 |
| Military | 6 | 49 | 90 |
| Science | 5 | 19 | 27 |
| Habitat | 1 | 9 | 15 |
| Independent | 16 | 5 | 0 |
| Pirate haven | 11 | 4 | 0 |

Counts are averages over seeds 1 to 10 with 2,000 systems and the default galaxy shape. The rules are design choices made to produce them. They are not drawn from a source. The mature scale claims every system, so it has no independents or pirates.

## Data

`galaxy.stations` holds one entry per station in flat arrays: system, kind, nation, star and body. The kind is an index into `GALAXY_STATIONS.KINDS`. A system can hold several stations. Opening a system with stations but no colony focuses the body its first station orbits.

## In the system view

Every kind has its own model, coloured like its marker on the galaxy map. Real stations would be too small to see, so they are drawn oversized at both the readable and the true scale.

- **Planets:** the station circles just above the surface or the rings, at a tenth of the planet's radius. Its period is that of a real circular orbit at that height.
- **Belts:** the station sits in the middle of the belt and moves with it. Focusing the belt focuses its first station.
- **Stars:** the station circles outside the corona or accretion disc every 30 days.

A coloured ring marks a station that is too small to find, and a label gives its kind. The body marker and body name settings control both.
