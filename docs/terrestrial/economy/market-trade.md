# Market trade

## Links

Two markets are linked when any of their provinces are neighbours. Each link's distance is the great-circle distance between the two centres, measured in decimas: units of 14.92 location spacings, capped at 10. The centres are the settlement regions, or the province seeds when there is no settlement region.

## Prices and demand

Every market has a price for every good. A person's **needs** cost a fixed share of a rural point's income at the reference prices: 40% food, 10% utilities, 8% construction, 4% military and 6% luxury, 68% in all. Food takes the largest share, as in the bare-bones subsistence basket of Allen et al. (2011). The 40% is a design value, chosen so that food supply on the test seeds roughly covers need. The reference cost per unit of coverage uses value prices and the goods available at tech level 3.15. For food, utilities, construction and military it weights each good by (value / coverage)^-2.8 (`variety`), so cheap coverage dominates; for luxury it weights the luxury goods by their urban taste weights, which is how luxury need is assigned. Needs grow with productivity, with food inelastic at an elasticity of 0.3. The result is each consumer's **need units** per category.

**Affordability.** A consumer is a settlement or a rural province. Its income is its actual output, after the ingredient cap, valued at base value, minus the base-value cost of the ingredients it used. Basket costs are at base value too, in both passes. Prices show scarcity and steer the pass-2 slot choice, but never change what a consumer can afford. Valuing pass-2 income at pass-1 prices was tried first. Goods in glut sat at the price floor and wiped out most producers' income, and needs met for utilities and construction fell from about 0.6 to 0.15. Food is always demanded in full: food affordability is 1 for every consumer, because food is the subsistence floor. Its basket cost comes out of income first, and the other four categories share one factor, the smaller of 1 and the income left after food over their combined basket cost. Food goods go to food first: food need is assigned from production (and made-slot potential for beer, which has food coverage) before the ingredient loop, and a food good serves ingredient demand only from its production minus the food need assigned to it in that market. Need demand is need units times affordability, and income left over is savings. There are no wants and no investment, so savings buy nothing. A consumer that can't afford its needs leaves them unmet.

**Assigning need to goods.**
- Food, utilities, construction and military are split across goods with coverage in the category in proportion to coverage times accessible production. A cheap-first weight, (value / coverage)^-2.8 as in the need-unit reference, was tried and rejected: it pushed made goods below 0.2% of non-luxury demand, cut food needs met from 0.91 to 0.73 and doubled unsold output. A good's accessible production is the production of its own market plus that of every market within reach, each discounted by (1 + path carriage / value)^-theta. Substitution inside the category is real here: nearby grain, fuel or stone substitutes for each other.
- Luxury is per good (taste). Each luxury good has a rural and an urban weight, its end-use rate times its luxury coverage, so a market with local wine still wants spices that it can only import. Spices sum the four spice rates, and gems, ivory, pearls and silk have a weight of 0, because jewelry, weaponry and fine cloth consume them. A consumer's luxury need is split in proportion to weight over the goods produced somewhere in the world at its tech level. Settlements use urban weights and rural provinces rural weights. A share whose good has no source within reach of the market is reassigned to the market's other luxury goods by accessible coverage, so need is never left on goods that cannot arrive.

**Prices.** price = value x clamp((D / S)^k, 0.2, 5), where D is the market's demand (uncapped ingredient demand plus assigned need) and S is supply after trade (production plus imports minus exports). A good with S = 0 and D > 0 sits at the cap, one with D = 0 and S > 0 at the floor, and one with neither at its value. k = 1.5. Gregory King's law of grain prices (Davenant 1699) gives k of about 2.5 for grain: a harvest defect of 1/10 raised the price by 3/10, so k = ln 1.3 / ln(1/0.9) = 2.49. k is the inverse of the price elasticity of demand, so 2.5 means an elasticity of 0.4, which fits a staple people buy at almost any price. Goods with close substitutes are nearer unit elasticity, k = 1. One rule covers every good, so k = 1.5 sits between the two. The floor 0.2 is 1 / 5, so the bounds are symmetric: a glut lowers a price as far as an equal shortage raises it. With k = 1.5, both bounds are reached at a ratio of about 2.9. There is no price level: with no iteration, nothing leaks that would need an anchor.

Each pass runs the same steps. Slots are filled (see [Manufactures](manufactures.md#workers)); an ingredient loop caps each made good by its delivered ingredients and routes it to markets short of it; need is assigned and priced; need is routed on what is left; prices are set. Pass 2 adjusts the pass-1 slots by pass-1 glut and shortfall and repeats the steps. There is no third pass.

## Flows

Distances are all-pairs shortest paths over the market links, by Dijkstra from each market. A good's path carriage is its carriage cost times the path's decimas. A source may serve a sink only while path carriage is at most 4 x value, because prices are clamped at 5 x value, so a delivery costing more than that could never be paid for.

Each good is allocated in two steps per pass. Step 1 routes ingredients: net is production minus consumers' potential ingredient demand. Step 2 routes needs on the residual after step 1: production plus step-1 imports minus step-1 exports minus used ingredients minus assigned need. Sources are markets with net above zero and sinks those below zero. The allocation is a doubly constrained gravity model after Wilson (1970), balanced as in Furness (1965), run in residual rounds:

1. Weights are surplus x deficit x (1 + path carriage / value)^-theta for reachable pairs.
2. They are scaled so the total equals the smaller of total surplus and total deficit.
3. Each row is capped at its surplus and then each column at its deficit.
4. The shipments are booked and subtracted, and the rounds repeat up to 8 times, stopping early when no reachable pair has both surplus and deficit left.

theta = 1 is a calibration, motivated by the mean distance elasticity of about 0.9 in Disdier and Head (2008); there it is on kilometres, here on (1 + cost / value), which is flatter for short routes. The 8 rounds are checked by the headroom left after the last round (see Stats).

Every shipment is added to each link on its shortest path, signed by direction, so intermediate markets carry transit trade in `flow`. Every nonzero origin-to-destination amount, summed over rounds and both steps, is also stored as one route record (`routeOrigin`, `routeDestination`, `routeGood`, `routeAmount`, `routeHops`). A market's imports and exports are the sums over its route records, so world exports equal world imports by construction.

## Income and settlement trade

Settlements and rural provinces earn the base value of everything they produce; a settlement's income is that minus the ingredients its workshops use. Savings are income not spent on needs, and are never negative.

A settlement's net position in a good is its production minus its ingredient use and assigned need. Each settlement takes a share of its market's exports in proportion to its own net surplus and of its imports in proportion to its net deficit. A province's trade rows list those shares together with the partner markets.

## Trade balance

Each market stores `exportValue`, `importValue` and `tradeBalance`, which is (exports − imports) ÷ (exports + imports). Every link flow is valued once, at the exporter's price, for both the exporting and the importing market. World exports therefore equal world imports. Valuing imports at the importer's price instead, which is higher by the transport margin, made the world look like it imported 22% more than it exported and put the typical market at −0.10. With one price the median market reads between 0 and +0.02, and the p10 to p90 range is about −0.23 to +0.20 on seed 14963991 and −0.29 to +0.29 on seed 777.

## Trade flows map

The Economy > Trade flows map mode draws trade as lines between market centres, over the Markets colouring dimmed to 50%. A Routes/Links toggle chooses what a line is.

- **Routes** (the default) draws one great-circle arc per origin-destination pair, so a long route is one arc instead of a chain of link segments. Its value is the sum of the pair's route amounts times the origin's price, and the line's colour is the good with the largest value.
- **Links** draws one line per pair of linked markets from the link flows, valued at the exporter's price and netted per pair.

Lines are raised above the surface and bulge more the longer they are. The arrowhead sits near the importing end. Width grows with the square root of the line's value relative to the largest, in four steps from 1.5 to 6 px. Lines under 5% of the largest value are dropped, because at 2% a typical world still showed about 190 lines and the map was unreadable. A good selector limits the map to one good. Hovering a province shows its market and its top three exports and imports; clicking opens the Market page.

## Stats

`src/test/economy/manufactures.smoke.test.ts` generates seeds 14963991 and 777, rebuilds each economy, and writes `stats/manufactures/<seed>.json`. It asserts zero violations of the checks below and reports the metrics.

- Production: every slot's recipe has every ingredient reachable, ingredient use never exceeds local production plus imports, slot output never exceeds potential times the minimum input fill, and two builds give identical arrays.
- Adjustment: a replay of the pass-2 adjustment from the stored pass-1 slots, prices, `unsold`, `unmet` and export demand reproduces the slots, released potential stays within glut, and added potential stays within shortfall plus one slot.
- Affordability: need demand never exceeds need units, spending never exceeds income, and food affordability is at least the others'.
- Trade: world exports equal world imports, route sums by origin and destination equal each market's exports and imports, every route is within reach, hop counts match shortest paths, and trade balance matches export and import values.
- Prices stay in [0.2, 5] x value and match the formula on a sample; needs met stay in [0, 1] or NaN; no luxury need is assigned to a good with no source in reach.

The metrics are: need satisfaction by category and food p10 / p50 / p90; the unsold share of output value; median trade share of production; median price / value; trade value by hop count per category; the allocation headroom left after the last round as a share of shipped value; the empty-slot share by tier and the made-good diversity in each pass; the made output share; artillery slot counts; the share of markets with local and imported luxury; and `stageMs`.
