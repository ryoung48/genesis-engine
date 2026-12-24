# Trade nodes

[Markets](../population/market-regions.md) are the nodes of a trade map. Links join them by road, river and sea, and value flows along the links toward the biggest cities. The model follows *Europa Universalis IV*, except that nodes, links and directions come from the world instead of being drawn by hand.

Trade does not change income yet. The map and its numbers are for looking at.

Code: `src/model/society/economy/trade-nodes` (network and flows) and `src/ui/genesis/shared/trade-flows` (overlay and hover). Nothing runs during generation. The app builds the trade map when **Trade flows** is turned on, for the towns, roads and markets of the selected date.

## Links

1. **Ways to move goods.** Neighbouring provinces that belong to markets are joined over land, or by barge where the same river runs through both. Every road and sea route joins the provinces at its ends.
2. **Cost.** Every way is measured in the kilometres of road that would cost as much. Diocletian's price edict allows 0.035 denarii per kg of wheat and km by wagon, 0.0034 down and 0.0068 up a river, and 0.00067 by sea ([Scheidel 2014](https://orbis.stanford.edu/assets/Scheidel_59.pdf), note 8). So a river costs about 1/7 of a road and the sea about 1/52.
3. **Between markets.** Two markets that touch or share a route are linked by the cheapest way between their centers, over all served land and every route. A link is dropped where going through a third market is at most 5% longer (a design value), so a main route is drawn once.
4. **Stops on the way.** A link also stops at a market whose center lies on the straight way between the two (at most 5% longer through the air), if that market ranks between them and going by its center costs at most 100 road-equivalent km more (a design value). The sea is so cheap that a town a day or two inland would otherwise never be a stop: a 3,000 km voyage costs as much as 110 km of road.

## Direction

Each node is ranked by the townspeople it can reach: every market's townspeople, fading with road-equivalent distance over 600 km. Value always runs from the lower rank to the higher, so it can never run in a circle. When cities grow or fall, the ranks and the arrows change with them.

## Flows

1. **Made.** A market makes every good of its [locations](goods.md#how-a-location-gets-its-good), crafts included: people × productivity × price, the same weights as [income](goods.md#income).
2. **Used at home.** A market's own people eat first. Grain, legumes, fruit, livestock, fish, wild game, honey and olives count together as food, and each person eats the average that all markets make per head. Only food beyond that can leave, and food brought in is eaten before any is sent on. Stone, sand, clay, masonry and pottery never leave the market, as in the earlier catalogue.
3. **Kept and sent.** From the most remote node to the greatest, a market keeps the share of the rest that its own townspeople pull and sends on what remains. The nodes ahead split it by their townspeople, fading over 300 km.
4. **Carriage.** Value is lost on the way. Carting wheat 100 Roman miles (148 km) cost 55% of its value (Duncan-Jones 1982). Other goods lose more or less by their carriage cost against value, below.

Without step 2 the whole harvest took to the road, and grain led most of the widest routes. In the 16th-century Mediterranean about 10% of grain was sold at all, no more than 8% crossed the sea, and even Sicily exported at most 20% of its output ([Kohn 2001](https://bpb-us-e1.wpmucdn.com/sites.dartmouth.edu/dist/6/1163/files/2017/03/00-06.pdf), after Braudel). Here the food on all links, counted again on every link it takes, is 2 to 6% of the food made up to tech level 5.4 and 6 to 10% at 7.8. That share is a result, not a setting.

The 600 km and 300 km are design values.

### Carriage cost against value

Grain is 1. The figures are the Fantasy Map Generator's transport cost over its value, which the earlier catalogue used:

| Cost | Goods |
|---:|---|
| 3 | Fiber crops |
| 2 | Stone |
| 1.5 | Lumber, Sand |
| 1.2 | Fish |
| 1 | Grain, Legumes, Clay, Pottery, Masonry |
| 0.75 | Fruit, Wild game |
| 0.7 | Iron |
| 0.67 | Marble |
| 0.6 | Olives, Salt, Wool, Cotton, Tar, Glass |
| 0.52 | Copper |
| 0.5 | Tobacco |
| 0.47 | Tin, Lead |
| 0.45 | Livestock, Honey, Artillery |
| 0.4 | Horses |
| 0.38 | Sugar |
| 0.35 | Steel |
| 0.33 | Alum, Dyes, Furniture, Chemicals |
| 0.3 | Furs, Silver |
| 0.27 | Naval supplies, Porcelain |
| 0.26 | Petroleum |
| 0.23 | Weaponry, Machinery, Vehicles |
| 0.22 | Incense, Medicaments, Coal, Tools, Paper |
| 0.21 | Tea, Coffee, Cocoa, Rubber |
| 0.2 | Leather, Beer |
| 0.18 | Gold, Spices |
| 0.15 | Gems, Cloth |
| 0.14 | Jewelry |
| 0.13 | Silk, Liquor |
| 0.12 | Pearls |
| 0.11 | Wine |
| 0.1 | Lacquerware, Electronics |
| 0.09 | Books |
| 0.08 | Fine cloth |
| 0.06 | Ivory |

Rubber and the five modern crafts are design values: rubber as cocoa, machinery and vehicles as tools, chemicals as alum, steel half of iron, and electronics 0.1.

## What each age shows

Seeds 14963991, 20251107 and 77031 (default size, 2026-12-24):

| Leading tech level | Markets | Links | Markets with their own iron | With iron after trade | Goods per market, own → after trade | Grain, share of trade |
|---|---:|---:|---:|---:|---:|---:|
| 2.26 | 33 to 55 | 42 to 104 | 110 of 134 | 128 | 26 to 27 → 34 to 39 | 3% |
| 3.15 | 96 to 130 | 187 to 235 | 229 of 339 | 289 | 25 to 26 → 37 to 43 | 2 to 4% |
| 4.4 | 165 to 207 | 302 to 360 | 370 of 551 | 489 | 23 to 24 → 39 to 41 | 3 to 4% |
| 5.4 | 214 to 269 | 412 to 508 | 401 of 703 | 611 | 24 → 42 to 46 | 3% |
| 7.8 | 304 to 422 | 595 to 839 | 577 of 1,116 | 948 | 24 to 26 → 45 to 46 | 4% |

- **Before towns** there is no trade: no nodes at 0.4, and none or one at 1.47.
- **Direction:** three to twenty markets per world are ends, where value stops.
- **Centers:** the ten busiest markets handle 31 to 46% of trade at the default start.
- **Water:** 62 to 74% of links at the default start use a river or the sea.
- **Widest routes:** at the default start iron, gold, silk, cotton and dyes lead most of the ten widest. All food together is 5 to 7% of trade.
- **Crafts** are 12 to 13% of trade at the default start and 37 to 41% at 7.8.
- **Time:** building the map takes about 0.1 to 0.15 s at the default start, 0.4 to 0.5 s at 5.4 and 0.7 to 1.2 s at 7.8.

## Limits

- **One way.** Each link runs one way, as in EU4: silk cannot go west while silver goes east.
- **Yes or no.** A market has a good or it does not. Nothing runs short and prices do not move. A market short of food is not fed first.
- **Only food is used at home.** Other everyday goods, like lumber, wool and iron, are split between home and the road by towns alone.
- **Same carriage in every age.** Railways and steamships do not make land or sea cheaper.
- **Outside markets** nothing is traded: stateless land and land without a town nearby.
- **Goods** are the start date's, as [everywhere](goods.md#limits). Towns, tech, roads and markets follow the date.

## Overlay

Select an **Economy** map (Markets or Trade goods), open the settings and turn on **Trade flows**. The flows draw over that map, whose land fades while they show.

- **Arrows** run between market centers, wider for more value and coloured by the good worth most. Light goods have a dark edge and dark goods a white one. Trade still splits over every link, but each market shows only its main route out, the one worth most. A market that sends nothing on, and that no main route reaches, shows its largest route in. EU4 draws every link between nodes; this is a design choice that keeps the map clear.
- **Dots** are the markets, larger for more value passing through. A red dot is where value arrives and goes no further. A dot with no arrow is a market that no road or sea route joins to another, none to two per world at the default start.
- **Good traded** shows one good alone.
- **Hovering** a market shows its share of the world's trade (what comes in and what goes out), its local goods, the goods brought in, and its three largest routes in and out with the good each one carries, side routes included.

There are no market names or legend while the overlay shows. It is drawn on a layer above the map (`src/ui/genesis/renderer/trade-flow-overlay`), like the weather and army badges, so an exported map image leaves it out. The edge, dot, arrow and fading values are design choices.
