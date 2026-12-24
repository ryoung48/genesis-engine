# Market regions

In detailed history and in generated worlds, state-held land is divided into markets, each built around an urban center on a roughly kingdom-sized scale. Markets cross title and realm boundaries but don't spread into stateless land.

## Centers and territory

A province needs at least 1,000 urban residents to be an urban center. A smaller town never founds a market. Founders are chosen from the largest urban population to the smallest; the lower province ID wins a tie. A founder takes as its core the nearest 30 provinces, itself included, counted in steps between neighboring provinces. A smaller urban center inside a core is absorbed and founds no market of its own. Every other urban center founds a market, even inside the wider territory another market ends up with.

The core is set well above the [de jure kingdom](../../../src/model/society/dejure/index.ts) target of 16 provinces, so that more nearby centers are absorbed and markets come out larger. All markets then grow outward together from their founders, one neighbor step at a time, so each province joins the market with the nearest founder. The larger founder wins an equal distance. Cores only decide which centers are absorbed; they don't fix a market's final territory.

Once territory is settled, each market's center is its province with the most urban residents; the lower province ID wins a tie. This is usually the founder. It differs when a larger town, absorbed by one core, ends up closer to a smaller founder: that town then becomes the center of the smaller founder's market.

The core size is not a limit on market size. A market is smaller where centers crowd together or state-held land runs out, and larger where urban centers are sparse. Every urban center belongs to a market, including a lone center on a small island. Cores and growth only pass between neighboring state-held provinces, so they don't cross water, desolate land or stateless land. Stateless provinces, desolate provinces and connected state-held land with no urban center are unserved. The one exception keeps every center served: an urban center on stateless land has a market of its own province only.

## History

Each detailed-history frame rebuilds markets from state ownership at its selected date and the latest recorded census. Boundaries move when land gains or loses a state, and centers move when a census changes which urban centers are largest. Generated worlds also build markets once, from start-date ownership. Markets are the nodes of the [trade map](../economy/trade-nodes.md). Centers above the size bar are the only ends of [major roads](../mechanics/road-network.md#state-and-membership), which are rebuilt every ten years. They are the areas cities draw materials from, and an ore can be mined once any province of the market has the tech level for it; see [trade goods](../economy/goods.md#how-a-location-gets-its-good). Earth imports and fast-history frames have no market assignment.

## Map and wiki

Select **Economy → Markets** on the map or globe. Each market has one color. With **Labels** enabled, the map shows the center's settlement name. Hovering any province in the market shows one line naming its market after the center. Clicking a province opens its province page, whose market chip opens the center's page. The planet wiki’s **Social** section shows the market count at the selected date. Map exports include the market colors and visible center labels.
