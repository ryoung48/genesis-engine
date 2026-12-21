import type { ResearchArea } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireQuery = {
	state: GameState
	empire: number
}

export type AreaQuery = {
	state: GameState
	empire: number
	area: ResearchArea
}

export type WeightQuery = {
	state: GameState
	empire: number
	id: string
}

export type DrawQuery = {
	state: GameState
	empire: number
	area: ResearchArea
	count: number
	exclude: readonly string[]
	previous: readonly string[]
}

export type TierGateParams = {
	researched: readonly string[]
	area: ResearchArea
	tier: number
}

export type TierWeightQuery = {
	state: GameState
	empire: number
	tier: number
}
