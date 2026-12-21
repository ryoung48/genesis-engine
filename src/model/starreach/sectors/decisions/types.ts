import type { Colony } from "@/model/starreach/colonies/types"
import type { DecisionRow } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"

export type ActiveModifier = {
	id: string
	expires: number
}

export type PendingConversion = {
	to: string
	due: number
}

export type EnactDecisionCommand = {
	kind: "enact-decision"
	empire: number
	colony: number
	decision: string
}

export type DecisionRejection = "invalid-empire" | "unknown-colony" | "unknown-decision" | "not-available" | "not-allowed" | "converting" | "unaffordable"

export type DecisionResult = { accepted: true } | { accepted: false; reason: DecisionRejection }

export type DecisionParams = {
	state: GameState
	command: EnactDecisionCommand
}

export type ColonyRef = {
	state: GameState
	colony: Colony
}

export type RowRef = {
	state: GameState
	colony: Colony
	row: DecisionRow
}

export type StabilizesParams = {
	row: DecisionRow
}
