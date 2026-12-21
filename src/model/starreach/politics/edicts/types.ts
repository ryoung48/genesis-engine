import type { GameState } from "@/model/starreach/state/types"
import type { EdictRow } from "@/model/starreach/tables/types"

export type EmpireEdicts = {
	active: string[]
}

export type EnactEdictCommand = {
	kind: "enact-edict"
	empire: number
	edict: string
}

export type RevokeEdictCommand = {
	kind: "revoke-edict"
	empire: number
	edict: string
}

export type EdictCommand = EnactEdictCommand | RevokeEdictCommand

export type EdictRejection =
	| "invalid-empire"
	| "unknown-edict"
	| "edict-active"
	| "edict-not-active"
	| "edict-unavailable"
	| "edict-not-allowed"
	| "unaffordable"

export type EdictResult = { accepted: true } | { accepted: false; reason: EdictRejection }

export type EdictParams = {
	state: GameState
	command: EdictCommand
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type RowRef = EmpireRef & {
	row: EdictRow
}

export type AmountsParams = RowRef & {
	amounts: Record<string, number>
	modifier: "edict-cost" | "edict-upkeep"
}

export type UnpaidParams = {
	state: GameState
	empire: number
	resource: string
}
