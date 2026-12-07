import type {
	BoundaryInfo,
	DistanceFields,
} from "@/model/geography/tectonics/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface PropagateInfluenceParams {
	mesh: SphereMesh
	seeds: number[]
	base: Float32Array
	decay: number
	minValue: number
}

export interface ComputeHazardsParams {
	mesh: SphereMesh
	boundary: BoundaryInfo
	distFields: DistanceFields
	elevationKm: Float32Array
	isLand: Uint8Array
	volcanoActivity: Float32Array
	planetRadiusKm: number
}

export interface PercentileParams {
	values: number[]
	q: number
}

export interface NormalizeFieldParams {
	values: Float32Array
	percentileQ: number
}

export interface ThresholdFieldParams {
	source: Float32Array
	minValue: number
}

export interface GradualFalloffParams {
	distance: number
	reach: number
	power?: number
}

export interface GenesisHazards {
	earthquake: Float32Array
	volcano: Float32Array
	danger: Float32Array
}

export type QuakeSeedMode = "damped" | "full"

export interface QuakeSeedParams {
	boundary: BoundaryInfo
	oceanic: QuakeSeedMode
}

export interface QuakeSeedField {
	seeds: number[]
	base: Float32Array
	stress: Float32Array
}

export interface StrongBoundaryParams {
	type: number
	stress: number
	cutoff: number
	bothOcean: boolean
	oceanic: QuakeSeedMode
}
