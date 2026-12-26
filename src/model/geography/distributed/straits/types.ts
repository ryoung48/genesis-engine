import type { SphereMesh } from "@/model/mesh/types"

export interface OpenStraitsParams {
	mesh: SphereMesh
	level: Float32Array
	deep: number
	edge: number
	shoal: number
	least: number
}
