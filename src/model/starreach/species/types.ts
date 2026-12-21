import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { SpeciesArchetype, SpeciesTrait } from "@/model/starreach/tables/types"

export type SpeciesForm = "natural" | "modified" | "hybrid" | "cyborg" | "synthetic"

export type Species = {
	name: string
	appearance: string
	archetype: SpeciesArchetype
	speciesClass: string
	idealClass: string
	traits: string[]
	parents: number[]
	form: SpeciesForm
}

export type SpeciesValidation = { valid: boolean; reasons: string[] }

export type SpeciesValidateParams = { species: Species }

export type SpeciesCompleteParams = { species: Species; extraPicks: number }

export type SpeciesValidateWithParams = { species: Species; extraPoints: number; extraPicks: number }

export type SpeciesNameParams = {
	rng: SharedRng
	taken: ReadonlySet<string>
}

export type SpeciesRollParams = { rng: SharedRng; archetype: SpeciesArchetype; extraPoints: number; drawbacks: boolean }

export type TraitPointsParams = { traits: readonly string[] }

export type TraitFitParams = { species: Species; candidate: string; extraPoints: number; extraPicks: number }

export type TraitFillParams = { rng: SharedRng; species: Species; pool: readonly SpeciesTrait[]; extraPoints: number; extraPicks: number }

export type TraitDrawbackParams = Omit<TraitFillParams, "extraPoints"> & { costs: readonly number[] }

export type TraitAssignParams = {
	rng: SharedRng
	species: Species
	granted: readonly string[]
	barred: readonly string[]
	extraPoints: number
	extraPicks: number
	drawbacks: boolean
}

export type SpeciesArchetypeParams = { archetype: SpeciesArchetype }

export type TraitPlaceParams = { trait: SpeciesTrait; identity: SpeciesIdentityParams }

export type SpeciesIdentityParams = { archetype: SpeciesArchetype; speciesClass: string; idealClass: string }

export type SpeciesClassParams = { speciesClass: string }

export type SpeciesConformParams = { species: Species; context: EmpireContext }

export type SpeciesRootParams = { state: GameState; species: number }

export type SpeciesAssembledParams = SpeciesRootParams & { empire: number }

export type SpeciesModifiersParams = { species: Species }

export type LeadingParams = SpeciesModifiersParams & { faction: string }
