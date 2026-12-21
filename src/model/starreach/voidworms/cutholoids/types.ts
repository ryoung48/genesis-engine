import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type CandidateParams = {
	state: GameState
	distances: Int32Array
	surveyedOnly: boolean
}

export type SpawnParams = {
	state: GameState
	system: number
}

export type PickParams = {
	state: GameState
	options: number[]
}
