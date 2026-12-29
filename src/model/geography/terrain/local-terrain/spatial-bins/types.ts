import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface SpatialBins {
	// Bins that hold something, by their packed position, in ascending order
	keys: Int32Array
	// Where each bin's items start; one longer than keys
	starts: Int32Array
	items: Int32Array
}

export interface BinsParams {
	points: ArrayLike<number>
	// The item each point stands for; several points may stand for one item
	itemOf: (point: number) => number
}

export interface BinsNearParams {
	bins: SpatialBins
	center: Vec3
	reach: number
}

export interface FindParams {
	keys: Int32Array
	key: number
}
