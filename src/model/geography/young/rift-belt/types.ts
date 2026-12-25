import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface RiftPoint {
	at: Vec3
	along: Vec3
	across: Vec3
	alongKm: number
	strength: number
	path: number
}

export interface WalkPathParams {
	start: Vec3
	heading: Vec3
	lengthKm: number
	path: number
	seed: number
}

export interface RiftBelt {
	points: RiftPoint[]
	alongKm: Float32Array
	acrossKm: Float32Array
	strength: Float32Array
	within: Float32Array
	path: Uint8Array
}

export interface BuildRiftBeltParams {
	mesh: SphereMesh
	seed: number
}

export interface RaiseRiftParams {
	mesh: SphereMesh
	belt: RiftBelt
	seed: number
	heightKm: Float32Array
}

export interface RaisedRift {
	ridge: Uint8Array
	valley: Uint8Array
}
