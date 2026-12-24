import type { RouteState } from "@/model/society/infrastructure/trade/routing/types"

export interface RouteFixtureParams {
	sea: boolean
	landCount: number
}

export interface FixtureAdvanceParams {
	state: RouteState
	urbanPopulation: Float32Array
	// [JUSTIFICATION] Only tests of the open-water limit set the level.
	leaderLevel?: number
	// [JUSTIFICATION] Only tests of the market rule leave a town without a market.
	markets?: Int32Array
}
