import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type SystemRef = {
	state: GameState
	system: number
}
