import type { Stance } from "@/model/starreach/diplomacy/community/resolutions/types"
import type { CastVote } from "@/model/starreach/diplomacy/community/types"
import type { GameState } from "@/model/starreach/state/types"

export type SessionVote = {
	empire: number
	stance: Stance
	power: number
}

export type Ballot = {
	votes: SessionVote[]
	support: number
	oppose: number
	abstain: number
}

export type PowerRef = {
	state: GameState
	empire: number
}

export type CountRef = {
	state: GameState
	votes: CastVote[]
}

export type VotedRef = {
	state: GameState
	vote: CastVote
}
