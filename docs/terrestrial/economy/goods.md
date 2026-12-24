# Trade goods

Every location with land to live on makes exactly one good, raw or crafted. There are 43 raw goods and 24 crafts.

Code: `src/model/society/economy/goods` (the list) and `src/model/society/economy/location-goods` (which location makes what). The stage runs once, after roads, as `location goods`.

## The list

The raw goods are the labels of the [climate table](../trade-goods.md), and the first 19 crafts are the produced goods of *Europa Universalis V*. That list stops at artillery, so rubber and five modern crafts are added for worlds near the present. EU4 also trades slaves. This list leaves them out.

Prices are relative: only the ratio between two goods matters. A good takes the first of these that prices it:

1. **E:** its [EU4](https://eu4.paradoxwikis.com/Trade_goods) base price and dated [price events](https://eu4.paradoxwikis.com/Price_Change_events).
2. **F:** its [EU5](https://eu5.paradoxwikis.com/Goods) price ([full list](https://citybuildertools.com/eu5/goods/), read 2026-12-24). The median EU4 to EU5 ratio over the goods both price is 1. Foods are the exception: EU4 prices grain, fish and livestock at 2.1 times EU5 on average, so EU5's other plant foods and game are × 2.1.
3. **V:** its [Victoria 3](https://vic3.paradoxwikis.com/Goods) base price × 0.075, the mean EU4 to Victoria 3 ratio over the 14 goods both price.

**D** marks a design value without a source. "From" is a tech level. A price change follows the world's leading tech level, so it reaches every province at once.

### Raw

| Good | Price | From | Changes |
|---|---:|---:|---|
| Grain | 2.5 E | 0.625 | |
| Legumes, fruit | 2.1 F | 0.625 | |
| Livestock | 2 E | 0.625 | 2.7 at 4.667 E |
| Horses | 3 F | 1.333 | |
| Fish | 2.5 E | 0 | |
| Wild game | 2.1 F | 0 | |
| Honey | 2 F | 0 | |
| Olives | 2.1 F | 1 | |
| Wine | 2.5 E | 0.625 | |
| Salt | 3 E | 0 | |
| Furs | 2 E | 0 | 2.7 at 4.333 E |
| Wool | 2.5 E | 1 | 3.4 at 4.667 E |
| Cotton | 3 E | 1 | 4.35 at 4.667 E |
| Fiber crops | 2 F | 0.625 | |
| Silk | 4 E | 1 | |
| Lumber | 2 E | 0 | |
| Stone | 1 F | 0 | |
| Marble | 5 F | 1.333 | |
| Clay, sand | 0.5 F | 0 | |
| Alum | 3 F | 1.333 | |
| Copper | 3 E | 1 | 4.5 at 3.692 E; 3 at 4.5 D |
| Tin | 2 F | 1 | |
| Lead | 2 F | 1.333 | |
| Iron | 3 E | 2 | 4.5 at 4.5 E; 3 at 5 D |
| Gold | 8 F | 1 | |
| Silver | 6 F | 1 | |
| Gems | 4 E | 0 | |
| Pearls | 4 F | 0.625 | |
| Ivory | 4 E | 0 | 5 at 4.667 E; ends at 7 D |
| Dyes | 4 E | 1.333 | 2 at 5.5 D (synthetic dyes) |
| Incense | 2.5 E | 1.333 | |
| Medicaments | 1 F | 1.333 | |
| Spices | 3 E | 1.667 | 4.5 at 4.167 E; 3 at 4.333 E |
| Sugar | 3 E | 1.333 | 4.5 at 4.333 E |
| Tea | 2 E | 2.333 | 2.5 at 4.333 E |
| Coffee | 3 E | 4 | 4.5 at 4.167 E; 3 at 4.333 E |
| Cocoa | 4 E | 1.333 | |
| Tobacco | 3 E | 0.625 | 4.5 at 4.333 E |
| Coal | 2 F | 2 | 7 at 4.667 E |
| Petroleum | 3 V | 5 | 7 at 6 D (EU4's coal price) |
| Rubber | 3 V | 5 D | |

Petroleum is the table's oil and gas, one good on one deposit. EU4 does not trade gold: a gold province pays its owner directly. Here gold and silver are goods like any other.

First tech levels are the Fantasy Map Generator's development scale, except:

- **Coffee, 4:** first drunk in Yemen in the mid-15th century ([Hattox 1985](https://openlibrary.org/search?q=Coffee+and+Coffeehouses+Hattox)). The default start is about the year 900, so it has no coffee.
- **Cocoa, 1.333:** used in the upper Amazon about 5,300 years ago ([Zarrillo et al. 2018](https://doi.org/10.1038/s41559-018-0697-x)).

### Crafts

"Rare" crafts are the ones the earlier catalogue made mostly for luxury, and artillery. "With" means both are needed; "or" means any one will do.

| Craft | Price | From | Made from | |
|---|---:|---:|---|---|
| Tar | 2 F | 0 | lumber | |
| Tools | 3 F | 0 | iron, copper or stone | |
| Pottery | 1 F | 0 | clay, with lumber | |
| Masonry | 1 F | 0 | stone, clay or lumber | |
| Leather | 3 F | 0 | livestock or wild game | |
| Weaponry | 3 F | 0 | lumber, with iron, copper or stone | |
| Beer | 2 F | 0.625 | grain or fruit | |
| Cloth | 3 E | 0.625 | wool, fiber crops or cotton | |
| Furniture | 3 F | 1 | lumber, with dyes or tools | |
| Jewelry | 5 F | 1 | gold, silver or copper, with gems, ivory or pearls | rare |
| Fine cloth | 6 F | 1.333 | silk, wool or cloth, with dyes or furs | rare |
| Naval supplies | 2 E; 3 at 4.667 E | 1.333 | lumber or tar, with fiber crops or cloth | ocean coast |
| Lacquerware | 5 F | 2 | lumber, with dyes | rare |
| Paper | 3.5 E | 2.333 | fiber crops, cloth, leather or lumber | |
| Books | 3 F | 2.333 | paper, with dyes or lead | rare |
| Glass | 3 E | 2.667 | sand, with lumber or coal | |
| Porcelain | 3 E; 1.5 at 4.667 E | 3.231 | clay, with coal | rare |
| Liquor | 2.5 F | 3.231 | grain, sugar, wine or beer | rare |
| Artillery | 4 F | 3.692 | iron, or copper with tin; and lumber | rare |
| Steel | 3.75 V | 5.5 D | iron, with coal | |
| Machinery | 4.5 V | 5 D | iron, with coal or lumber | |
| Chemicals | 3 V | 5.5 D | coal, petroleum or salt | |
| Vehicles | 7.5 V | 6 D | iron, with petroleum or rubber | |
| Electronics | 5.6 V | 6 D | copper, with tin, silver or gold | |

## How a location gets its good

1. **Collect** what the location yields.
   - An ore comes from the [deposits layer](../deposits/overview.md): some region of the location must hold a moderate deposit (grade 0.4). It also needs miners. Where most people farm or herd, they dig what the leading provinces can, as they grow any crop the leaders trade: Bronze Age Europe mined copper without states (O'Brien 2015). Where most people forage, the most advanced province of the same [market](../population/market-regions.md) must have reached the ore's tech level, or the province itself where there is no market.
   - Everything else is what the location drew from the [climate table](../trade-goods.md). The draw leaves out goods the leading provinces do not trade yet.
2. **Choose the rarest.** A location that holds an ore as well as its drawn good makes the one that the fewest locations in the world yield.
3. **Give cities crafts.** In state land, a province whose town has reached city size (`SETTLEMENT_TUNING.cityMin`: 8,000 residents at the default start, 41,319 at 7.8) makes one craft, and one more each time the town is twice as large again. The first goes in the town's own location and the rest in the nearest ones of the province. One location always stays raw, unless the city's is the only one.
4. **Choose each craft.** Every city picks a first craft, largest city first, then every larger one a second, and so on. It takes the craft its tech level allows that the world makes least so far. A craft counts a tenth as much for each material the market lacks, and half as much for each of the six nearest craft cities already making it (six from Christaller 1933). Crafts made earlier are materials for later ones.
5. **Keep rare crafts rare.** A rare craft needs a city of four times city size, is never a city's first craft, and counts as four times as common as it is. Christaller's central places work the same way: the more special a good, the larger the centre that sells it.

One craft per city and per doubling, and the numbers in steps 4 and 5, are design values. The earlier catalogue gave 1, 3 and 6 crafts to towns of 1,000, 10,000 and 100,000 people. On these worlds that made crafts 14% of state land at the default start and 44% at 7.8, against 8% and 23% here.

Earth imports have no deposits layer, so their ores come from the climate draw, and no crafts.

## What each age makes

Share of locations, in percent, as the range over seeds 14963991, 20251107 and 77031 (default size, 2026-12-24). Up to 1.47 hardly any state exists, so the share is of all settled land; later it is of state land.

| Good | 0.4 | 0.84 | 1.1 | 1.47 | 2.26 | 3.15 | 4.4 | 5.4 | 7.8 |
|---|---|---|---|---|---|---|---|---|---|
| Grain | | 3.0–4.5 | 3.2–6.2 | 3.2–5.4 | 13–14 | 7.7–10 | 5.9–7.1 | 3.9–5.0 | 3.8–5.1 |
| Legumes | | 0.7–1.6 | 0.8–2.0 | 0.8–1.5 | 3.7–4.9 | 2.1–3.5 | 1.9–2.6 | 1.2–1.6 | 1.2–1.5 |
| Fruit | | 0.4–0.9 | 0.5–1.0 | 0.5–1.0 | 2.6–3.1 | 1.6–2.2 | 1.4–1.7 | 0.8–1.2 | 0.8–1.2 |
| Livestock | | 3.6–5.4 | 3.7–6.9 | 2.3–6.0 | 9.3–13 | 6.4–10 | 5.7–10 | 4.8–9.2 | 4.9–7.7 |
| Horses | | | | 0.5–0.7 | 1.6–1.9 | 1.2–1.4 | 1.0–1.5 | 0.7–1.4 | 0.8–1.0 |
| Fish | 8.8–13 | 8.6–13 | 8.2–13 | 8.8–12 | 6.3–6.7 | 6.7–7.7 | 6.9–7.6 | 6.8–8.2 | 5.7–7.3 |
| Wild game | 32–38 | 27–32 | 25–31 | 25–28 | 4.7–7.0 | 9.9–14 | 14–16 | 17–18 | 15–17 |
| Honey | 4.1–5.2 | 3.8–5.1 | 3.5–4.7 | 2.8–4.2 | 2.5–3.0 | 2.7–3.4 | 2.9–3.6 | 2.9–3.5 | 2.2–3.0 |
| Olives | | | <0.1–0.1 | <0.1 | <0.1–0.1 | <0.1–0.2 | <0.1–0.1 | <0.1–0.1 | <0.1–0.1 |
| Wine | | 0.3–0.7 | 0.4–0.8 | 0.4 | 1.4–1.7 | 0.7–1.0 | 0.5–0.7 | 0.3–0.5 | 0.3–0.4 |
| Salt | 3.2–4.0 | 3.0–3.8 | 2.7–3.7 | 1.7–2.8 | 1.4–2.8 | 2.0–2.3 | 2.0–2.4 | 2.1–2.3 | 1.3–1.7 |
| Furs | 2.8–8.8 | 2.3–7.5 | 2.1–6.8 | 4.7–13 | 0.7–2.4 | 1.3–5.4 | 2.5–5.1 | 2.8–5.1 | 2.1–6.3 |
| Wool | | | 1.2–1.4 | 0.9–1.3 | 2.0–3.8 | 2.0–2.5 | 2.0–2.3 | 1.6–2.2 | 1.6–1.8 |
| Cotton | | | 0.5–1.7 | 0.6–1.3 | 2.7–3.4 | 1.5–2.2 | 1.2–1.7 | 0.8–1.2 | 0.7–1.0 |
| Fiber crops | | 0.4–0.8 | 0.4–1.3 | 0.6–1.1 | 2.5–3.0 | 1.7–2.1 | 1.3–1.6 | 0.8–1.1 | 0.8–1.1 |
| Silk | | | 0.3–0.6 | 0.3–0.4 | 0.9–1.3 | 0.6 | 0.4–0.5 | 0.3 | 0.2–0.3 |
| Lumber | 18–26 | 16–22 | 15–20 | 12–19 | 5.6–7.4 | 7.9–10 | 8.2–11 | 7.5–14 | 5.4–8.9 |
| Stone | 4.2–4.3 | 3.8–4.1 | 3.7–4.1 | 3.0–4.0 | 2.0–2.8 | 2.8–3.2 | 3.1–3.3 | 2.9–3.3 | 2.3–3.0 |
| Marble | | | | 0.6–1.0 | 0.4–0.6 | 0.6–0.8 | 0.6–0.8 | 0.6–0.9 | 0.5–0.7 |
| Clay | 4.7–5.9 | 4.5–5.4 | 3.9–5.1 | 3.6–4.5 | 3.1–3.9 | 2.8–3.1 | 2.8–3.1 | 2.8–3.5 | 2.3–3.3 |
| Sand | 2.9–5.6 | 2.7–5.6 | 2.8–5.4 | 2.4–4.7 | 1.1–1.4 | 2.1–3.3 | 2.6–3.5 | 3.0–4.2 | 2.4–3.6 |
| Alum | | | | 0.5–0.8 | 0.2–0.3 | 0.5–0.6 | 0.5–0.7 | 0.6–0.8 | 0.5–0.7 |
| Copper | | | <0.1–0.1 | <0.1–0.3 | 0.2–0.7 | 0.5–0.9 | 0.5–0.8 | 0.5–0.7 | 0.4–0.6 |
| Tin | | | 0–0.1 | 0–0.1 | 0–0.2 | 0–0.1 | 0–0.1 | <0.1–0.1 | <0.1–0.1 |
| Lead | | | | 0.1–0.7 | 0.5–1.1 | 0.5–1.0 | 0.5–0.9 | 0.6–0.8 | 0.6–0.7 |
| Iron | | | | | 3.4–5.4 | 3.4–3.8 | 3.5–4.4 | 3.1–5.1 | 2.1–3.0 |
| Gold | | | 0.1–0.8 | 0.1–0.5 | 0.3–1.4 | 0.8–0.9 | 0.6–0.9 | 0.6–0.8 | 0.4–0.7 |
| Silver | | | 0.1–0.9 | <0.1 | <0.1–0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| Gems | 0.5–0.9 | 0.5–0.9 | 0.5–0.8 | 0.3–0.7 | 0.3–0.8 | 0.4–0.8 | 0.3–0.8 | 0.4–0.6 | 0.3–0.5 |
| Pearls | | 0.5–0.8 | 0.5–0.8 | 0.5–0.7 | 0.5–0.8 | 0.5–0.7 | 0.5–0.6 | 0.5–0.7 | 0.4 |
| Ivory | 1.4–2.9 | 1.3–2.2 | 1.2–1.8 | 0.8–1.2 | 0.2–0.5 | 0.4–0.7 | 0.5–0.9 | 0.8–0.9 | |
| Dyes | | | | 1.1–1.7 | 1.3–1.8 | 1.1–1.6 | 1.1–1.5 | 1.1–1.4 | 0.9–1.3 |
| Incense | | | | 0.2–0.5 | 0.1–0.2 | 0.3–0.4 | 0.3–0.5 | 0.3–0.5 | 0.3–0.4 |
| Medicaments | | | | 2.0–2.6 | 1.5–2.3 | 2.0–2.4 | 2.1 | 2.0–2.1 | 1.5–1.8 |
| Spices | | | | | 0.7–1.2 | 0.6–0.8 | 0.5–0.6 | 0.3–0.5 | 0.3–0.4 |
| Sugar | | | | 0.1–0.2 | 0.4–0.7 | 0.3–0.5 | 0.3–0.4 | 0.1–0.3 | 0.1–0.2 |
| Tea | | | | | | 0.4–0.7 | 0.3–0.5 | 0.2–0.4 | 0.2–0.3 |
| Coffee | | | | | | | <0.1–0.1 | 0.1–0.2 | 0.1–0.2 |
| Cocoa | | | | <0.1–0.1 | 0.2 | 0.2 | 0.1–0.2 | 0.1 | 0.1 |
| Tobacco | | <0.1–0.1 | <0.1–0.1 | <0.1–0.1 | 0.2–0.4 | 0.1–0.2 | <0.1–0.2 | <0.1–0.1 | 0.1 |
| Coal | | | | | 0.9–2.5 | 0.8–1.8 | 0.9–1.8 | 0.8–1.7 | 1.1–1.3 |
| Petroleum | | | | | | | | 0.5–0.7 | 0.8–1.4 |
| Rubber | | | | | | | | 0.1 | 0.1–0.2 |
| Tar | | | | | 0.5–0.7 | 0.7–0.8 | 0.6–0.8 | 0.8 | 1.2–1.5 |
| Tools | | | | 0–<0.1 | 0.5–0.7 | 0.7–0.8 | 0.6–0.8 | 0.8 | 1.2–1.5 |
| Pottery | | | | | 0.5–0.6 | 0.7–0.8 | 0.6–0.8 | 0.8 | 1.2–1.5 |
| Masonry | | | | 0–<0.1 | 0.5–0.8 | 0.7–0.8 | 0.6–0.8 | 0.8 | 1.2–1.5 |
| Leather | | | | 0–<0.1 | 0.5–0.7 | 0.7–0.8 | 0.6–0.8 | 0.8 | 1.2–1.5 |
| Weaponry | | | | | 0.5–0.6 | 0.7–0.8 | 0.6–0.8 | 0.8 | 1.2–1.5 |
| Beer | | | | | 0.5–0.7 | 0.7–0.8 | 0.6–0.8 | 0.8 | 1.2–1.5 |
| Cloth | | | | | 0.5–0.7 | 0.7–0.8 | 0.6–0.8 | 0.8 | 1.2–1.5 |
| Furniture | | | | | 0.5–0.6 | 0.7–0.8 | 0.6–0.7 | 0.8 | 1.2–1.5 |
| Jewelry | | | | | 0.1–0.2 | 0.1–0.2 | 0.1 | 0.2 | 0.3–0.4 |
| Fine cloth | | | | | 0.2–0.3 | 0.2 | 0.1–0.2 | 0.2 | 0.3–0.4 |
| Naval supplies | | | | | 0.2–0.3 | 0.3–0.4 | 0.3–0.4 | 0.4 | 0.6–0.8 |
| Lacquerware | | | | | 0–0.1 | 0.2 | 0.1–0.2 | 0.2 | 0.3–0.4 |
| Paper | | | | | | 0.1–0.2 | 0.6–0.8 | 0.8 | 1.2–1.5 |
| Books | | | | | | 0.1 | 0.1–0.2 | 0.2 | 0.3–0.4 |
| Glass | | | | | | <0.1–0.1 | 0.5–0.6 | 0.8 | 1.2–1.4 |
| Porcelain | | | | | | | 0.1 | 0.1–0.2 | 0.3–0.4 |
| Liquor | | | | | | | 0.1–0.2 | 0.2 | 0.3–0.4 |
| Artillery | | | | | | | <0.1–0.2 | 0.2 | 0.3–0.4 |
| Steel | | | | | | | | | 0.6–0.9 |
| Machinery | | | | | | | | 0.1 | 1.2–1.5 |
| Chemicals | | | | | | | | | 1.2–1.5 |
| Vehicles | | | | | | | | | 0.7–1.2 |
| Electronics | | | | | | | | | 0.8–0.9 |

- **Stone Age (0.4):** eleven goods, all gathered, hunted or dug.
- **Bronze Age (1.47):** 84, 255 and 150 locations, in 66, 199 and 109 provinces, mine copper, tin, lead, gold or silver.
- **Crafts** cover 5 to 7% of state land in the Iron Age, 7 to 8% at the default start, 10 to 11% at 5.4 and 21 to 25% at 7.8. Every craft of the age appears on every world from 4.4 on.
- **Fine cloth** is 0.30 to 0.39 of cloth in the Iron Age and 0.25 to 0.26 of it from the default start on.
- **Tin** is the scarcest metal, as its [deposits](../deposits/overview.md) are. Seed 14963991 mines none until the industrial age.
- **Wild game** names 26 to 29% of the forager locations at the default start and 5 to 6% of the farmed ones. In EU5's North America fur and wild game together are 33% of locations.
- **Coffee and rubber** share cocoa's land from tech level 5, in proportion to today's harvested area ([location goods](../trade-goods.md#plantation-crops)).

## Income

A province's output is weighted by the mean price of its goods, with the world total held ([output and taxation](../population/output-and-taxation.md#economic-output-and-treasury-income)). Townspeople count for its crafts, split evenly, and everyone else for its raw locations, split by their land.

On the same worlds, 90% of people live in provinces that earn between 0.5 and 1.6 times the world average up to tech level 5.4, and between 0.5 and 1.9 times at 7.8. Forager land earns 0.81 to 0.93 of the average from the Copper Age on. Provinces with crafts earn 1.00 to 1.07 times the average: few of their people are townspeople, and everyday crafts are no dearer than raw goods.

## Limits

- **Goods are set once.** A location keeps its start-date good through history, even when its town becomes a city or its province reaches the tech level of an ore. Prices do follow the world's tech level.
- **Missing materials.** A city can make a craft its market lacks a material for: 2 to 12% of crafts up to tech level 5.4, and 21 to 24% at 7.8.
- **Coarse worlds.** Below the default size some locations hold no land at all. They make nothing.

## Map and wiki

Select **Economy → Trade goods** to colour each location by its good; the dropdown shows one good at a time, and hovering names it. The province page's **Economy** section shows the settlement tier, the market and the goods of its locations, crafts first and with their materials. The planet page counts locations per good.

Settlement tiers come from urban residents: village, town from 1,000, city from 10,000 (de Vries 1984) and metropolis from 100,000 (Chandler 1987; Modelski 2003).
