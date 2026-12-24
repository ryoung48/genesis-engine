import type { SphereMesh } from "@/model/mesh/types"

export interface LandformReliefParams {
	mesh: SphereMesh
	isLand: Uint8Array
	elevationKm: Float32Array
	topography: Uint8Array
	temperatureMonthly: Float32Array
	flow: Float32Array
}

export interface LandformMountainStepsParams {
	mesh: SphereMesh
	topography: Uint8Array
}
