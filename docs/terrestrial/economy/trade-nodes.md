# Trade nodes

[Markets](../population/market-regions.md) are the nodes of a trade map. Links join them by road, river and sea, and value flows along the links toward the biggest cities. The model follows *Europa Universalis IV*, except that nodes, links and directions come from the world instead of being drawn by hand.

Trade does not change income yet. The map and its numbers are for looking at.

Code: `src/model/society/economy/trade-nodes` (network and flows) and `src/ui/genesis/shared/trade-flows` (map and hover). Nothing runs during generation. The app builds the trade map when **Trade flows** is opened, for the towns, roads and markets of the selected date.

## Links

1. **Ways to move goods.** Neighbouring provinces that belong to markets are joined over land, or by barge where the same river runs through both. Every road and sea route joins the provinces at its ends.
2. **Cost.** Every way is measured in the kilometres of road that would cost as much. Diocletian's price edict allows 0.035 denarii per kg of wheat and km by wagon, 0.0034 down and 0.0068 up a river, and 0.00067 by sea ([Scheidel 2014](https://orbis.stanford.edu/assets/Scheidel_59.pdf), note 8). So a river costs about 1/7 of a road and the sea about 1/52.
3. **Between markets.** Two markets that touch or share a route are linked by the cheapest way from center to center. A link is dropped where going through a third market is cheaper.

## Direction

Each node is ranked by the townspeople it can reach: every market's townspeople, fading with road-equivalent distance over 600 km. Value always runs from the lower rank to the higher, so it can never run in a circle. When cities grow or fall, the ranks and the arrows change with them.

## Flows

1. **Made.** A market makes every good of its [locations](goods.md#how-a-location-gets-its-good), crafts included: people × productivity × price, the same weights as [income](goods.md#income).
2. **Kept and sent.** From the most remote node to the greatest, a market keeps the share its own townspeople pull and sends the rest on. The nodes ahead split it by their townspeople, fading over 300 km.
3. **Carriage.** Value is lost on the way. Carting wheat 100 Roman miles (148 km) cost 55% of its value (Duncan-Jones 1982). Other goods lose more or less by their carriage cost against value, below.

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

| Leading tech level | Markets | Links | Markets with their own iron | With iron after trade | Goods per market, own → after trade |
|---|---:|---:|---:|---:|---:|
| 2.26 | 33 to 55 | 41 to 94 | 110 of 134 | 127 | 26 to 27 → 34 to 39 |
| 3.15 | 96 to 130 | 176 to 224 | 229 of 339 | 300 | 25 to 26 → 40 to 43 |
| 4.4 | 165 to 207 | 307 to 367 | 370 of 551 | 497 | 23 to 24 → 42 to 44 |
| 5.4 | 214 to 269 | 421 to 489 | 401 of 703 | 611 | 24 → 45 to 48 |
| 7.8 | 304 to 422 | 601 to 812 | 577 of 1,116 | 959 | 24 to 26 → 48 to 51 |

- **Before towns** there is no trade: no nodes at 0.4, and none or one at 1.47.
- **Direction:** two to nine markets per world are ends, where value stops.
- **Centers:** 27 to 35% of the value passing through markets at the default start passes through the ten busiest. Five to nine of them have a sea link.
- **Water:** rivers and the sea carry 58 to 71% of links at the default start.
- **Crafts** are 6 to 7% of the value on links in the Iron Age, 8 to 9% at the default start and 27 to 33% at 7.8. Grain is the good worth most on more links than any other at the default start.
- **Time:** building the map takes about 30 to 50 ms at the default start and 80 to 130 ms at 7.8.

## Limits

- **One way.** Each link runs one way, as in EU4: silk cannot go west while silver goes east.
- **Yes or no.** A market has a good or it does not. Nothing runs short and prices do not move.
- **Same carriage in every age.** Railways and steamships do not make land or sea cheaper.
- **Outside markets** nothing is traded: stateless land and land without a town nearby.
- **Goods** are the start date's, as [everywhere](goods.md#limits). Towns, tech, roads and markets follow the date.

## Map

Select **Economy → Trade flows**. Arrows run between market centers over the dimmed markets, wider for more value and coloured by the good worth most. The dropdown shows one good. Hovering a market shows its share of the world's trade, its local goods, the goods brought in, and where they come from and go on to.
