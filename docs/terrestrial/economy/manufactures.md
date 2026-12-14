# Goods and crafts

## Goods catalogue

The catalogue has 42 raw goods that match the placed [trade goods](../trade-goods.md) and 19 made goods. Every good has a value, a transport cost, a unit, a coverage of the five need categories (food, utilities, construction, military, luxury), and a minimum tech level. Each made good has one or more recipes, which are lists of input goods. Raw goods have no recipes, so no good is both raw and made. Five cheap, bulky goods are flagged **local**: stone, sand and clay (raw), and masonry and pottery (made). They are dug or made where they are used and are never traded between provinces ([local goods](trade-profiles.md#local-goods)).

Values are in **ducats**, the same unit as the history economy: 1 ducat is 50 kg of silver ([output and taxation](../population/output-and-taxation.md)). A rural point of 1,000 people produces 1,000 × 300 g = 6 ducats a year at productivity 1, against FMG's 67.9 value units per point, so every value and transport cost is scaled by 6 ÷ 67.9. Only the ratio of transport cost to value matters to [trade profiles](trade-profiles.md).

Raw goods keep the Fantasy Map Generator's value, transport cost, unit, coverage and tech level. Oil and gas waits for tech level 5: commercial oil wells began in the 1850s.

The made goods and their ingredient sets are the produced goods of *Europa Universalis V* 1.3 ([Goods](https://eu5.paradoxwikis.com/Goods) and [Urban buildings](https://eu5.paradoxwikis.com/Urban_buildings), read 2026-09-22), mapped onto the placed labels:

- Wheat, maize, sturdy grains, rice and potato are **grain**; beeswax is **honey**. Recipes that became identical are merged.
- Amber recipes are dropped (amber is not placed), as are the gold and silver refining rows and the apothecary medicaments rows, which would make a raw good also a made one. Mercury and saltpeter then had no use and are no longer placed.
- **Artillery** is added as a military good (value 12, transport cost 1.8, military coverage 1.15) with four recipes: cast bronze and wrought iron at tech level 3.692 (Ottoman and European bronze guns, 15th century), cast iron at 4.167, and coke-smelted iron at 4.5. Firearms are still not modelled.
- **Smithing fuel before coke is implicit.** EU5's coal-fired tools and weaponry wait for coke smelting (tech level 4.5), because raw coal's sulphur spoils iron. Each has an Iron Age twin with the coal dropped, and the bronze, wrought-iron and cast-iron artillery recipes take no fuel input.
- **Steel is left out**, along with every recipe that uses it, so iron goes straight into tools and weaponry. EU5 costs tools from iron the same as tools from steel, so the extra step only added a good with no buyer of its own. There is no bronze good either: copper and tin go straight into tools.

| Good | TL | Value | Coverage | Ingredient sets |
|---|---:|---:|---|---|
| Tar | 0 | 3 | utilities 0.1 | lumber |
| Tools | 0 | 16 | utilities 0.6 | coal + iron; iron; copper; stone; copper + tin |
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
| Artillery | 3.692 | 12 | military 1.15 | copper + tin + lumber; iron + lumber + tools; iron + lumber; iron + coal + lumber |
| Weaponry | 0 | 21 | military 2 | iron + lumber + tools or tools + lumber, each optionally with coal; lumber + stone; gems + lumber + stone |
| Jewelry | 1 | 31 | luxury 1.2 | gold, silver or copper + gems, ivory or pearls |
| Beer | 0.625 | 9 | food 1.2 | grain + lumber + tools; grain + pottery; grain + honey + lumber + tools; fruit + lumber + tools |
| Liquor | 3.231 | 14 | luxury 1 | glass + pottery + grain, sugar, beer or wine |

Value is in FMG units, before the conversion to ducats.

- **Carried over from FMG:** a good that replaces an FMG good keeps its value, transport cost, coverage and tech level. Garments became fine cloth, ceramics pottery, sails naval supplies, and arms weaponry.
- **New goods:** a new good takes three times its EU5 default price, the ratio of fine cloth to garments.
- **Tech levels:**
  - Tools and weaponry start at tech level 0, because their stone recipes need no metal.
  - Lacquerware starts at 2 (Zhou China).
  - Porcelain starts at 3.231 (Tang China), with the gunpowder-era gate.
- **Recipe gates:** a recipe can only be used once the settlement's tech level reaches both the good's gate and its own. The ages come from the tech-level scale.

  | Recipe | Gate | Age |
  |---|---:|---|
  | Copper tools | 1 | Copper Age |
  | Bronze tools (copper + tin) | 1.333 | Bronze Age |
  | Iron tools; iron weaponry without coal | 2 | Iron Age |
  | Bronze and wrought-iron artillery | 3.692 | bronze guns (15th century) |
  | Cast-iron artillery | 4.167 | Age of Discovery |
  | Coal-fired tools and weaponry and artillery | 4.5 | coke smelting (Darby, 1709): raw coal's sulphur spoils iron |
  | Books with lead type | 4 | Renaissance (Gutenberg, c. 1450) |
  | Coal-fired glass | 4.167 | Age of Discovery (English glasshouses, 1610s) |
  | Lead crystal | 4.333 | Scientific Revolution (Ravenscroft, 1676) |
  | Wood-pulp paper (lumber alone) | 5 | Industrial Revolution (Keller, 1844) |

- **Iron** is bought directly for nails and fittings in building (construction coverage 1.4), so a settlement without iron tools can still meet its construction need with iron.

The catalogue test asserts that every good has direct demand (coverage) or a recipe that consumes it.

There are two tech gates:

- **Deposits.** A placed raw good can only be worked once the province's tech level reaches the larger of the catalogue gate and the placement gate.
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

## Crafts

Each slot holds one craft: a made good the settlement exports. Slots are filled in rounds, largest settlement first, by how local a recipe's ingredients are and how few of the six nearest crafting neighbours already make the good. The full rules are in [trade profiles](trade-profiles.md#crafts).

## Map mode

Select **Economy → Crafts**. Each settlement's crafts sit in its town location, the location of its settlement cell. Only that location is coloured, by its first craft; the rest of the province and provinces with no craft are grey, and hovering shows crafts only over the town location. The dropdown shows one made good at a time, or **All**.

The province page and the other economy map modes are described in [trade profiles](trade-profiles.md#map-and-wiki).
