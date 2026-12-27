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

export interface LaidLineShape extends SeaLineShape {
	openKm: number
	landGapKm: number
	lineGapKm: number
	leastKm: number
}

export interface LayLinesParams {
	rng: () => number
	shapes: readonly LaidLineShape[]
	roomAt: (at: Vec3) => number
}
