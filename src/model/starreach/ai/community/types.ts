import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type ProposalParams = {
	state: GameState
	empire: number
	minimum: number
}

export type ScoreParams = {
	state: GameState
	empire: number
	entry: { id: string; proposer: number; target: number }
}
