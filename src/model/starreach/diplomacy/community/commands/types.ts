import type { Stance } from "@/model/starreach/diplomacy/community/resolutions/types"
import type { CommunityRejection, CommunityResult } from "@/model/starreach/diplomacy/community/types"
import type { GameState } from "@/model/starreach/state/types"

export type RejectRef = {
	reason: CommunityRejection
}

export type CostRef = {
	state: GameState
	empire: number
	amount: number
}

export type JoinRef = {
	state: GameState
	empire: number
}

export type ProposalCheckRef = {
	state: GameState
	empire: number
	resolution: string
	target: number
}

export type ValidatorResult = CommunityResult

export type ResolutionCheckRef = {
	state: GameState
	empire: number
	resolution: string
}

export type VoteCheckRef = {
	state: GameState
	empire: number
	resolution: string
	stance: Stance
}

export type FavorCheckRef = {
	state: GameState
	empire: number
	resolution: string
	from: number
	count: number
}
