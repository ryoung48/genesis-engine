import type { LandShape } from "@/model/geography/lid/swells/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface HighlandsParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface Highlands {
	inlandKm: Float32Array
	heightKm: Float32Array
}
