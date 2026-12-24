# Galaxy populations

Homeworlds, colonies and stations each have their own rule. All are set once when the galaxy is generated.

## Homeworlds

Every nation's homeworld has a population:

`population = Earth's population at the tech level × land area ÷ Earth's × habitability ÷ Earth's`

- **Earth's population** comes from the [world population table](../terrestrial/population/tech-levels.md#world-population), so the galaxy and planet views share one source.
- **Land area** is the world's surface times its land coverage. Earth's land coverage is 0.3.
- **Habitability** is the world's habitability score. Earth scores 10. Scores below 1 count as 1, because a nation's homeworld is never empty.

Earth itself comes out at 8.1 billion at tech level 7.8.

### Tech scale

| Tech scale | Tech level |
| --- | --- |
| Early FTL | 10 |
| Established FTL (default) | 11 |
| Mature FTL | 12 |

[RTT Worldgen](https://wiki.rpg.net/index.php/RTT_Worldgen) puts the first jump drives at tech level 10, and 12 is the top of the engine's scale. The world population table is flat from 9 upward, at 10.4 billion, so homeworlds hold the same number of people at every tech scale.

### Results

The median homeworld holds 9.2 billion people, and 90% hold between 1.9 and 18.4 billion. The extremes are 0.5 and 24.7 billion. These figures cover 550 homeworlds: seeds 1 to 10 with 2,000 systems and the default galaxy shape.

## Colonies

A colony starts with 40,000 founders and grows toward the number the homeworld formula gives for that world. The founding size is also the floor, so a world with no land still holds its founders.

- **Growth** is 2.3% a year. Within four lanes of the capital it is 10% a year until the colony reaches 1 million.
- **Age** depends on tech scale and distance. The nearest colonies are founded first, and a nation's farthest colony is up to 70% younger. Each age is then cut by a random 0 to 30%.

| Tech scale | Oldest colonies | Median colony | 90% fall between | Share of people on settled worlds |
| --- | --- | --- | --- | --- |
| Early FTL | 90 years | 0.4 million | 0.07 and 1.6 million | under 0.01% |
| Established FTL (default) | 350 years | 4 million | 0.3 and 150 million | 0.8% |
| Mature FTL | 700 years | 180 million | 2.3 million and 7.9 billion | 47% |

## Stations

A station's job sets its size. Sizes are spread evenly on a log scale across the range.

| Kind | People |
| --- | --- |
| Fuel, military, science | 100 to 5,000 |
| Pirate haven | 1,000 to 20,000 |
| Mining, independent | 10,000 to 200,000 |
| Trade hub | 1 to 10 million |
| Habitat | 0.1% to 0.5% of the nation's homeworld |

At the early scale, trade hubs and habitats are a tenth of these sizes.

The founder count, growth rates and station ranges come from the demographics research behind this model. The colony ages, distance effect, habitat share and early-scale cut are design choices. The results cover seeds 1 to 10 with 2,000 systems and the default galaxy shape.

## Data

`galaxy.colonyPopulation` holds one number per entry in `galaxy.colonies`, so homeworlds come first in nation order. `galaxy.stationPopulation` matches `galaxy.stations`. The system view shows a world's population on its card, and lists the stations that orbit a body with their populations. Stations that orbit a star directly are not listed.
