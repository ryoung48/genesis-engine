# Historical simulation

Scope: `:history`.

Start here for the historical simulation’s rules and implementation references. Climate and celestial simulation are separate documentation scopes.

History comes from [stored Earth data or detailed simulation](mechanics/history-pipelines.md). The people, title, military, population and economy rules below describe the simulation. [Nation size calibration](politics/distribution-history.md) documents its placement profiles.

## Concepts

- **Rulers** are the only individuals the simulation tracks: each sovereign realm has exactly one, a row of columns with a name, sex, dynasty, birth and death date and claim. See [rulers and dynasties](politics/rulers-and-dynasties.md). Their families are generated on demand for the wiki, outside the simulation; see [people](people/overview.md).
- **Population** is the aggregate rural and urban headcount.
- **De jure hierarchy** is the normative title structure, which may differ from actual territorial ownership.
- **Culture** is fixed at world generation. Colonies and former colonies with enough settlers [fork their own](population/colonial-cultures.md) from the colonizer's.
- **Religion** belongs to a family; both partitions and the one gender preference each religion carries are fixed at world generation.

## Politics

- [Government types and assignment](politics/government-types.md)
- [Rulers and dynasties](politics/rulers-and-dynasties.md)
- [Timezones](politics/timezones.md)
- [Government, rulers and succession](politics/government-and-succession.md) ([interregnum](politics/government-and-succession.md#interregnum))
- [Royal marriages](politics/royal-marriages.md)
- [Personal unions and foreign claims](politics/personal-unions.md)
- [Title ranks and de jure hierarchy](politics/title-hierarchy.md)
- [Armies, battles and war settlement](politics/armies-and-wars.md)
- [Army makeup on the nation page](politics/army-makeup.md)
- [Navies and naval warfare](politics/navies.md)
- [Fleet makeup on the nation page](politics/fleet-makeup.md)
- [Diplomatic attitudes, alliances and vassalage](politics/diplomacy-and-subjects.md)
- [Rebellions, independence and throne wars](politics/rebellions-and-throne-wars.md)
- [Land status and realm-size targets](politics/land-status-and-targets.md)

## People (generated on demand)

- [Overview](people/overview.md)
- [Record anchors](people/anchors.md)
- [Nobility and the spouse pool](people/nobility.md)
- [Health and ageing](people/health-and-ageing.md)
- [Religion and doctrines](people/religion-and-doctrines.md)
- [Ethos and traditions](people/ethos-and-traditions.md)
- [Marriages, fertility and children](people/families.md)
- [Character and opinion](people/character-and-opinion.md)

## Population and economy

- [Migration and settlement](population/migration-and-settlement.md)
- [Farming arrival and way of life](population/farming.md)
- [Tech levels](population/tech-levels.md)
- [Population growth, cities, tech level and development](population/growth-cities-and-tech.md)
- [Market regions](population/market-regions.md)
- [Economy: trade goods and what they earn](economy/README.md)
- [Economic output, taxation and state maintenance](population/output-and-taxation.md)
- [Cultures and languages](population/cultures-and-languages.md)
- [Colonial cultures](population/colonial-cultures.md)
- [Religions](population/religions.md)

## Mechanics

- [History smoke tests and related-test commands](mechanics/smoke-tests.md)
- [History pipeline performance and benchmark results](mechanics/pipeline-performance.md)
- [Incremental road network, historical routes and endpoint markers](mechanics/road-network.md)
- [Procedural planet route search performance](mechanics/route-search-performance.md)
- [History record ownership and memory usage](mechanics/record-memory.md)

The topic references describe the implemented rules. Mechanics covers pipeline performance and memory; each historical measurement retains its own workload and limits. Proposed features remain in `plans/`, not in these references.

## Terrain

- [Tectonic types](../celestial/tectonic-types.md): the twelve kinds below, which body gets which, and where to change it
- [Young worlds](young-worlds.md): a tectonic type, with cratered highlands and shallow seas in place of plates
- [Drip-and-plume worlds](drip-and-plume-worlds.md): a tectonic type, with volcanic highlands over plumes in place of plates
- [Stagnant lid worlds](stagnant-lid-worlds.md): a tectonic type, with a few huge old bulges, rifts and worn craters in place of plates
- [Squishy lid worlds](squishy-lid-worlds.md): a tectonic type, with folded plateaus, crossing sea rifts and large coronae in place of plates
- [Deformable lid worlds](deformable-lid-worlds.md): a tectonic type, with low, streaked fold belts, thin island arcs and coronae in place of plates
- [Episodic mobile lid worlds](episodic-lid-worlds.md): a tectonic type, with early continents, broken trenches, curled arcs and a scattered sea ridge in place of plates
- [Sluggish lid worlds](sluggish-lid-worlds.md): a tectonic type, with broad streaked highlands, trenches with an arc on each side and high sea ridges between slow plates
- [Distributed deformation worlds](distributed-deformation-worlds.md): a tectonic type, with many small plates, linked island arcs, mountain knots and land pulled apart into strips
- [Early plate tectonics worlds](early-plates-worlds.md): a tectonic type, with long bowed trenches, broad low coastal belts, thin sutures, wide back-arc seas and drowned coasts
- [Heat pipe worlds](heat-pipe-worlds.md): a tectonic type, with low volcanic shields, one broken ridge belt, scattered hotspot islands and, now and then, a lava lake
- [Ridge-only sluggish lid worlds](ridge-only-worlds.md): a tectonic type, with long-armed streaked plateaus, volcanic sea ridges and island chains, and no trenches or arcs
- [World texture](world-texture.md): the layered noise that roughens the kinds of world without mature plates
- [Rivers and lakes, terminal salt lakes and pans](rivers-and-lakes.md)
- [Local terrain](local-terrain.md): the ground of one area at about 0.2 km, eroded from the globe on demand
- [Rocks and soil](rocks-and-soil.md)
- [Shoreline](shoreline.md)
- [Seabed habitats](seabed-habitats.md)
- [Karst and caves](karst-and-caves.md)
- [Landform markers](landforms.md): notable canyons, atolls, waterfalls, tower karst, impact craters and 22 more, as map badges with icons
- [Mineral deposits overview](deposits/overview.md): [systems and commodities](deposits/systems.md), [districts](deposits/districts.md)
- [Trade goods](trade-goods.md): one good per location from EU5's table, with farmland and livelihood gates
- [Groundwater overview](groundwater/overview.md): [hydraulic soil](groundwater/hydraulic-soil.md), [water table, springs, oases and wells](groundwater/water-table.md), [wetlands and the marsh label](groundwater/wetlands.md)

## Interface and navigation

[Province wiki](../development/province-wiki.md) explains map-click routing, current-frame province detail and synthetic local weather. Weather does not affect historical outcomes.

## Terrain

- [Volcanoes: plumes, arc sites, edifices and hazards](volcanism.md)
- [Eruptions and the eruption history](eruptions.md)
- [Earthquakes and the quake history](earthquakes.md)
