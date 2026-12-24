import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Corona {
	at: Vec3
	region: number
	radiusKm: number
	pitch: number
	islet: Islet
	key: number
}

export interface Islet {
	at: Vec3
	radiusKm: number
}

export interface PlanCoronaeParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
}

export interface ClearCoronaeParams {
	mesh: SphereMesh
	inlandKm: Float32Array
	coronae: Corona[]
}

export interface RingFieldParams {
	mesh: SphereMesh
	seed: number
	coronae: Corona[]
}

export interface RingField {
	t: Float32Array
	nearest: Int16Array
	broken: Float32Array
}
