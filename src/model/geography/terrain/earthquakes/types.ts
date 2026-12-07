import type { BoundaryInfo } from "@/model/geography/tectonics/types"
import type { SphereMesh } from "@/model/mesh/types"

export type QuakeSetting =
	| "subduction"
	| "continentalCollision"
	| "continentalTransform"
	| "continentalRift"
	| "oceanicTransform"
	| "ridge"

export interface FaultSegment {
	id: number
	setting: QuakeSetting
	regions: number[]
	lengthKm: number
}

export interface Quake {
	segment: number
	region: number
	setting: QuakeSetting
	years: number
	magnitude: number
}

export interface SegmentParams {
	mesh: SphereMesh
	boundary: BoundaryInfo
	seeds: number[]
	base: Float32Array
	planetRadiusKm: number
}

export interface HistoryParams {
	segments: FaultSegment[]
	planetRadiusKm: number
	seed: number
}

export interface LookbackParams extends HistoryParams {
	windows: Record<number, number>
}

export interface DrawQuakesParams {
	segment: FaultSegment
	rates: Record<number, number>
	seed: number
	windows: Record<number, number>
}

export interface DrawMagnitudeParams {
	quakeClass: number
	setting: QuakeSetting
	u: number
}

export interface SettingOfParams {
	type: number
	hasOcean: boolean
	bothOcean: boolean
}

export interface GenesisSeismicity {
	quakes: Quake[]
}
