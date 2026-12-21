import type { GameState } from "@/model/starreach/state/types"

export type LaneParams = {
	state: GameState
	a: number
	b: number
}

export type RebuildParams = {
	state: GameState
	lanes: Int32Array
}

export type CutParams = LaneParams

export type CrossParams = {
	from: number
	to: number
	a: number
	b: number
}

export type StateRef = {
	state: GameState
}
