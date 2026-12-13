# Economy

Generated worlds get one economy pass after roads are built. It divides state-held land into [markets](../population/market-regions.md), links neighbouring markets, and runs a fixed two-pass calculation: settlements produce, goods are routed between markets, markets set prices, workshops re-pick what they make once at those prices, goods are routed and priced again, and needs met are read off the result. Nothing iterates to convergence.

- [Manufactures](manufactures.md): the goods catalogue, settlement tiers and slots, how workers choose goods, and the Manufactures map mode
- [Market trade](market-trade.md): links, prices, flows, demand and the stats used to judge the trade network

Earth imports have no economy pass.
