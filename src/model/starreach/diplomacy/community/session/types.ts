import type { Ballot } from "@/model/starreach/diplomacy/community/ballot/types"
import type { Proposal, ResolutionOutcome } from "@/model/starreach/diplomacy/community/types"
import type { GameState } from "@/model/starreach/state/types"

export type ProposeRef = {
	state: GameState
	empire: number
	id: string
	target: number
}

export type VetoRef = {
	state: GameState
	empire: number
}

export type SettleRef = {
	state: GameState
	outcome: ResolutionOutcome
	ballot: Ballot
}

export type StanceModifiers = {
	support: string | null
	oppose: string | null
}

export type StanceOpinionRef = {
	state: GameState
	ballot: Ballot
	target: number
	modifiers: StanceModifiers
}

export type ProposerEffectRef = {
	state: GameState
	proposer: number
	value: number
}

export type CostRef = {
	id: string
}

export type UseRef = {
	state: GameState
	category: string
}

export type StartRef = {
	state: GameState
	entry: Proposal
}

export type EmergencyRef = {
	state: GameState
	empire: number
	id: string
}

export type PayRef = {
	state: GameState
	empire: number
}
