import type { GameState } from "@/model/starreach/state/types"

export type HistoryMeasure =
	| "economy"
	| "tech"
	| "fleet"
	| "pops"
	| "colonies"
	| "systems"
	| "stability"
	| "energy"
	| "minerals"
	| "food"
	| "consumer-goods"
	| "alloys"
	| "unity"
	| "influence"

export type HistoryEventKind =
	| "colony-founded"
	| "colony-taken"
	| "ruler-changed"
	| "federation-formed"
	| "federation-dissolved"
	| "pact-formed"
	| "pact-ended"
	| "megastructure-built"

export type HistoryEvent = {
	day: number
	kind: HistoryEventKind
	empire: number
	other: number
	ref: number
	detail: string
}

export type WatchedFederation = {
	id: number
	president: number
}

export type HistoryWatch = {
	colonyOwner: number[]
	ruler: number[]
	federations: WatchedFederation[]
	pacts: string[]
	structures: number[]
}

export type HistoryState = {
	firstYear: number
	series: Record<HistoryMeasure, number[][]>
	events: HistoryEvent[]
	watch: HistoryWatch
}

export type HistoryRef = {
	state: GameState
}

export type SeriesParams = {
	state: GameState
	measure: HistoryMeasure | "score"
}

export type Series = {
	measure: HistoryMeasure | "score"
	firstYear: number
	years: number
	empires: number
	ids: number[]
	samples: Float64Array
}

export type EmitParams = {
	state: GameState
	kind: HistoryEventKind
	empire: number
	other: number
	ref: number
	detail: string
}

export type PactEnds = {
	kind: string
	from: number
	to: number
}
