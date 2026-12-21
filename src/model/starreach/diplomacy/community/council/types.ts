import type { GameState } from "@/model/starreach/state/types"

export type CouncilRef = {
	state: GameState
}

export type SeatRef = {
	state: GameState
	empire: number
}

export type SeizeRef = {
	state: GameState
	winner: number
	loser: number
}
