import type { ExplainLine } from "@/model/starreach/modifiers/types"
import type { Colony, PopGroup } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type HabitabilityParams = {
	state: GameState
	colony: Colony
	group: PopGroup
}

export type GrowColonyParams = {
	state: GameState
	colony: Colony
}

export type AssemblyParams = GrowColonyParams & { points: number }

export type BrakedParams = {
	colony: Colony
}

export type HaltParams = GrowColonyParams & {
	used: number
	ceiling: number
	housing: number
	grown: number
}

export type GrowthPlan = {
	halt: string
	logistic: number
	buildings: number
	shares: number[]
	additions: number[]
	extra: number
	scale: number
}

export type AssemblyTermsParams = GrowColonyParams & {
	terms: ExplainLine[]
}
