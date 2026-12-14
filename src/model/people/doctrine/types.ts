import type { PersonalityTrait } from "@/model/people/character/types"

export type MarriageType = "monogamy" | "polygamy" | "concubines"

export interface DoctrineGroup {
	name: string
	options: readonly string[]
}

export interface ReligionDoctrine {
	options: Uint8Array
	baselineOptions: Uint8Array
	virtues: PersonalityTrait[][]
	sins: PersonalityTrait[][]
}

export interface AssignDoctrinesParams {
	religionTypes: Uint8Array
	religionFamilies: Int32Array
	forager: Uint8Array
	seed: number
}

export interface DoctrineOfParams {
	religionTypes: Uint8Array
	religionFamilies: Int32Array
	forager: Uint8Array
	seed: number
}

export interface ReligionDoctrineParams {
	doctrine: ReligionDoctrine
	religion: number
}

export interface DoctrineProbabilityParams {
	group: number
	type: number
}

export interface SteerHeadsParams {
	options: Uint8Array
	religionTypes: Uint8Array
	probabilities: number[][][]
	conditionalClergy: number[][]
	seed: number
}
