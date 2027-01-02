import type { HistoryState } from "@/model/history/sim/engine/state/types"
import type { SharedRng } from "@/model/shared/random/rng"

export type DilemmaId =
	| "insult"
	| "envoys"
	| "merchants"
	| "feast"
	| "harvest"
	| "plot"
	| "border"
	| "hunt"
	| "scholar"

export interface Dilemma {
	id: DilemmaId
	// The neighbor it concerns.
	other: number
}

export interface DilemmaEffect {
	// Shares of a year's revenue, gained or lost.
	treasury: number
	// Steps of attitude with the neighbor, up or down.
	attitude: number
	// Chance that one of the player's great vassals rises.
	revolt: number
}

export interface DilemmaChoice extends DilemmaEffect {
	label: string
}

export interface DilemmaCard {
	id: DilemmaId
	title: string
	text: string
	choices: DilemmaChoice[]
}

export interface DrawDilemmaParams {
	state: HistoryState
	rng: SharedRng
}

export interface AnswerDilemmaParams {
	state: HistoryState
	choice: number
	rng: SharedRng
}
