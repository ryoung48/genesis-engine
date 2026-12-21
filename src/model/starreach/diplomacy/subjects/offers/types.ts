import type { SubjectRejection } from "@/model/starreach/diplomacy/subjects/types"
import type { GameState } from "@/model/starreach/state/types"

export type OfferRef = {
	state: GameState
	overlord: number
	target: number
	preset: string
}

export type Evaluation = {
	reason: SubjectRejection | null
	score: number
}

export type TargetRef = {
	state: GameState
	overlord: number
	target: number
}

export type PopsRef = {
	state: GameState
	empire: number
}
