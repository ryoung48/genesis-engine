import type { GameState } from "@/model/starreach/state/types"
import type { LclusterOutcomeId } from "@/model/starreach/tables/types"

export type LclusterChainStage = "idle" | "running" | "complete"

export type LclusterEmpire = {
	encountered: boolean
	clues: number
	stage: LclusterChainStage
	researched: boolean
	clueWorking: boolean
}

export type LclusterActivation = {
	day: number
	system: number
}

export type LclusterState = {
	outcome: LclusterOutcomeId
	opened: boolean
	opener: number
	gates: number[]
	nexus: number
	activated: number[]
	activations: LclusterActivation[]
	nextGateDay: number
	hooks: string[]
	empires: LclusterEmpire[]
}

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type ActivateParams = StateRef & {
	system: number
}
