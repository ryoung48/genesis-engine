import type {
	WayOfLifeAtParams,
	WayOfLifeShares,
} from "@/model/society/farming/types"

export interface ReaderParams {
	farming: WayOfLifeAtParams["farming"]
	techLevel: number
}

export interface PreparedPotential {
	farm: Float64Array
	herd: Float64Array
	capacity: Float64Array
}

export interface PotentialParams {
	fit: number
	capacity: number
}

export interface PreparedAtParams extends Omit<WayOfLifeAtParams, "techLevel"> {
	potential: PreparedPotential
}

export interface ReadParams {
	province: number
	year: number
}

export interface Reading extends WayOfLifeShares {
	density: number
}

export type WayOfLifeReader = (params: ReadParams) => Reading
