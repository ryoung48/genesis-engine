# History sources

Earth imports use stored Earth history. Procedural worlds use the detailed simulation, initialized from the generated world and advanced in the worker. Both expose a shared history record and timeline.

Detailed history records people, titles, population, military and economy. The Markets mode is available when the selected date has a census; see [market regions](../population/market-regions.md). The Disease overlay is available on simulated worlds; see [disease](../population/disease.md). Worker journal updates feed the procedural timeline, and playback can be paused or resumed.

## Procedural language areas

Language areas are computed in the generate-world pipeline after the start-date route network exists, because sea routes can link cultures. They run before religion placement and leave culture and religion assignments unchanged. See [language areas](../population/cultures-and-languages.md#language-areas).

## Procedural religion placement

Procedural religion placement runs in the generate-world pipeline after tech-level assignment, urbanization and routes, because it needs local tech levels, city populations and the route network. It produces a faith per province, with types, families, names and colors. See [religion placement and types](../population/religions.md#placement-and-types).

Earth imports skip placement. The heightmap import keeps the culture-based religion derivation as a fallback and normalises it to province indices after resolving metadata, preserving ids, families, colors and types; the imported Earth record keeps precedence.
