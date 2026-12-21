import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type ProgressRef = {
	state: GameState
	colony: Colony
}

export type ProgressTerm = (ref: ProgressRef) => number

export type NeighborParams = ProgressRef & {
	minPops: number
	loyal: boolean
}

export type RoundParams = {
	value: number
	step: number
}

export type EmpireJoinerParams = {
	state: GameState
	empire: number
}

export type StageStabilityParams = {
	progress: number
}
