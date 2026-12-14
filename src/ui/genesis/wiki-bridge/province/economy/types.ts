import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type ProvinceEconomyHoverMode = "manufactures" | "trade"

export interface ProvinceEconomyParams {
	world: SerializedGenesisWorld | null
	province: number | null
}

export interface ProvinceEconomyDescribeParams extends ProvinceEconomyParams {
	getProvinceName: (province: number) => string
	onSelectProvince: (province: number) => void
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

export interface ProvinceTradeGood {
	good: number
	partners: number[]
	inMarket: boolean
	note: string
}

export interface ProvinceEconomy {
	tier: number
	marketCenter: number
	exports: ProvinceTradeGood[]
	imports: ProvinceTradeGood[]
	crafts: ProvinceTradeGood[]
	industries: ProvinceTradeGood[]
}

export type TradeDirection = "export" | "import" | "industry"

export interface PartnerNamesParams {
	good: ProvinceTradeGood
	getProvinceName: (province: number) => string
}

export interface GoodChipParams extends PartnerNamesParams {
	direction: TradeDirection
}
