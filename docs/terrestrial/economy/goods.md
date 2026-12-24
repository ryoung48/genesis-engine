# Trade goods

There are 46 goods: 36 raw and 10 made in towns. Every province with land to live on makes exactly one.

Code: `src/model/society/economy/goods` (the list) and `src/model/society/economy/province-goods` (which province makes what). The stage runs once, after roads, as `province goods`.

## The list

Prices are relative: only the ratio between two goods matters. **E** is an [EU4](https://eu4.paradoxwikis.com/Trade_goods) base price and its dated [price events](https://eu4.paradoxwikis.com/Price_Change_events). **V** is a [Victoria 3](https://vic3.paradoxwikis.com/Goods) base price × 0.075, the mean EU4 to Victoria 3 ratio over the 14 goods both games price, for goods EU4 lacks. **F** is the price of the good beside it × the ratio of their [EU5](https://eu5.paradoxwikis.com/Goods) prices, for goods neither game prices. **D** is a design value without a source.

"From" is a tech level. A price change follows the world's leading tech level, so it reaches every province at once.

### Raw

| Good | Drawn or mined as | Price | From | Changes |
|---|---|---:|---:|---|
| Grain | grain, legumes, fruit | 2.5 E | 0.625 | |
| Livestock | livestock, horses | 2 E | 0.625 | 2.7 at 4.667 E |
| Fish | fish | 2.5 E | 0 | |
| Furs | fur | 2 E | 0 | 2.7 at 4.333 E |
| Game | wild game, as a last resort | 1 F (furs × 1/2) | 0 | |
| Timber | lumber, honey | 2 E | 0 | |
| Stone | stone, marble, clay, sand, all as a last resort | 2 D | 0 | |
| Salt | salt deposits | 3 E | 0 | |
| Wine | wine | 2.5 E | 0.625 | |
| Olive oil | olives | 1.25 F (wine × 1/2) | 1 | |
| Wool | wool | 2.5 E | 1 | 3.4 at 4.667 E |
| Cotton | cotton | 3 E | 1 | 4.35 at 4.667 E |
| Flax | fiber crops | 2 F (cotton × 2/3) | 0.625 | |
| Naval supplies | timber on an ocean coast | 2 E | 1.333 | 3 at 4.667 E; timber again from 6 D |
| Copper | copper deposits | 3 E | 1 | 4.5 at 3.692 E; 3 at 4.5 D |
| Tin | tin deposits | 3 F (lead × 2/2) | 1 | |
| Lead | lead and zinc deposits | 3 V | 1.333 | |
| Iron | iron deposits | 3 E | 2 | 4.5 at 4.5 E; 3 at 5 D |
| Gold | gold deposits | 7.5 V | 1 | |
| Silver | silver deposits | 5.6 F (gold × 6/8) | 1 | |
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
| Incense | incense | 2.5 E | 1.333 | |
| Medicines | medicaments | 1 F (incense × 1/2.5) | 1.333 | |
| Coal | coal deposits | 2.25 V | 2 | 7 at 4.667 E |
| Petroleum | oil and bitumen deposits | 3 V | 5 | 7 at 6 D (EU4's coal price) |
| Natural gas | gas deposits | 2.7 (below) | 6 | |
| Rubber | rubber | 3 V | 5 | |

EU4 does not trade gold: a gold province pays its owner directly. Here gold is a good like any other, at Victoria 3's price.

**Petroleum and natural gas** share one commodity in the [deposits layer](../deposits/systems.md), but it already keeps their deposits apart by burial: oil forms in the oil window, and gas deeper, at 120 to 155 °C, or from coal. A province yields natural gas from a moderate gas deposit and petroleum from a moderate oil or bitumen deposit, each at its weight in that commodity. Natural gas costs 0.39 of petroleum for the same energy, the ratio of [2000 to 2025 average prices](https://www.central-bank.org.tt/?p=101) (Henry Hub $4.31 per million BTU against WTI $63.65 per barrel of 5.8 million BTU), so 7 × 0.39 = 2.7.

First tech levels keep the ones of the earlier catalogue (Fantasy Map Generator's development scale), except:

- **Coffee, 4:** first drunk in Yemen in the mid-15th century ([Hattox 1985](https://openlibrary.org/search?q=Coffee+and+Coffeehouses+Hattox)). The default start is about the year 900, so it has no coffee.
- **Cocoa, 1.333:** used in the upper Amazon about 5,300 years ago ([Zarrillo et al. 2018](https://doi.org/10.1038/s41559-018-0697-x)).
- **Natural gas, 6:** one of the first long pipelines, 120 miles from Indiana to Chicago, opened in 1891 ([EIA](https://www.eia.gov/kids/history-of-energy/timelines/natural-gas.php)). Before that, gas was used only beside its well.
- **Rubber, 5:** a design value, the industrial age.

### Made in towns

| Good | Price | From | Made from |
|---|---:|---:|---|
| Cloth | 3 E | 0.625 | wool, cotton, flax or silk |
| Fine wares | 3 E; 1.5 at 4.667 E | 0.625 | timber or stone, with dyes or stone |
| Glass | 3 E | 2.667 | stone |
| Paper | 3.5 E | 2.333 | timber, cotton or flax |
| Metalwares | 3 V | 1 | iron; or copper with tin (bronze) or lead and zinc ore (brass) |
| Steel | 3.75 V | 5.5 D | iron, with coal |
| Machinery | 4.5 V | 5 D | iron, with coal or timber |
| Chemicals | 3 V | 5.5 D | coal, petroleum, natural gas or salt |
| Vehicles | 7.5 V | 6 D | iron, with petroleum or rubber |
| Electronics | 5.6 V | 6 D | copper wire, with tin solder or silver or gold contacts |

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
| Grain | | 5.2–7.4 | 3.2–7.7 | 3.2–5.0 | 13–14 | 8.4–11 | 6.6–7.1 | 5.0–7.6 | 3.4–4.2 |
| Livestock | | 4.0–9.8 | 4.5–9.8 | 3.6–7.8 | 11–14 | 7.7–11 | 6.4–11 | 6.2–8.0 | 4.5–7.3 |
| Fish | 18–23 | 16–23 | 14–22 | 13–19 | 5.1–5.9 | 7.6–8.7 | 8.2–8.5 | 8.9–11 | 8.4–10 |
| Furs | 6.7–18 | 4.8–14 | 4.3–13 | 9.4–24 | 1.2–2.6 | 2.2–7.7 | 4.5–7.7 | 5.2–7.7 | 4.0–11 |
| Game | 13–18 | 10–15 | 9.2–14 | 9.1–12 | 0.6–1.4 | 3.0–4.1 | 4.7–5.8 | 5.3–7.8 | 5.3–7.4 |
| Timber | 23–32 | 19–25 | 17–23 | 11–15 | 2.2–3.8 | 3.9–6.4 | 5.1–6.8 | 5.4–9.7 | 5.4–7.1 |
| Stone | 5.9–8.8 | 5.0–7.9 | 4.6–7.8 | 3.9–6.4 | 1.7–1.8 | 2.7–3.3 | 3.0–3.6 | 3.6–4.4 | 3.1–4.5 |
| Salt | 6.1–8.8 | 5.8–8.5 | 4.2–7.5 | 3.2–6.4 | 2.2–4.5 | 3.3–4.1 | 3.7–4.1 | 3.9–4.1 | 2.5–3.6 |
| Wine | | 0.9–1.4 | 0.9–1.7 | 1.0 | 3.3–4.0 | 1.7–2.2 | 1.2–1.7 | 0.9–1.4 | 0.6–0.7 |
| Olive oil | | | <0.1–0.1 | <0.1–0.1 | 0.1–0.4 | <0.1–0.4 | 0.1–0.3 | 0.1–0.2 | <0.1–0.1 |
| Wool | | | 2.5–3.1 | 1.8–2.7 | 4.0–7.2 | 4.2–4.9 | 3.8–4.7 | 3.2–4.8 | 2.4–2.7 |
| Cotton | | | 1.0–3.2 | 1.2–2.3 | 5.5–6.1 | 3.1–4.0 | 2.3–2.8 | 1.6–2.5 | 0.8–1.6 |
| Flax | | 1.0–2.5 | 1.0–2.6 | 1.4–2.3 | 4.9–5.8 | 3.2–4.2 | 2.5–2.9 | 1.9–2.4 | 1.3–1.7 |
| Naval supplies | | | | 2.5–2.7 | 0.4–1.1 | 1.1–1.7 | 1.4–1.6 | 1.4–1.5 | |
| Copper | | | 0.1–0.3 | 0.1–0.6 | 0.7–1.7 | 1.1–2.0 | 1.1–1.7 | 1.2–1.7 | 0.8–1.3 |
| Tin | | | 0–0.2 | 0–0.2 | 0–0.6 | 0–0.4 | 0–0.3 | 0.1–0.3 | <0.1–0.1 |
| Lead | | | | 0.3–1.5 | 1.4–2.5 | 1.1–1.7 | 1.0–1.8 | 1.3–1.7 | 0.8–1.2 |
| Iron | | | | | 6.4–9.3 | 6.4–6.7 | 6.9–8.3 | 6.8–9.0 | 4.3–6.2 |
| Gold | | | 0.2–1.7 | 0.1–1.2 | 0.6–2.8 | 1.7–1.9 | 1.3–1.9 | 1.3–1.9 | 0.9–1.6 |
| Silver | | | 0.3–1.9 | <0.1 | 0.1–0.2 | 0.1–0.3 | 0.1–0.3 | 0.1–0.3 | 0.2–0.3 |
| Gems | 1.3–2.3 | 1.3–2.2 | 1.3–1.8 | 0.8–1.7 | 0.8–1.5 | 0.9–1.8 | 0.7–1.7 | 0.9–1.6 | 0.6–1.1 |
| Ivory | 3.6–7.1 | 3.3–4.8 | 3.0–4.4 | 2.0–3.0 | 0.4–0.9 | 1.0–1.6 | 1.2–2.0 | 2.0–2.4 | |
| Spices | | | | | 1.8–2.8 | 1.3–2.1 | 1.3–1.5 | 0.8–1.3 | 0.6–0.9 |
| Sugar | | | | 0.2–0.5 | 1.3–1.5 | 0.9–1.2 | 0.7–0.9 | 0.4–0.7 | 0.3–0.5 |
| Tea | | | | | | 1.0–1.7 | 0.8–1.2 | 0.5–1.0 | 0.3–0.7 |
| Coffee | | | | | | | 0.1 | 0.2–0.5 | 0.2–0.4 |
| Cocoa | | | | 0–0.4 | 0.4–0.7 | 0.4–0.7 | 0.4–0.6 | 0.2–0.4 | 0.2–0.3 |
| Tobacco | | 0.1–0.2 | 0.1–0.2 | 0.1–0.2 | 0.4–1.1 | 0.3–0.7 | 0.2–0.4 | 0.2–0.4 | 0.2 |
| Silk | | | 0.7–1.4 | 0.6–0.9 | 2.3–3.1 | 1.1–1.5 | 0.8–0.9 | 0.7–0.8 | 0.4–0.5 |
| Dyes | | | | 3.1–4.7 | 2.0–4.2 | 2.6–4.2 | 2.9–4.3 | 3.1–4.5 | 2.4–3.8 |
| Incense | | | | 0.7–1.5 | 0.2–0.5 | 0.8–1.0 | 0.9–1.4 | 0.9–1.4 | 0.7–1.2 |
| Medicines | | | | 4.3–5.1 | 2.6–2.7 | 3.1–3.4 | 3.4–3.9 | 3.5–4.1 | 2.7–3.5 |
| Coal | | | | | 1.6–4.4 | 1.7–3.4 | 1.7–3.5 | 1.7–3.4 | 1.9–2.4 |
| Petroleum | | | | | | | | 0.3–0.6 | 0.5–1.4 |
| Natural gas | | | | | | | | | 1.1–1.4 |
| Rubber | | | | | | | | 0.2–0.3 | 0.1–0.4 |
| Cloth | | | | | 1.7–2.3 | 2.2–2.9 | 2.0–2.9 | 1.2–2.0 | 3.5–4.1 |
| Fine wares | | | | | 1.2–1.5 | 1.7–2.3 | 1.5–2.2 | 0.5–0.8 | <0.1–0.1 |
| Glass | | | | | | 0–<0.1 | 0.4–0.6 | 0.5–0.8 | 1.5–1.6 |
| Paper | | | | | | 0.1–0.4 | 2.1–3.0 | 1.2–2.1 | 4.1–4.7 |
| Metalwares | | | | | 1.1–1.7 | 1.6–2.1 | 1.3–1.9 | 0.8–1.3 | 2.0–2.8 |
| Steel | | | | | | | | | 0.8–1.5 |
| Machinery | | | | | | | | <0.1–0.1 | 3.6–4.5 |
| Chemicals | | | | | | | | | 1.8–1.9 |
| Vehicles | | | | | | | | | 2.7–4.1 |
| Electronics | | | | | | | | | 1.6–1.9 |

- **Stone Age (0.4):** eight goods, all gathered, hunted or dug.
- **Bronze Age (1.47):** 66, 109 and 193 provinces make copper, tin, lead, gold or silver. That is 5 to 9% of the provinces that farm or herd, against 13 to 14%, iron included, at the default start.
- **Tin** is the scarcest metal, as its [deposits](../deposits/overview.md) are: 0, 2 and 16 provinces in the Bronze Age and 0, 3 and 15 at the default start. Seed 14963991 mines none until the industrial age, so its Bronze Age towns must alloy with lead and zinc ore.
- **Silver** names few provinces (0.1 to 0.3% of state land) because it mostly lies with gold or lead, and one of those is usually the rarer. Its [market](../population/market-regions.md) can still use it.
- **Furs and game** follow forager land. At the default start furs name 7 to 19% of the forager provinces and game 10 to 11%; on farmed land they name 1 to 2% and 1%. In EU5's North America fur and wild game together are 33% of locations.
- **Petroleum and natural gas** split the old oil and gas about evenly by 7.8: 59 to 142 provinces against 129 to 146.
- **Coffee and rubber** share cocoa's land from tech level 5, in proportion to today's harvested area ([location goods](../trade-goods.md#plantation-crops)).

## Income

A province's output is weighted by its good's price, with the world total held ([output and taxation](../population/output-and-taxation.md#economic-output-and-treasury-income)). On the same worlds, 90% of people live in provinces that earn between 0.4 and 2 times the world average up to tech level 5.4, and between 0.5 and 2 times at 7.8. From 1.1 to 5.4 forager land earns 0.82 to 0.92 of the average, and at 7.8 0.64 to 0.78, since game is the cheapest good.

## Limits

- **Goods are set once.** A province keeps its start-date good through history, even when it gains a city or reaches the tech level of an ore. Prices do follow the world's tech level.
- **No natural gas on Earth imports.** They have no deposits layer, and the climate draw has one label for oil and gas, which counts as petroleum.
- **One good each.** A great city's farmland no longer counts for anything but people.

## Map and wiki

Select **Economy → Trade goods** to colour each province by its good; the dropdown shows one good at a time, and hovering names it. The province page's **Economy** section shows the settlement tier, the market and the good, with the materials of a town good. The planet page counts provinces per good.

Settlement tiers come from urban residents: village, town from 1,000, city from 10,000 (de Vries 1984) and metropolis from 100,000 (Chandler 1987; Modelski 2003).
