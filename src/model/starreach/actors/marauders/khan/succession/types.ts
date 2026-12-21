import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type GroupParams = {
	state: GameState
	horde: number
	count: number
}

export type GrantParams = {
	state: GameState
	empire: number
}

export type FoundParams = {
	state: GameState
	horde: number
	personality: string
}
