import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type SpeciesParams = EmpireParams & {
	species: number
}

export type TraitPlan = {
	addTraits: string[]
	removeTraits: string[]
	traits: string[]
}

export type PlanParams = SpeciesParams & {
	plan: TraitPlan
}

export type StepTraitsParams = SpeciesParams & {
	traits: string[]
}
