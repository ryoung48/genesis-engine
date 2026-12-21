import type { SharedRng } from "@/model/shared/random/rng"
import type { SpeciesArchetype } from "@/model/starreach/tables/types"

export type Government = {
	name: string
	ethics: string[]
	authority: string
	civics: string[]
	rulerId: number
	heirId: number
	termEndsDay: number
	nomadic: boolean // M37
}

export type GovernmentValidation = { valid: boolean; reasons: string[] }

export type GovernmentValidateParams = {
	government: Government
	archetype: SpeciesArchetype
	speciesClass: string
}

export type GovernmentRollParams = {
	rng: SharedRng
	archetype: SpeciesArchetype
	speciesClass: string
}

export type DeriveEthicsParams = {
	ethicWeights: Record<string, number>
}

export type GovernmentDeriveParams = {
	rng: SharedRng
	archetype: SpeciesArchetype
	speciesClass: string
	ethicWeights: Record<string, number>
	authority: string
	civics: string[] | "rolled"
}

export type AssembleParams = RollCivicsParams & {
	civics: string[] | "rolled"
}

export type RollCivicsParams = {
	rng: SharedRng
	ethics: string[]
	authority: string
	archetype: SpeciesArchetype
	speciesClass: string
	nomadic: boolean // M37
}

export type GovernmentNameParams = {
	civics: string[]
	origin: string
	ethics: string[]
	authority: string
}

export type CivicBudgetParams = {
	ethics: string[]
	authority: string
}

export type CivicFitParams = {
	ethics: string[]
	authority: string
	civics: string[]
	archetype: SpeciesArchetype
	speciesClass: string
	candidate: string
	nomadic: boolean // M37
}

export type GovernmentModifiersParams = { government: Government }

export type GovernmentConditionalParams = { government: Government; archetype: SpeciesArchetype; speciesClass: string }

export type GovernmentContextParams = {
	ethics: string[]
	authority: string
	civics: string[]
	archetype: SpeciesArchetype
	speciesClass: string
	nomadic: boolean // M37
}

export type RollAuthorityParams = {
	rng: SharedRng
	ethics: string[]
	archetype: SpeciesArchetype
	speciesClass: string
}

export type BaseEthicParams = {
	id: string
}

export type EthicPointsParams = {
	government: Government
}
