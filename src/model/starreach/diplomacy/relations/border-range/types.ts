import type { GameState } from "@/model/starreach/state/types"

export type RangeRef = {
	state: GameState
}

export type SourceRef = {
	state: GameState
	empire: number
	owned: number[]
}

export type LaneRef = {
	state: GameState
}
