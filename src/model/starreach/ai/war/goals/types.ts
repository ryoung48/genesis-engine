import type { GameState } from "@/model/starreach/state/types"
import type { WarGoalKind } from "@/model/starreach/tables/types"

export type PickRef = {
	state: GameState
	empire: number
	target: number
	fallback: WarGoalKind
}

export type Candidate = {
	goal: WarGoalKind
	weight: number
}
