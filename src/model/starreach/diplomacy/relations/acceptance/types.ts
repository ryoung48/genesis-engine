import type { DiplomacyRejection, PactKind } from "@/model/starreach/diplomacy/relations/types"
import type { GameState } from "@/model/starreach/state/types"

export type AcceptedAction = PactKind | "federation"

export type ProposalRef = {
	state: GameState
	action: AcceptedAction
	actor: number
	recipient: number
}

export type ScoreRef = ProposalRef & {
	existing: boolean
}

export type Evaluation = {
	reason: DiplomacyRejection | null
	score: number
}

export type CountRef = {
	state: GameState
	action: AcceptedAction
	empire: number
	other: number
	existing: boolean
}

export type SharedRef = {
	state: GameState
	a: number
	b: number
}

export type GuaranteeRef = {
	state: GameState
	empire: number
}
