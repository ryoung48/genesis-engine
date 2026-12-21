import type { GameState } from "@/model/starreach/state/types"
import type { TargetRule } from "@/model/starreach/tables/types"

export type TargetRef = {
	state: GameState
	proposer: number
	rule: TargetRule
	target: number
}

export type CandidatesRef = {
	state: GameState
	proposer: number
	rule: TargetRule
}

export type CrisisTargetRef = TargetRef & {
	kind: string
}
