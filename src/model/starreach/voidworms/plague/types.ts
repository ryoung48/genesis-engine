import type { Situation } from "@/model/starreach/situations/types"
import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type KilledParams = {
	state: GameState
	system: number
	stage: number
}

export type StageEntryParams = {
	state: GameState
	situation: Situation
}

export type CreditParams = {
	state: GameState
	empire: number
	amount: number
}
