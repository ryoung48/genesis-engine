import type { EmpireStock } from "@/model/starreach/economy/types"
import type { MarketResource } from "@/model/starreach/market/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type Want = {
	resource: MarketResource
	amount: number
}

export type FitParams = EmpireParams & Want

export type HoldingParams = {
	stock: EmpireStock
	resource: MarketResource
}

export type HoldingResourceParams = EmpireParams & {
	resource: MarketResource
}

export type SurplusParams = EmpireParams & {
	bought: ReadonlySet<string>
	poor: boolean
}
