import type { HistoryState } from "@/model/history/sim/engine/state/types"

export interface CreateDiseaseFixtureParams {
	count: number
	seed: number
}

export interface IntroduceDiseaseParams {
	state: HistoryState
	disease: number
	tier: number
	origin: number
}

export interface SpreadRollParams {
	state: HistoryState
	random: number
}

export interface TickFixtureParams {
	state: HistoryState
}

export interface SimulateYearsParams {
	state: HistoryState
	years: number
}
