import type { SphereMesh } from "@/model/mesh/types"

export interface PuddlesParams {
	mesh: SphereMesh
	heightKm: Float32Array
	fromKm2: number
}
