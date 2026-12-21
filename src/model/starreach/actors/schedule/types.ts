import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type ChanceParams = {
	meanMonths: number
}

export type RollParams = StateRef & {
	chance: number
}
