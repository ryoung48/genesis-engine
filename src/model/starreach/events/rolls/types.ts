import type { GameState } from "@/model/starreach/state/types"

export type RollKeyParams = {
	state: GameState
	key: string
}

export type DiceParams = {
	state: GameState
	key: string
	min: number
	max: number
}
