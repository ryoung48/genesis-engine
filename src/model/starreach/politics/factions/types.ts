import type { Leader } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"
import type { FactionRow } from "@/model/starreach/tables/types"

export type FactionRecord = {
	id: string
	ethic: string
	pops: number
	support: number
	share: number
	approval: number
	leader: number
}

export type EmpireFactions = {
	list: FactionRecord[]
	promoted: string[]
	suppressed: string[]
	grace: Record<string, number>
	created: number
}

export type FormedFactions = {
	viable: FactionRecord[]
	marginal: FactionRecord[]
}

export type MeetsParams = {
	held: number
	total: number
}

export type ReconcileParams = EmpireRef & {
	formed: FormedFactions
}

export type PromoteFactionCommand = {
	kind: "promote-faction"
	empire: number
	faction: string
}

export type SuppressFactionCommand = {
	kind: "suppress-faction"
	empire: number
	faction: string
}

export type CancelPromoteCommand = {
	kind: "cancel-promote"
	empire: number
	faction: string
}

export type CancelSuppressCommand = {
	kind: "cancel-suppress"
	empire: number
	faction: string
}

export type FactionCommand = PromoteFactionCommand | SuppressFactionCommand | CancelPromoteCommand | CancelSuppressCommand

export type FactionRejection =
	| "invalid-empire"
	| "unknown-faction"
	| "faction-absent"
	| "already-promoted"
	| "already-suppressed"
	| "ethic-promoted"
	| "not-promoted"
	| "not-suppressed"
	| "no-unity"

export type FactionResult = { accepted: true } | { accepted: false; reason: FactionRejection }

export type FactionParams = {
	state: GameState
	command: FactionCommand
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type FactionRef = EmpireRef & {
	faction: string
}

export type RowRef = EmpireRef & {
	row: FactionRow
}

export type AttractionWeightParams = {
	state: GameState
	empire: number
	row: FactionRow
}

export type SharesParams = {
	state: GameState
	empire: number
	rows: FactionRow[]
}

export type SharedRow = {
	row: FactionRow
	share: number
}

export type PickLeaderParams = {
	state: GameState
	empire: number
	row: FactionRow
	taken: number[]
}

export type KeepLeaderParams = PickLeaderParams & {
	previous: number
}

export type EligibleParams = {
	leader: Leader
	ethic: string
	taken: number[]
}

export type OutputParams = {
	state: GameState
	empire: number
	list: FactionRecord[]
}
