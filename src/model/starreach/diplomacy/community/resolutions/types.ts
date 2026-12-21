import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ResolutionRow } from "@/model/starreach/tables/types"

export type Stance = "support" | "abstain" | "oppose"

export type ResolutionRef = {
	state: GameState
	id: string
}

export type SeatRef = {
	state: GameState
	empire: number
	id: string
	target: number
}

export type AvailRef = {
	state: GameState
	empire: number
	id: string
}

export type ScoreRef = {
	state: GameState
	empire: number
	proposer: number
	id: string
	target: number
}

export type TargetFactorRef = {
	state: GameState
	empire: number
	target: number
	harmful: boolean
}

export type OpinionFactorRef = {
	state: GameState
	holder: number
	target: number
}

export type StanceRef = {
	score: number
}

export type OptionRef = {
	id: string
	weight: number
	target: number
}

export type CategoryRef = {
	state: GameState
	category: string
}

export type ReactionRef = {
	id: string
}

export type InterpolateRef = {
	opinion: number
	low: number
	high: number
	base: number
}

export type AvailableRef = {
	state: GameState
	row: ResolutionRow
	context: EmpireContext
}

export type WeightInRef = {
	row: ResolutionRow
	context: EmpireContext
}

export type PickRef = {
	state: GameState
	empire: number
	row: ResolutionRow
}
