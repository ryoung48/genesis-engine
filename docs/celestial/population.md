# Homeworld populations

Every nation's homeworld has a population, set once when the galaxy is generated:

`population = Earth's population at the tech level × land area ÷ Earth's × habitability ÷ Earth's`

- **Earth's population** comes from the [world population table](../terrestrial/population/tech-levels.md#world-population), so the galaxy and planet views share one source.
- **Land area** is the world's surface times its land coverage. Earth's land coverage is 0.3.
- **Habitability** is the world's habitability score. Earth scores 10. Scores below 1 count as 1, because a nation's homeworld is never empty.

Earth itself comes out at 8.1 billion at tech level 7.8.

## Tech scale

| Tech scale | Tech level |
| --- | --- |
| Early FTL | 10 |
| Established FTL (default) | 11 |
| Mature FTL | 12 |

[RTT Worldgen](https://wiki.rpg.net/index.php/RTT_Worldgen) puts the first jump drives at tech level 10, and 12 is the top of the engine's scale. The world population table is flat from 9 upward, at 10.4 billion, so homeworlds hold the same number of people at every tech scale.

## Results

The median homeworld holds 9.2 billion people, and 90% hold between 1.9 and 18.4 billion. The extremes are 0.5 and 24.7 billion. These figures cover 550 homeworlds: seeds 1 to 10 with 2,000 systems and the default galaxy shape.

## Data

`galaxy.homeworldPopulation` holds one number per nation, in the same order as `galaxy.nationSeeds`. The homeworld's card in the system view shows it. Colonies have no populations yet.
