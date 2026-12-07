import type { SphereMesh } from "@/model/mesh/types"

export interface FloodRiskParams {
	mesh: SphereMesh
	planetRadiusKm: number
	isLand: Uint8Array
	elevationKm: Float32Array
	topography: Uint8Array
	flow: Float32Array
	flowMonthly: Float32Array
}
