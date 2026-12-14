# Trade profiles

Each settlement gets a short list of what it exports and what it imports, and from whom. The lists are built once, from start-date state ownership, by fixed rules in a fixed order. There are no prices, quantities or iterations; the aim is a distinct, plausible identity for every settlement, not a balanced trade account.

The stage runs after roads, in `src/model/society/economy/trade-profile/`. Earth imports have no trade profiles.

## Order of the rules

1. Flag the settlements that import food.
2. List each province's raw goods; the non-local ones are its raw exports.
3. Divide state land into [markets](../population/market-regions.md) and build the supply graph.
4. Fill each town's craft slots, one round per slot index.
5. Add each settlement's imports: food, needs, luxury and ingredients.
6. Record each import's partner and invert the partners into buyer lists.

A settlement is a state-held province with urban residents. Its tier and slot count come from [settlements and slots](manufactures.md#settlements-and-slots).

## Food importers

A settlement imports food when its urban share of its hinterland is above 0.15. The hinterland is the province itself plus every adjacent non-desolate province with no urban residents. Bairoch (1988) puts the urban share a pre-industrial agricultural surplus can feed at about 10–15%, so the flag sits at the top of that range.

## Local goods

Stone, sand, clay, masonry and pottery are flagged `local` in the catalogue. They are cheap and bulky: dug or made where they are used, not carried between provinces. A local good is used only in the province that has it, from its own deposit (the same deposit and tech rules as any raw good) or its own craft. It is never exported or imported, and the supply searches skip it: its source is own if the province has it and none otherwise. A recipe that needs a local good is therefore possible only in a province that has it, and the good is never an import for need, luxury, food or ingredient reasons.

A settlement's crafts of local goods are its **industries**.

## Raw exports

A state-held province has every placed raw good of its locations whose deposit tech level it has reached, and exports each one that is not local. Local deposits still count as its own supply, for its crafts and needs, but are not listed as exports. The list is ordered by the largest location holding each good, then by good index. A food importer does not export **staple foods**: raw goods with food coverage and no luxury coverage. Its own grain feeds its own town.

## Sourcing

A settlement looks for a good in this order:

1. **Own:** it exports the good itself.
2. **Market:** the nearest province in its own market that exports it, at any distance inside the market. This lets a large town draw raw materials from across its market.
3. **Outside:** the nearest exporter anywhere, within the good's reach.

An outside partner that turns out to be in the same market is labelled a market source. Equal distances go to the lower province id. A good with no source is not imported.

### Supply graph

Nodes are provinces. Two adjacent state-held provinces are linked by the great-circle distance between their anchors, which are the settlement region or, when there is none, the province seed. Every road [route](../mechanics/road-network.md) between two state-held provinces adds a link as long as its path. When two links join the same pair, the shorter one is kept. Searches never cross desolate or stateless land except along roads.

Distances are in **decimas**: 14.92 location spacings, where a location spacing is the square root of the located, non-desolate land area per location. The decima is the market-link unit of the earlier economy, kept so that reach values stay comparable.

### Reach and weight

A good's reach outside its market is 4 × value / transport cost decimas. Beyond that, transport costs more than four times the good's value. Inside the market there is no reach limit.

A source at distance d has weight 1 / (1 + transport cost × d / value): 1 for the settlement's own exports, and falling with transport cost relative to value. This is the distance decay of Disdier and Head (2008)'s gravity estimates, with an elasticity of 1 on transport cost instead of kilometres. Weights rank candidate goods and recipes; they never become amounts.

For every good the stage keeps two multi-source shortest-path searches over the graph: one limited to each market, and one across the whole graph capped at the good's reach. When a craft adds a new exporter, both searches are extended from that exporter only. Adding a source only ever shortens distances, so the result equals a full re-run.

## Crafts

Towns and larger settlements fill their slots in rounds. Round s fills slot s of every settlement that has that many slots, largest urban population first. In each round a settlement picks one made good it does not already make:

- the good's minimum tech level and every gate of the chosen recipe are at or below the province's tech level;
- naval supplies need a coastal province;
- every ingredient of the recipe has a source (own, market or outside).

A candidate's **locality** is the product of its ingredients' source weights, taking the recipe with the highest locality. Its score is locality × 0.5^k, where k is the number of the settlement's six nearest crafting neighbours that already make the good, counting earlier picks in the same round. The neighbours are the six nearest towns or larger by supply-graph distance: each centre of a central-place lattice has six neighbours of the same order (Christaller 1933). The factor 0.5 is a design value: neighbours specialise without a common craft being banned. Ties go to the recipe with more of the settlement's own ingredients, then to the higher-value good, then to the lower good index.

After each round, every good that gained an exporter has its searches extended, so a town's tools can supply a neighbour's furniture in the next round.

A settlement exports its non-local crafts, listed before its raw exports. Its local crafts are industries: they count as its own supply but are not exports, and take slots with the same scoring and neighbour penalty as other crafts.

## Imports

Imports are chosen after all crafts. A settlement never imports a good it exports and never imports the same good twice.

- **Food:** a food importer takes one staple food, choosing between grain and legumes by the higher source weight (grain wins a tie). If neither has a source, it takes the staple food with the highest weight. A cereal plus a pulse is the bare-bones basket of Allen et al. (2011).
- **Needs:** for each of utilities, construction and military, a settlement that neither exports nor already imports a good covering the category (at its tech level) imports the covering good with the highest weight × coverage.
- **Luxury:** a village takes none, a town one, a city two and a metropolis three. Candidates are goods with an urban taste weight, at the settlement's tech level, that it neither exports nor imports. They are ranked by urban taste × source weight.
- **Ingredients:** every ingredient of every craft recipe that the settlement does not have itself. A local ingredient is never imported, because only a province that has it can pick the recipe.

Each import records its reason, its partner province, its scope (market or outside) and the distance in decimas.

## Partners

Every import partner exports the good. Each export carries the list of settlements that import it from this province, built by inverting the import partners. The stored arrays are flat offset lists (`TradeProfiles` in `trade-profile/types.ts`): per province, its crafts in slot order (`craftOffset`, `craftGood`; decoded by `TRADE_PROFILE.crafts`), its exports with their source (raw or craft) and buyers, and its imports with reason, partner, scope and decimas.

## Map and wiki

- **Economy → Crafts** colours each settlement's town location by its first craft (slot 0, local crafts included). The dropdown limits the map to one made good. Hovering a town location lists all its crafts.
- **Economy → Trade flows** draws one arc per exporter-to-importer province pair over the dimmed Markets colouring, coloured by the highest-value good on the arc. The dropdown limits arcs to one good. Hovering a province shows its settlement tier, exports, imports and market.
- **Economy → Markets** colours provinces by market.
- Clicking a province in any economy mode opens its province page. The **Economy** section shows the settlement tier and a market chip that opens the market centre's page, then up to three lines. **Exports** shows each good with an arrow to its first two buyers; **Imports** shows each good with an arrow from its partner; **Industries** lists the local crafts and appears only when there are any. An industry's tooltip says it is made for local use. A chip's tooltip says whether the good is crafted or raw, or why it is imported (food, need, luxury or craft input), lists every partner, and notes a same-market partner.

## Stats

`src/test/economy/trade-profile.smoke.test.ts` generates seeds 14963991 and 777 with the default world parameters and writes `stats/trade-profile/<seed>.json`. It asserts that two builds are identical, that the stage takes under 300 ms, and that none of these checks is violated:

- the food flag matches the 0.15 rule;
- raw exports match the deposit rule and order, skipping local goods; stateless provinces export nothing, and food importers export no staple;
- outside imports are within reach;
- markets equal `MARKETS.assign`, and a good exported anywhere in the importer's market comes from that market;
- crafts (all slots, local included) stay within slot counts, never repeat, and each has a gated recipe whose ingredients are exported, imported, crafted by the settlement or among its own raw deposits;
- no local good is ever exported or imported (`localTraded`);
- food imports follow the food rule, with grain or legumes whenever either has a source;
- no need category is left uncovered when a covering good has a source;
- luxury imports stay within the tier count, with taste and tech level;
- every partner exports the good, buyer lists invert the partners, and there are no duplicate imports or imports of the settlement's own exports.

The file also records craft counts per good and the industry share of filled slots (13% and 12%). On the two seeds made goods are 42% and 35% of export entries. 77% of ingredient imports come from the importer's own market. The stage takes 250–365 ms in the pipeline, varying with machine load, and about 190 ms once the code is warm.
