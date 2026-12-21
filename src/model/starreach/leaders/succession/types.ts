import type { SharedRng } from "@/model/shared/random/rng"
import type { Leader } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"

export type SuccessionKind = "election" | "heir" | "life"

export type KindParams = {
	authority: string
}

export type SuccessionParams = {
	state: GameState
	empire: number
	rng: SharedRng
}

export type ElectParams = SuccessionParams & {
	incumbent: Leader | null
}

export type CrownParams = SuccessionParams & {
	leader: Leader
	afterElection: boolean
}

export type FreshParams = SuccessionParams & {
	isHeir: boolean
}

export type CandidatesParams = {
	state: GameState
	empire: number
	incumbent: Leader | null
}

export type Candidate = {
	leader: Leader
	support: number
}

export type ElectionWeightParams = Candidate
