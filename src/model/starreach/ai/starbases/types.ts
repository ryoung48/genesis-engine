import type { GameState } from "@/model/starreach/state/types"
import type { StarbaseCommand } from "@/model/starreach/starbases/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type CostParams = {
	state: GameState
	command: StarbaseCommand
}

export type SystemsParams = EmpireParams & {
	systems: readonly number[]
}
