import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import type { GameState } from "@/model/starreach/state/types"

export type ProposalRef = {
	state: GameState
	empire: number
	law: string
}

export type TallyRef = {
	state: GameState
	federation: Federation
	empire: number
	law: string
}

export type WeightRef = {
	state: GameState
	federation: Federation
	empire: number
}

export type ProposerRef = {
	state: GameState
	federation: Federation
	empire: number
}
