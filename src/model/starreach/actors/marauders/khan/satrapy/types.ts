import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type SubmitParams = {
	state: GameState
	empire: number
}

export type FactorParams = {
	state: GameState
	empire: number
	lost: number
}
