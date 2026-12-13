import { useMemo } from "react"
import { MARKET_WIKI } from "@/ui/genesis/wiki-bridge/market"
import type { MarketWikiDataInput } from "@/ui/genesis/wiki-bridge/market/types"
import type { MarketWikiData } from "@/ui/wiki/market/types"

export function useMarketWikiData(
	input: MarketWikiDataInput,
): MarketWikiData | null {
	const {
		world,
		selectedWikiMarketId,
		planetName,
		onBack,
		getProvinceName,
		onSelectMarket,
		onSelectProvince,
	} = input
	return useMemo(
		() =>
			MARKET_WIKI.describe({
				world,
				market: selectedWikiMarketId,
				planetName,
				onBack,
				getProvinceName,
				onSelectMarket,
				onSelectProvince,
			}),
		[
			world,
			selectedWikiMarketId,
			planetName,
			onBack,
			getProvinceName,
			onSelectMarket,
			onSelectProvince,
		],
	)
}
