# Nation placement

Nations are placed in three steps: capitals are chosen, nations grow outward along hyperlanes, and each capital is given a homeworld.

## Capitals

There is one nation for every 36 systems, so a 2,000-system galaxy has 55. Capitals are drawn in seeded random order, and each one rules out others within three lanes. A galaxy too cramped to fit them all gets fewer.

A capital is moved when its nation would end up nested, meaning a single larger neighbor holds at least 70% of its border. Growth is run without a reach limit to find these nations, and each one's capital goes to the next free spot in the random order. This repeats up to 30 times, until no nation is nested or no free spot is left. The nation keeps its expansion factor, so it is still small, but it sits between neighbors instead of inside one. The 70% limit is a design choice. A few cases can remain in galaxies with only two or three nations.

## Homeworlds

Homeworlds are built rather than found. A capital whose star isn't already a lone main-sequence F, G, K or M star is given one, and a temperate homeworld is reserved in orbit around it.

## Growth

All nations grow at once from their capitals. Each has its own expansion factor, a log-normal roll with a spread of 0.7, limited to 0.2 to 4. A nation takes `1 / expansion` steps to cross each lane, and a system belongs to the nation that arrives first. Growth stops after the tech scale's reach, multiplied by the nation's expansion factor. A few strong nations therefore hold far more space than the rest, and weak ones stay small. Systems nobody reaches are unclaimed.

## Tech scale

The galaxy panel sets the tech scale. It applies the next time the galaxy is generated. Capitals stay in the same places at every scale.

| Tech scale | Reach (lanes) | Galaxy claimed | Largest nation | Median nation |
| --- | --- | --- | --- | --- |
| Early FTL | 1.5 | about 19% | 50 systems | 4 systems |
| Established FTL (default) | 4 | about 73% | 179 systems | 14 systems |
| Mature FTL | unlimited | 100% | 210 systems | 20 systems |

These figures are averages over seeds 1 to 10 with 2,000 systems and the default galaxy shape. The nation count, spacing, reach and expansion spread are design choices made to produce them. They are not drawn from a source.

Colonies follow the same setting. See [colony placement](colony-placement.md). It also sets each homeworld's tech level. See [homeworld populations](population.md).
