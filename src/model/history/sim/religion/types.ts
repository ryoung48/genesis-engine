import type { GenesisPartition } from "@/model/society/types"

export interface ComputeReligionsParams {
	cultures: GenesisPartition
	seed: number
}

export interface ComputeReligionFamiliesParams {
	religions: GenesisPartition
	seed: number
}

export interface AssignReligionTypesParams {
	religionFamilies: Int32Array
	familySourceProvinces: Int32Array
	provincePopulation: Float32Array | undefined
	agrarianShare: Float32Array | undefined
	provinceTechLevel: Float32Array | undefined
	seed: number
}

export interface TypeWeightsParams {
	techLevel: number
}

export interface DrawTypeParams {
	techLevel: number
	unit: number
}
