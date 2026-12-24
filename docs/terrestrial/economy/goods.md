# Trade goods

There are 39 goods: 29 raw and 10 made in towns. Every province with land to live on makes exactly one.

Code: `src/model/society/economy/goods` (the list) and `src/model/society/economy/province-goods` (which province makes what). The stage runs once, after roads, as `province goods`.

## The list

Prices are relative: only the ratio between two goods matters. **E** is an [EU4](https://eu4.paradoxwikis.com/Trade_goods) base price and its dated [price events](https://eu4.paradoxwikis.com/Price_Change_events). **V** is a [Victoria 3](https://vic3.paradoxwikis.com/Goods) base price × 0.075, the mean EU4 to Victoria 3 ratio over the 14 goods both games price, for goods EU4 lacks. **D** is a design value without a source.

"From" is a tech level. A price change follows the world's leading tech level, so it reaches every province at once.

### Raw

| Good | Drawn or mined as | Price | From | Changes |
|---|---|---:|---:|---|
| Grain | grain, legumes, fruit | 2.5 E | 0.625 | |
| Livestock | livestock, horses | 2 E | 0.625 | 2.7 at 4.667 E |
| Fish | fish | 2.5 E | 0 | |
| Furs and game | fur; wild game as a last resort | 2 E | 0 | 2.7 at 4.333 E |
| Timber | lumber, honey | 2 E | 0 | |
| Stone | stone, marble, clay, sand, all as a last resort | 2 D | 0 | |
| Salt | salt deposits | 3 E | 0 | |
| Wine and oil | wine, olives | 2.5 E | 0.625 | |
| Wool | wool | 2.5 E | 1 | 3.4 at 4.667 E |
| Cotton and flax | cotton, fiber crops | 3 E | 0.625 | 4.35 at 4.667 E |
| Naval supplies | timber on an ocean coast | 2 E | 1.333 | 3 at 4.667 E; timber again from 6 D |
| Copper | copper deposits | 3 E | 1 | 4.5 at 3.692 E; 3 at 4.5 D |
| Tin and lead | tin, lead and zinc deposits | 3 V | 1 | |
| Iron | iron deposits | 3 E | 2 | 4.5 at 4.5 E; 3 at 5 D |
| Gold and silver | gold, silver deposits | 7.5 V | 1 | |
| Gems | gem deposits; pearls | 4 E | 0 | |
| Ivory | ivory | 4 E | 0 | 5 at 4.667 E; ends at 7 D |
| Spices | spices | 3 E | 1.667 | 4.5 at 4.167 E; 3 at 4.333 E |
| Sugar | sugar | 3 E | 1.333 | 4.5 at 4.333 E |
| Tea | tea | 2 E | 2.333 | 2.5 at 4.333 E |
| Coffee | coffee | 3 E | 4 | 4.5 at 4.167 E; 3 at 4.333 E |
| Cocoa | cocoa | 4 E | 1.333 | |
| Tobacco | tobacco | 3 E | 0.625 | 4.5 at 4.333 E |
| Silk | silk | 4 E | 1 | |
| Dyes | dyes, alum | 4 E | 1.333 | 2 at 5.5 D (synthetic dyes) |
| Incense and medicines | incense, medicaments | 2.5 E | 1.333 | |
| Coal | coal deposits | 2.25 V | 2 | 7 at 4.667 E |
| Oil and gas | oil and gas deposits | 3 V | 5 | 7 at 6 D (EU4's coal price) |
| Rubber | rubber | 3 V | 5 | |

EU4 does not trade gold: a gold province pays its owner directly. Here gold and silver are a good like any other, at Victoria 3's price.

First tech levels keep the ones of the earlier catalogue (Fantasy Map Generator's development scale), except:

- **Coffee, 4:** first drunk in Yemen in the mid-15th century ([Hattox 1985](https://openlibrary.org/search?q=Coffee+and+Coffeehouses+Hattox)). The default start is about the year 900, so it has no coffee.
- **Cocoa, 1.333:** used in the upper Amazon about 5,300 years ago ([Zarrillo et al. 2018](https://doi.org/10.1038/s41559-018-0697-x)).
- **Rubber, 5:** a design value, the industrial age.

### Made in towns

| Good | Price | From | Made from |
|---|---:|---:|---|
| Cloth | 3 E | 0.625 | wool, cotton and flax, or silk |
| Fine wares | 3 E; 1.5 at 4.667 E | 0.625 | timber or stone, with dyes or stone |
| Glass | 3 E | 2.667 | stone |
| Paper | 3.5 E | 2.333 | timber, or cotton and flax |
| Metalwares | 3 V | 1 | iron, copper, or tin and lead |
| Steel | 3.75 V | 5.5 D | iron, with coal |
| Machinery | 4.5 V | 5 D | iron, with coal or timber |
| Chemicals | 3 V | 5.5 D | coal, oil and gas, or salt |
| Vehicles | 7.5 V | 6 D | iron, with oil and gas or rubber |
| Electronics | 5.6 V | 6 D | copper, or tin and lead; with oil and gas, or gold and silver |

Fine wares take the price of EU4's chinaware.

EU4 also trades slaves. This list leaves them out.

## How a province gets its good

1. **Collect** what its locations yield.
   - An ore comes from the [deposits layer](../deposits/overview.md): some region of the province must hold a moderate deposit (grade 0.4). It also needs miners. Where most people farm or herd, they dig what the leading provinces can, as they grow any crop the leaders trade: Bronze Age Europe mined copper without states (O'Brien 2015). Where most people forage, the most advanced province of the same [market](../population/market-regions.md) must have reached the ore's tech level, or the province itself where there is no market.
   - Everything else is what its locations drew from the [climate table](../trade-goods.md). The draw leaves out goods the leading provinces do not trade yet.
2. **Choose the rarest.** The province makes the good that the fewest provinces in the world yield. EU4 gives a province the good it is known for, and a single spice hill is worth naming in a way that one more grain field is not.
3. **Fall back.** Wild game and stone name a province only when it yields nothing else.
4. **Outfit ships.** Timber on an ocean coast becomes naval supplies between tech levels 1.333 and 6.
5. **Give big towns a town good.** In state land, a province whose town has at least twice the size a city starts at (`SETTLEMENT_TUNING.cityMin`: 16,000 residents at the default start, 82,638 at 7.8) makes a town good instead. Towns choose from the largest down. Each takes the dearest good its own tech level allows, after two discounts: × 0.35 for each material its market lacks, and × 0.5 for each of its six nearest town makers already making it (six from Christaller 1933). The cutoff and both discounts are design values. At 8,000 residents the most settled regions kept no raw goods at all.

Earth imports have no deposits layer, so their ores come from the climate draw, and no town goods.

## What each age makes

Share of provinces, in percent, as the range over seeds 14963991, 20251107 and 77031 (default size, 2026-12-24). Up to 1.47 hardly any state exists, so the share is of all settled provinces; later it is of state land.

| Good | 0.4 | 0.84 | 1.1 | 1.47 | 2.26 | 3.15 | 4.4 | 5.4 | 7.8 |
|---|---|---|---|---|---|---|---|---|---|
| Grain |  | 4.5–6.5 | 3.2–7.7 | 3.2–5.0 | 13–14 | 8.4–11 | 6.6–7.1 | 4.9–7.6 | 3.4–4.2 |
| Livestock |  | 3.9–8.8 | 4.5–9.7 | 3.6–7.8 | 12–14 | 7.7–11 | 6.4–11 | 6.1–7.9 | 4.5–7.3 |
| Fish | 18–23 | 16–23 | 14–22 | 13–19 | 5.1–5.9 | 7.6–8.7 | 8.2–8.5 | 8.8–11 | 8.4–10 |
| Furs and game | 25–33 | 18–28 | 16–27 | 20–33 | 1.9–4.0 | 5.5–12 | 9.8–14 | 12–15 | 11–16 |
| Timber | 23–32 | 19–26 | 17–23 | 11–15 | 2.2–3.8 | 3.9–6.4 | 5.1–6.8 | 5.4–9.7 | 5.4–7.1 |
| Stone | 5.9–8.8 | 4.9–7.9 | 4.6–7.8 | 3.9–6.4 | 1.7–1.8 | 2.7–3.3 | 3.0–3.6 | 3.6–4.4 | 3.1–4.5 |
| Salt | 6.1–8.8 | 5.6–8.3 | 4.2–7.5 | 3.3–6.6 | 2.2–4.5 | 3.4–4.2 | 3.8–4.5 | 4.0–4.2 | 2.7–3.9 |
| Wine and oil |  | 0.9–1.4 | 0.9–1.9 | 1.0 | 3.6–4.1 | 1.9–2.6 | 1.3–1.8 | 0.9–1.5 | 0.7–0.8 |
| Wool |  |  | 2.5–3.3 | 2.0–2.8 | 4.1–8.0 | 4.5–5.3 | 4.0–5.1 | 3.4–5.1 | 2.7–3.0 |
| Cotton and flax |  | 1.8–4.9 | 2.0–5.7 | 2.4–4.6 | 9.5–10 | 6.0–7.3 | 4.3–5.3 | 2.9–4.1 | 1.9–2.8 |
| Naval supplies |  |  |  | 2.5–2.7 | 0.4–1.1 | 1.1–1.7 | 1.4–1.6 | 1.4–1.5 |  |
| Copper |  |  | 0.1–0.3 | 0.1–0.6 | 0.8–1.8 | 1.2–2.2 | 1.1–2.0 | 1.6–1.9 | 1.2–1.4 |
| Tin and lead |  |  | 0.5–2.2 | 0.5–1.5 | 1.9–2.6 | 1.4–1.7 | 1.3–1.8 | 1.2–1.6 | 1.2–1.6 |
| Iron |  |  |  |  | 7.8–9.3 | 6.5–7.9 | 6.9–8.3 | 6.7–9.0 | 4.3–6.2 |
| Gold and silver |  |  | 0.2–1.3 | 0.1–1.0 | 0.7–1.9 | 1.3–1.9 | 1.2–1.9 | 1.1–1.9 | 0.9–1.4 |
| Gems | 1.3–2.3 | 1.3–2.2 | 1.3–2.2 | 0.8–1.7 | 0.8–2.0 | 1.0–1.9 | 0.7–1.8 | 1.0–1.6 | 0.7–1.2 |
| Ivory | 3.6–7.1 | 3.3–4.8 | 3.0–4.3 | 2.0–3.0 | 0.6–0.9 | 1.1–1.7 | 1.2–2.0 | 2.1–2.4 |  |
| Spices |  |  |  |  | 1.9–3.3 | 1.3–2.4 | 1.3–1.6 | 0.8–1.3 | 0.6–1.0 |
| Sugar |  |  |  | 0.2–0.5 | 1.3–1.7 | 0.9–1.2 | 0.7–1.0 | 0.4–0.7 | 0.3–0.5 |
| Tea |  |  |  |  |  | 1.0–1.8 | 0.8–1.2 | 0.5–1.1 | 0.3–0.7 |
| Coffee |  |  |  |  |  |  | 0.1–0.2 | 0.2–0.5 | 0.2–0.4 |
| Cocoa |  |  |  | 0–0.4 | 0.4–0.7 | 0.4–0.7 | 0.4–0.6 | 0.2–0.4 | 0.2–0.3 |
| Tobacco |  | 0.1 | 0.1–0.2 | 0.1–0.2 | 0.4–1.1 | 0.3–0.7 | 0.2–0.4 | 0.2–0.4 | 0.2 |
| Silk |  |  | 0.7–1.4 | 0.6–1.0 | 2.3–3.1 | 1.1–1.5 | 0.8–0.9 | 0.7–0.9 | 0.4–0.5 |
| Dyes |  |  |  | 3.2–4.8 | 2.0–4.2 | 2.6–4.5 | 2.9–4.6 | 3.1–4.5 | 2.5–3.9 |
| Incense and medicines |  |  |  | 4.9–6.3 | 2.3–2.9 | 3.7–3.8 | 4.1–4.6 | 4.4–4.7 | 3.4–4.1 |
| Coal |  |  |  |  | 1.8–4.4 | 1.7–3.4 | 1.8–3.8 | 1.7–3.6 | 2.0–2.4 |
| Oil and gas |  |  |  |  |  |  |  | 1.1–1.4 | 1.5–2.2 |
| Rubber |  |  |  |  |  |  |  | 0.2–0.3 | 0.1–0.4 |
| Cloth |  |  |  |  | 1.7–2.3 | 2.1–3.1 | 2.0–2.9 | 1.1–2.0 | 3.3–3.9 |
| Fine wares |  |  |  |  | 1.2–1.5 | 1.6–2.2 | 1.6–2.0 | 0.5–0.8 | <0.1–0.1 |
| Glass |  |  |  |  |  | 0–<0.1 | 0.4–0.6 | 0.5–0.7 | 1.4 |
| Paper |  |  |  |  |  | 0.1–0.4 | 2.1–2.9 | 1.2–2.1 | 4.0–4.5 |
| Metalwares |  |  |  |  | 1.1–1.8 | 1.7–2.1 | 1.3–2.1 | 0.8–1.4 | 2.3–2.6 |
| Steel |  |  |  |  |  |  |  |  | 0.9–1.4 |
| Machinery |  |  |  |  |  |  |  | <0.1–0.1 | 3.5–4.3 |
| Chemicals |  |  |  |  |  |  |  |  | 1.1–1.6 |
| Vehicles |  |  |  |  |  |  |  |  | 3.1–4.4 |
| Electronics |  |  |  |  |  |  |  |  | 2.1–2.6 |

- **Stone Age (0.4):** seven goods, all gathered, hunted or dug.
- **Bronze Age (1.47):** 65, 106 and 181 provinces make copper, tin and lead, or gold and silver. That is 5 to 9% of the provinces that farm or herd, against 13 to 15%, iron included, at the default start.
- **Furs and game** follows forager land. It names 19 to 29% of the forager provinces at the default start and 2 to 3% of the farmed ones. In EU5's North America fur and wild game together are 33% of locations.
- **Coffee and rubber** share cocoa's land from tech level 5, in proportion to today's harvested area ([location goods](../trade-goods.md#plantation-crops)).

## Income

A province's output is weighted by its good's price, with the world total held ([output and taxation](../population/output-and-taxation.md#economic-output-and-treasury-income)). On the same worlds, 90% of people live in provinces that earn between 0.6 and 1.7 times the world average up to tech level 5.4, and between 0.5 and 1.9 times at 7.8. From 0.84 to 5.4, forager land earns 0.85 to 0.96 of the average, and at 7.8 0.69 to 0.82.

## Limits

- **Goods are set once.** A province keeps its start-date good through history, even when it gains a city or reaches the tech level of an ore. Prices do follow the world's tech level.
- **One good each.** A great city's farmland no longer counts for anything but people.

## Map and wiki

Select **Economy → Trade goods** to colour each province by its good; the dropdown shows one good at a time, and hovering names it. The province page's **Economy** section shows the settlement tier, the market and the good, with the materials of a town good. The planet page counts provinces per good.

Settlement tiers come from urban residents: village, town from 1,000, city from 10,000 (de Vries 1984) and metropolis from 100,000 (Chandler 1987; Modelski 2003).
