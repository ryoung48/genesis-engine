import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { GameState } from "@/model/starreach/state/types"

export type ContextRef = {
	state: GameState
	empire: number
	base: EmpireContext
}

export type RankRef = {
	state: GameState
	empire: number
}

export type BreachRef = {
	state: GameState
	empire: number
	base: EmpireContext
}
