import type { Manufactures } from "@/model/society/economy/manufactures/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type ProvinceEconomyHoverMode =
	| "manufactures"
	| "tradeBalance"
	| "needsMet"

export interface ProvinceEconomyParams {
	world: SerializedGenesisWorld | null
	province: number | null
}

export interface ProvinceEconomyDescribeParams extends ProvinceEconomyParams {
	getProvinceName: (province: number) => string
	onSelectMarket: (market: number) => void
}

export interface ProvinceEconomyHoverParams extends ProvinceEconomyParams {
	mode: ProvinceEconomyHoverMode
	getProvinceName: (province: number) => string
}

export interface ProvinceEconomyHoverLine {
	label: string
	value: string
	color: string | null
}

export interface ProvinceGoodAmount {
	good: number
	amount: number
	value: number
}

export interface ProvinceNeedShare {
	category: string
	share: number
}

export interface ProvinceNeeds {
	overall: number | null
	categories: ProvinceNeedShare[]
}

export interface GoodChipParams {
	good: number
	price: number
}

export interface ProvinceEconomy {
	market: number
	prices: ArrayLike<number>
	marketCenter: number
	tier: number
	income: number
	savings: number
	needs: ProvinceNeeds
	makes: ProvinceGoodAmount[]
	sells: ProvinceGoodAmount[]
	buys: ProvinceGoodAmount[]
}

export interface ProvinceNeedsParams {
	manufactures: Manufactures
	province: number
}

export interface TopGoodsParams {
	entries: ProvinceGoodAmount[]
	limit: number
}

export interface ProvinceLocationsLookupParams {
	world: SerializedGenesisWorld
	manufactures: Manufactures
}
