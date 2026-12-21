import type { GameState } from "@/model/starreach/state/types"
import type { WarGoalKind } from "@/model/starreach/tables/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type TargetParams = EmpireParams & {
	target: number
}

export type Preparation = {
	total: WarGoalKind | undefined
	target: number
	nomad: WarGoalKind | undefined
}
