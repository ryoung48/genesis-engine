import type { GameState } from "@/model/starreach/state/types"
import type { WarGoalKind } from "@/model/starreach/tables/types"

export type ReleaseParams = {
	state: GameState
	lead: number
	goal: WarGoalKind
	systems: number[]
}

export type SettleParams = {
	state: GameState
	lead: number
	goal: WarGoalKind
	empire: number
}

export type SeatParams = {
	state: GameState
	victim: number
	systems: number[]
}
