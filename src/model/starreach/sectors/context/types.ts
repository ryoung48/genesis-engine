import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type ContextParams = {
	state: GameState
	colony: Colony
}

export type EmpireParams = {
	state: GameState
	empire: number
}
