import type { RouteState } from "@/model/society/infrastructure/trade/routing/types"
export interface MembershipParams {
	state: RouteState
	urbanPopulation: Float32Array
	// [JUSTIFICATION] Fixtures and worlds without a knowledge field keep every eligible settlement.
	knowledge?: Float32Array
}

export interface SpacingKmParams {
	tier: number
	knowledge: number
}

export interface SpacedTierParams {
	state: RouteState
	// [JUSTIFICATION] Fixtures and worlds without a knowledge field keep every eligible settlement.
	knowledge: Float32Array | undefined
	tier: number
	eligible: Uint8Array
	// [JUSTIFICATION] Only the minor tier ranks the already-selected major settlements first.
	priority: Uint8Array | null
	population: Float32Array
}
export interface MembershipChanges {
	land: Set<number>
	sea: Set<number>
	count: number
}
