import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface SelectSpacedParams {
	xyz: Float32Array
	minDistanceKm: Float64Array
	radiusKm: number
}

export interface GreedySpacedParams<T> {
	ordered: readonly T[]
	existing: readonly T[]
	position: (item: T) => Vec3
	spacingKm: (item: T) => number
	forced: (item: T) => boolean
	radiusKm: number
}
