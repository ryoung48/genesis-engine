import type { SphereMesh } from "@/model/mesh/types"

export interface FloodplainSpreadParams {
	mesh: SphereMesh
	planetRadiusKm: number
	isLand: Uint8Array
	discharge: Float32Array
	elevationKm: Float32Array
	qMin: number
}

export interface FloodplainSpread {
	base: Float32Array
	source: Int32Array
	part: Float32Array
}
