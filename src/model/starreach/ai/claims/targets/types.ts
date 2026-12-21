import type { GameState } from "@/model/starreach/state/types"

export type ReachParams = {
	state: GameState
	empire: number
	target: number
}

export type AnyReachParams = {
	state: GameState
	empire: number
}
