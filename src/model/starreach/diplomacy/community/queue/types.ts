import type { Stance } from "@/model/starreach/diplomacy/community/resolutions/types"
import type { Proposal } from "@/model/starreach/diplomacy/community/types"
import type { GameState } from "@/model/starreach/state/types"

export type ProposalFindRef = {
	state: GameState
	id: string
}

export type PendingRef = {
	state: GameState
	empire: number
}

export type EnqueueRef = {
	state: GameState
	empire: number
	id: string
	target: number
}

export type CastRef = {
	state: GameState
	entry: { votes: Proposal["votes"] }
	empire: number
	stance: Stance
}

export type ReviewRef = {
	state: GameState
	entry: { id: string; proposer: number; target: number; votes: Proposal["votes"] }
	onFloor: boolean
}

export type StanceOfRef = {
	state: GameState
	empire: number
	entry: { id: string; proposer: number; target: number }
	onFloor: boolean
}

export type FreezeRef = {
	state: GameState
	id: string
}
