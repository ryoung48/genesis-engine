import type { SphereMesh } from "@/model/mesh/types"

export interface ComputeOceanDistanceBFSParams {
	mesh: SphereMesh
	isLand: Uint8Array
	planetRadiusKm: number
}

export interface ComputeCoastDistanceParams {
	mesh: SphereMesh
	isLand: Uint8Array
	planetRadiusKm?: number
}

export interface CoastDistanceParams extends ComputeOceanDistanceBFSParams {
	landOnly: boolean
}

export interface CountContinentsParams {
	mesh: SphereMesh
	isLand: Uint8Array
}
