import type { LandShape, WaveField } from "@/model/geography/lid/swells/types"
import type { Bulge } from "@/model/geography/stagnant-lid/bulges/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface GroundParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface BiteShoreParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
}

export interface UplandEdgeParams {
	mesh: SphereMesh
	inlandKm: Float32Array
	bulges: Bulge[]
	relief: WaveField
}

export interface Ground {
	inlandKm: Float32Array
	plannedKm: Float32Array
	heightKm: Float32Array
	uplandEdge: Float32Array
	liftKm: Float32Array
	bulges: Bulge[]
}
