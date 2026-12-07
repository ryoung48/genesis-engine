import type { WaveField } from "@/model/geography/terrain/tsunamis/propagation/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface StrikeParams {
	mesh: SphereMesh
	isLand: Uint8Array
	relief: Uint8Array
	wave: WaveField
}

export interface Strike {
	regions: number[]
	heightM: number[]
	arrivalS: number[]
}

export interface InundateParams {
	mesh: SphereMesh
	elevationKm: Float32Array
	isLand: Uint8Array
	planetRadiusKm: number
	strike: Strike
}

export interface Flood {
	regions: number[]
	heightM: number[]
	depthM: number[]
	arrivalS: number[]
}
