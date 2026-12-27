import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Corona {
	at: Vec3
	north: Vec3
	east: Vec3
	region: number
	radiusKm: number
	openAt: number
	openHalf: number
	vents: number[]
	islet: Islet | null
	key: number
}

export interface Islet {
	at: Vec3
	radiusKm: number
}

export interface PlanLargeCoronaeParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	bandKm: Float32Array
}

export interface PlanSmallCoronaeParams extends PlanLargeCoronaeParams {
	coronae: Corona[]
}

export interface SeatParams {
	rng: () => number
	nearest: (at: Vec3) => number
	at: Vec3
	radiusKm: number
	rimVents: readonly [number, number]
	key: number
}

export interface ClearLandParams {
	mesh: SphereMesh
	coronae: Corona[]
	inlandKm: Float32Array
}

export interface BearingParams {
	corona: Corona
	p: Vec3
}

export interface RaiseCoronaeParams {
	mesh: SphereMesh
	seed: number
	heightKm: Float32Array
	coronae: Corona[]
}
