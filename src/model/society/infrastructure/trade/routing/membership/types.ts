import type { RouteState } from "@/model/society/infrastructure/trade/routing/types"
export interface MembershipParams {
	state: RouteState
	urbanPopulation: Float32Array
	// Center province of each province's market, -1 for none.
	markets: Int32Array
	// [JUSTIFICATION] Fixtures and worlds without a techLevel field keep every eligible settlement.
	techLevel?: Float32Array
}

export interface MarketCenterParams {
	state: RouteState
	province: number
	was: number
}

export interface SpacingKmParams {
	tier: number
	techLevel: number
}

export interface SpacedTierParams {
	state: RouteState
	// [JUSTIFICATION] Fixtures and worlds without a techLevel field keep every eligible settlement.
	techLevel: Float32Array | undefined
	tier: number
	eligible: Uint8Array
	// [JUSTIFICATION] Only the minor tier takes in every major and large settlement first.
	priority: Uint8Array | null
	population: Float32Array
}
export interface MembershipChanges {
	land: Set<number>
	sea: Set<number>
	count: number
}
