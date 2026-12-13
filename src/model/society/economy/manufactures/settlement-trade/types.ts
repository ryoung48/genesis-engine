import type { Manufactures } from "@/model/society/economy/manufactures/types"
import type { ProvinceLocationIndex } from "@/model/society/economy/production/types"

export interface SettlementTradeParams {
	manufactures: Manufactures
	province: number
	locationIndex: ProvinceLocationIndex
}

export interface ProvinceNets {
	urbanProduced: Float64Array
	urbanConsumed: Float64Array
	ruralProduced: Float64Array
	ruralConsumed: Float64Array
}

export interface MarketNets {
	sellers: Float64Array
	buyers: Float64Array
}

export interface SettlementTradeRow {
	good: number
	produced: number
	consumed: number
	net: number
	exported: number
	exportPartner: number
	imported: number
	importPartner: number
}

export interface PartnerParams {
	manufactures: Manufactures
	market: number
	good: number
	outward: boolean
}
