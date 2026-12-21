import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type FreeParams = {
	state: GameState
	minJumps: number
	taken: readonly number[]
	minSqDistance: number
}

export type PickParams = FreeParams & {
	needsWorld: boolean
}
