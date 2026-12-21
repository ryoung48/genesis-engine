import type { GameState } from "@/model/starreach/state/types"
import type { WarGoalKind } from "@/model/starreach/tables/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type NomadPick = {
	target: number
	goal: WarGoalKind
}

export type ObjectivesParams = {
	state: GameState
	enemies: readonly number[]
}
