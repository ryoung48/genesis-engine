import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type SlotRef = {
	state: GameState
	clan: number
	slot: number
}

export type HireParams = {
	state: GameState
	empire: number
	clan: number
	slot: number
}

export type IndexParams = {
	state: GameState
	index: number
}
