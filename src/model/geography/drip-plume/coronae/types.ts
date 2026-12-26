import type { Dome } from "@/model/geography/drip-plume/uplands/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Corona {
	at: Vec3
	region: number
	diameterKm: number
	key: number
}

export interface PlanCoronaeParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	domes: Dome[]
}

export interface RaiseCoronaeParams {
	mesh: SphereMesh
	seed: number
	heightKm: Float32Array
	coronae: Corona[]
}
