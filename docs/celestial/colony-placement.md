# Colony placement

After nations have grown, every claimed system's planets and moons are generated and its best world is considered for a colony. A system holds at most one. Homeworlds are listed first and always count as settled.

## Which worlds are settled

A world is settled when its habitability meets the bar for its system:

`bar = tech scale minimum + 1 per 4 full lanes from the capital - 1 if the system has a rich belt`

A rich belt has a resource rating of 10 or more. Distance follows lanes inside the nation's own territory. Between equally habitable worlds in a system, the first one generated wins.

| Tech scale | Minimum habitability | Colonies | Nations with none |
| --- | --- | --- | --- |
| Early FTL | 7 | about 13 | 83% |
| Established FTL (default) | 5 | about 124 | 32% |
| Mature FTL | 3 | about 309 | 13% |

The counts are averages over seeds 1 to 10 with 2,000 systems and the default galaxy shape. The minimums, the distance step and the belt bonus are design choices made to produce them. They are not drawn from a source.

## Sector capitals

Sector capitals go on colonies first. Territory more than four lanes from any seat still gets a stand-in capital, so every claimed system has a sector. About 40% of sectors at the established scale have a stand-in.

## Data

`galaxy.colonies` holds one entry per colony in flat arrays: system, nation, star, body, moon, habitability and lanes from the capital. Opening a settled system focuses its colony or homeworld.
