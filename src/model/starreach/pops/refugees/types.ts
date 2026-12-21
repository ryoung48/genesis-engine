import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type PendingRefugees = {
	empire: number
	system: number
	species: number
	ethic: string
	count: number
}

export type RefugeeFlow = {
	day: number
	from: number
	to: number
	species: number
	count: number
}

export type RefugeesState = {
	pending: PendingRefugees[]
	flows: RefugeeFlow[]
}

export type AcceptParams = {
	state: GameState
	to: number
	species: number
}

export type SettleParams = {
	state: GameState
	batch: PendingRefugees
}

export type AttractionParams = {
	state: GameState
	empire: number
}

export type Candidate = {
	colony: Colony
	score: number
}

export type ArriveParams = SettleParams & {
	colony: Colony
	count: number
}

export type DestinationRef = {
	state: GameState
	batch: PendingRefugees
	system: number
}

export type ColonyRef = {
	state: GameState
	colony: Colony
}
