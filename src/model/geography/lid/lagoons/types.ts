import type { SphereMesh } from "@/model/mesh/types"

export interface SmallSeasParams {
	mesh: SphereMesh
	least: number
	isWet: (region: number) => boolean
}

export interface DrySeasParams {
	mesh: SphereMesh
	heightKm: Float32Array
	dryKm: number
}
