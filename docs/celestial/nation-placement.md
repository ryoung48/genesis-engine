# Nation placement

Nations are placed after the galaxy's worlds are known, so each one starts on a world that can support its people. Two steps follow: homeworlds are chosen, then nations grow outward along hyperlanes.

## Homeworlds

Every system whose primary is a main-sequence F, G, K or M star at least 3 billion years old is generated once in memory and searched for a natural homeworld. A natural homeworld is a planet of the primary that:

- is terrestrial, temperate and not tidally locked to its star
- has a breathable atmosphere and life
- has a habitability of at least 5 ("Regionally Habitable")

The most habitable candidates are taken first, with ties in seeded random order. Each chosen homeworld rules out others within the tech scale's spacing. About 2% of systems hold a candidate, so a 2,000-system galaxy has roughly 30 to 45 nations.

The chosen planet becomes the capital system's main world, with the full biosphere every homeworld gets. The rest of the system is left as it was rolled, including companion stars.

A small galaxy can have no natural homeworld. One system then becomes the only capital and gets a reserved homeworld, with its star rewritten to a Sun-like one if needed.

## Growth

All nations grow at once from their capitals. Each has its own expansion factor, a log-normal roll with a spread of 0.5, limited to 0.4 to 1.6. A nation takes `1 / expansion` steps to cross each lane, and a system belongs to the nation that arrives first. Growth stops after the tech scale's reach, so strong nations hold more space than weak ones. Systems nobody reaches are unclaimed.

## Tech scale

The galaxy panel sets the tech scale. It applies the next time the galaxy is generated.

| Tech scale | Homeworld spacing (lanes) | Reach (lanes) | Galaxy claimed |
| --- | --- | --- | --- |
| Early FTL | 3 | 3 | about 23% |
| Established FTL (default) | 4 | 7 | about 75% |
| Mature FTL | 4 | unlimited | 100% |

The claimed shares were measured over seeds 1 to 10 with 2,000 systems and the default galaxy shape. Spacing and reach are design choices made to produce those shares. They are not drawn from a source.

Sector capitals inside a nation are still stand-ins that ignore which worlds are habitable.
