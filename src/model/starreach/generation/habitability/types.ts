import type { Species } from "@/model/starreach/species/types"

export type HabitabilityShift = {
	tolerance: number
	floor: number
	ceil: number
}

export type HabitabilityParams = {
	species: Species
	planetClass: string
	homeworld: boolean
	shift?: HabitabilityShift // [JUSTIFICATION] only a caller that means an existing colony has colony modifiers to pass; an uncolonised body takes the species alone
}

export type HabitabilityBounds = {
	floor: number
	ceil: number
}

export type HabitabilityTableParams = {
	species: Species
}

export type PreferenceParams = {
	species: Species
}

export type HabitabilityParts = {
	colonizable: boolean
	base: number
	traits: number
	homeworld: number
	floorAdd: number
	ceilAdd: number
}

export type BoundsParams = {
	found: HabitabilityParts
	shift: HabitabilityShift | undefined
}

export type LimitParams = {
	value: number
	bounds: HabitabilityBounds
}
