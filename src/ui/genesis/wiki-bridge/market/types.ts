import type { Manufactures } from "@/model/society/economy/manufactures/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface MarketWikiLinks {
	getProvinceName: (province: number) => string
	onSelectMarket: (market: number) => void
	onSelectProvince: (province: number) => void
}

export interface MarketContextParams extends MarketWikiLinks {
	world: SerializedGenesisWorld | null
}

export interface DescribeMarketParams extends MarketContextParams {
	market: number | null
	planetName: string
	onBack: () => void
}

export interface MarketData {
	world: SerializedGenesisWorld
	manufactures: Manufactures
	getProvinceName: (province: number) => string
}

export interface MarketContext extends MarketData, MarketWikiLinks {}

export interface MarketDataIndexParams {
	context: MarketData
	index: number
}

export interface TopTradeGoodsParams extends MarketNeedsParams {
	outward: boolean
	limit: number
}

export interface MarketTradeTableParams extends MarketIndexParams {
	outward: boolean
}

export interface MarketNeedsParams {
	manufactures: Manufactures
	market: number
}

export interface NeedShareParams extends MarketNeedsParams {
	category: number
}

export interface MarketIndexParams {
	context: MarketContext
	index: number
}

export interface MarketHoverParams {
	world: SerializedGenesisWorld | null
	province: number | null
	getProvinceName: (province: number) => string
}

export interface MarketHoverLine {
	label: string
	value: string
	color: string | null
}

export interface MarketWikiDataInput extends MarketContextParams {
	selectedWikiMarketId: number | null
	planetName: string
	onBack: () => void
}

export interface WikiValueCellParams {
	text: string
	sortValue: number | string
}
