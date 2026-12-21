import type { GameState } from "@/model/starreach/state/types"

export type BodyParams = {
	state: GameState
	body: number
}

export type SystemParams = {
	state: GameState
	system: number
}

export type EmpireParams = {
	state: GameState
	empire: number
}

export type FoundParams = {
	state: GameState
	empire: number
	body: number
}

export type ReconcileParams = {
	state: GameState
}
