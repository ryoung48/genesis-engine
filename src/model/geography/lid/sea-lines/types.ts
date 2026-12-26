import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface LineBend {
	km: number
	deg: number
}

export interface SeaLineShape {
	tries: number
	lengthKm: readonly [number, number]
	bends: readonly LineBend[]
}

export interface LongestLineParams {
	rng: () => number
	shape: SeaLineShape
	openAt: (at: Vec3) => number
}
