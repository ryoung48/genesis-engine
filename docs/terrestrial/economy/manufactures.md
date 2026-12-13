# Manufactures

## Goods catalogue

The catalogue has 42 raw goods that match the placed [trade goods](../trade-goods.md) and 20 made goods. Every good has a value, a carriage cost, a unit, a coverage of the five need categories (food, utilities, construction, military, luxury), and a minimum tech level. Each made good has one or more recipes, which are lists of input goods. Raw goods have no recipes, so no good is both raw and made.

Money is counted in **ducats**, the same unit as the history economy: 1 ducat is 50 kg of silver ([output and taxation](../population/output-and-taxation.md)). A rural point of 1,000 people produces 1,000 × 300 g = 6 ducats a year at productivity 1. A rural province's output is shared among its producing locations only, those with a placed good whose deposit tech level the province has reached, in proportion to location size, so labour on a location with nothing to work moves to the others. FMG's 67.9 value units per point therefore convert at 6 ÷ 67.9 ducats per unit, and every value and carriage cost is scaled by that factor.

Raw goods keep the Fantasy Map Generator's value, carriage, unit, coverage and tech level. Oil and gas waits for tech level 5: commercial oil wells began in the 1850s.

The made goods and their ingredient sets are the produced goods of *Europa Universalis V* 1.3 ([Goods](https://eu5.paradoxwikis.com/Goods) and [Urban buildings](https://eu5.paradoxwikis.com/Urban_buildings), read 2026-09-22), mapped onto the placed labels:

- Wheat, maize, sturdy grains, rice and potato are **grain**; beeswax is **honey**. Recipes that became identical are merged.
- Amber recipes are dropped (amber is not placed), as are the gold and silver refining rows and the apothecary medicaments rows, which would make a raw good also a made one. Mercury and saltpeter then had no use and are no longer placed.
- **Artillery** is added as a military good (value 12, carriage 1.8, military coverage 1.15) with four recipes: cast bronze and wrought iron at tech level 3.692 (Ottoman and European bronze guns, 15th century), cast iron at 4.167, and coke-smelted iron at 4.5. Their EU5 cost shares are 0.74-0.83. Firearms are still not modelled.
- **Charcoal** is added (EU5 has none). It is made from lumber with tar's amounts and takes coal's EU5 price. Every EU5 recipe that burns coal in tools or weaponry gets a charcoal twin with the same amounts.
- **Steel is left out**, along with every recipe that uses it, so iron goes straight into tools and weaponry. EU5 costs tools from charcoal and iron the same as tools from steel, so the extra step only added a good with no buyer of its own. There is no bronze good either: copper and tin go straight into tools.

| Good | TL | Value | Coverage | Ingredient sets |
|---|---:|---:|---|---|
| Tar | 0 | 3 | utilities 0.1 | lumber |
| Charcoal | 1 | 8 | — | lumber |
| Tools | 0 | 16 | utilities 0.6 | charcoal or coal + iron; iron; copper; stone; copper + tin |
| Pottery | 0 | 3 | utilities 0.8, construction 0.3 | clay + lumber + tools |
| Masonry | 0 | 3 | construction 1 | lumber + tools; clay; stone |
| Leather | 0 | 6 | utilities 0.6, military 0.4 | wild game or livestock, each + sand + tar + tools |
| Cloth | 0.625 | 6 | utilities 0.6 | wool, fiber crops or cotton, each alone or + dyes |
| Fine cloth | 1.333 | 18 | utilities 0.5, luxury 0.7 | nine sets from cloth, silk, wool, fur, dyes and alum |
| Furniture | 1 | 9 | utilities 0.5, luxury 0.4 | dyes + lumber + tools |
| Lacquerware | 2 | 15 | luxury 1 | dyes + lumber + tools |
| Glass | 2.667 | 5 | construction 0.3, luxury 0.5 | lumber + sand + tools, optionally with alum and coal + stone or lead |
| Porcelain | 3.231 | 9 | luxury 1 | clay + coal + tools |
| Paper | 2.333 | 4 | utilities 0.3 | seven sets from fiber crops, lumber, cloth and leather |
| Books | 2.333 | 21 | luxury 0.7 | paper + lumber + lead + tools; paper + lumber + dyes |
| Naval supplies | 1.333 | 11 | military 1 | cloth + fiber crops + lumber + tar (coastal) |
| Artillery | 3.692 | 12 | military 1.15 | copper + tin + charcoal + lumber; iron + charcoal + lumber + tools; iron + charcoal + lumber; iron + coal + lumber |
| Weaponry | 0 | 21 | military 2 | iron or tools with charcoal or coal + lumber; lumber + stone; gems + lumber + stone |
| Jewelry | 1 | 31 | luxury 1.2 | gold, silver or copper + gems, ivory or pearls |
| Beer | 0.625 | 9 | food 1.2 | grain + lumber + tools; grain + pottery; grain + honey + lumber + tools; fruit + lumber + tools |
| Liquor | 3.231 | 14 | luxury 1 | glass + pottery + grain, sugar, beer or wine |

Value is in FMG units, before the conversion to ducats.

- **Carried over from FMG:** a good that replaces an FMG good keeps its value, carriage, coverage and tech level. Garments became fine cloth, ceramics pottery, sails naval supplies, and arms weaponry.
- **New goods:** a new good takes three times its EU5 default price, the ratio of fine cloth to garments.
- **Tech levels:**
  - Tools and weaponry start at tech level 0, because their stone recipes need no metal.
  - Lacquerware starts at 2 (Zhou China).
  - Porcelain starts at 3.231 (Tang China), with the gunpowder-era gate.
- **Recipe gates:** a recipe can only be used once the market's leading tech level reaches both the good's gate and its own. The ages come from the tech-level scale.

  | Recipe | Gate | Age |
  |---|---:|---|
  | Copper tools | 1 | Copper Age |
  | Bronze tools (copper + tin) | 1.333 | Bronze Age |
  | Iron and charcoal + iron tools; charcoal-fired weaponry | 2 | Iron Age |
  | Bronze and wrought-iron artillery | 3.692 | bronze guns (15th century) |
  | Cast-iron artillery | 4.167 | Age of Discovery |
  | Coal-fired tools and weaponry and artillery | 4.5 | coke smelting (Darby, 1709): raw coal's sulphur spoils iron |
  | Books with lead type | 4 | Renaissance (Gutenberg, c. 1450) |
  | Coal-fired glass | 4.167 | Age of Discovery (English glasshouses, 1610s) |
  | Lead crystal | 4.333 | Scientific Revolution (Ravenscroft, 1676) |
  | Wood-pulp paper (lumber alone) | 5 | Industrial Revolution (Keller, 1844) |

- **Iron** is bought directly for nails and fittings in building (construction coverage 1.4). That gives it 8.7% of construction spending at value prices, its share of the deferred market-demand plan's urban rates at EU5 prices. Without it, mined iron had no buyer outside tools and weapons and traded at 2–35% of its value. With it, iron's median price where it is supplied is 1.7 times value, the same as other goods.

The catalogue test asserts that every good has direct demand (coverage) or a recipe that consumes it.

There are two tech gates:

- **Deposits.** A placed raw good can only be worked once the market's leading tech level reaches the larger of the catalogue gate and the placement gate.
- **Recipes.** A made good uses the catalogue gate only. Naval supplies also need ocean access.

## Settlements and slots

Any province with urban residents is a settlement. Its tier comes from its urban population:

| Tier | Urban residents | Made-good slots |
| --- | --- | --- |
| Village | under 1,000 | 0 |
| Town | 1,000 | 1 |
| City | 10,000 | 3 |
| Metropolis | 100,000 | 6 |

The 10,000 threshold is de Vries (1984)'s city threshold. The 100,000 threshold matches the large-city lists of Chandler (1987) and Modelski (2003). Each slot holds one made good. One settlement never fills two slots with the same good.

## Workers

A settlement's workforce is 32% of its urban population. Output per worker grows with the market's leading tech level, using Maddison anchors normalised to 570 at tech level 0 and interpolated log-linearly. 45% of the workforce (`madeWorkforceShare`) goes to made-good slots, split evenly over the settlement's slots, so an empty slot produces nothing. The rest works raw goods from the market's own locations, split by each option's capacity, and each option's output is the smaller of its capacity and workers times output per worker.

A made good only counts if one of its recipes has every ingredient reachable: a raw ingredient is reachable when it is produced in the market or a neighbouring market, and a made ingredient when a candidate recipe for it is reachable in the market or a neighbour. This is a fixed point in recipe order, ingredients before products.

Slots are filled sequentially, round-robin over settlements in id order, one slot per settlement per turn. A candidate's score is its margin per worker (price minus the cheapest reachable recipe's ingredient cost, floored at 0) times the unmet share of demand, max(0, 1 - planned / demand). Ties go to the lower good index. Pass 1 demand is need share plus the ingredient demand it implies, where need is split by the same rule as the step-2 assignment: coverage times accessible supply, using accessible raw production for raw goods and accessible potential output for made goods (each settlement's made capacity split equally over its candidate made goods, then decayed by distance). A settlement never fills two slots with the same good, and a good is dropped from the candidates once planned output covers demand.

**Pass 2 adjusts pass 1's slots; it does not rebuild them.** In each market and made good, glut is pass-1 `unsold` and shortfall is pass-1 `unmet` plus export demand (each remote market's unmet demand shared among the candidate markets within reach by distance decay, so a shortfall is counted once worldwide). Slots of goods in glut are released, lowest margin per worker at pass-1 prices first, only while a slot's potential output is within the glut left to clear, so a good never goes from glut to short. Released slots and slots left empty are refilled by the same sequential rule, scored by margin at pass-1 prices times the unmet share of shortfall, counting only goods with a shortfall. A released slot that finds no such good returns to its pass-1 good. Retained slots use the recipe that is cheapest at pass-1 prices. A first version re-picked every slot from scratch at pass-1 prices: goods in glut collapsed (books 14 to 0, masonry 106 to 3, lacquerware 41 to 0) and short goods ballooned (leather 315 to 731).

Recipes consume their ingredients. Each recipe keeps its EU5 input amounts. At EU5 default prices an ingredient's cost share of the output is `amount x EU5 price of the ingredient / EU5 price of the output`; these sum to 0.74-0.83 per recipe. One global scale brings the mean over all recipes to `materialsShare` 0.5, so an ingredient's quantity per unit of output is `scale x share x output value / ingredient value`. At value prices a recipe's materials then cost 0.47-0.53 of its output, and the split between ingredients follows EU5: beer is mostly grain, books mostly paper. `materialsShare` 0.5 is a design value. It sits below the roughly 60-70% that modern manufacturing spends on intermediate inputs (BEA GDP-by-industry accounts), because pre-industrial crafts used more labour per unit of output. To keep value added per worker unchanged on average, gross output per worker is doubled.

**Ingredient cap.** Ingredients are routed good by good, raw goods first. A workshop's output is capped by its input fill: the smaller of 1 and (production + imports - exports) over the market's ingredient demand, taken over the recipe's ingredients. Output that the cap removes is not made, and the ingredients it would have used stay available to others.

There are no frequency weights on made goods. Where goods appear depends only on deposits, recipes, prices and trade.

## Needs met

After pass 2, each province's need demand is filled at the share its market's goods are delivered (`needFill`). The result is, for each province and need category, the share of its urban and rural need that was met (`needsMet`, NaN where nothing is required) and the share over all categories (`needsMetOverall`). Displays read these directly instead of recomputing from the split.

## Map mode

Select **Economy → Manufactures**. Each settlement's made goods sit in its town location, the location of its settlement cell (or the province's largest location when it has none). Only that location is coloured, by its largest made good; the rest of the province and provinces with no made good are grey, and hovering shows made goods only over the town location. The dropdown shows one made good at a time, or **All**. **Economy → Markets** is now available on generated worlds as well as in detailed history.

In Markets or Manufactures mode:
- Hovering a province shows its tier, what it makes and works, its top three exports, its market, and the market's satisfaction in each need category.
- Clicking a province opens its market's page.

## Market and province pages

The **Market** page shows:
- stats: provinces, population, settlements by tier, leading tech level, production, exports, imports and balance;
- top exports and imports, each with its main partner market;
- a sortable goods table: price relative to value, made, used, out, in, unsold or unmet, and net value;
- needs by category;
- makers: each town's goods, income and savings;
- chips for trade partners (each chip's tooltip lists the main goods crossing that link) and for member provinces.

A province page for a town or larger has a **Trade** section. It shows the market chip, the settlement's income, savings and trade balance, and a table of each good it makes and uses, with its exports and imports and their partner markets.
