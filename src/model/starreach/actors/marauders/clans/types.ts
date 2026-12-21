import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type ClanRef = {
	state: GameState
	clan: number
}

export type ContactParams = {
	state: GameState
	clan: number
	other: number
}
