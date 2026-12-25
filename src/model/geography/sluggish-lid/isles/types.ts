import type { SeaLines } from "@/model/geography/sluggish-lid/lines/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface IsleLobe {
	at: Vec3
	radiusKm: number
	vent: boolean
}

export interface Isle {
	radiusKm: number
	reachKm: number
	seaward: number
	lobes: IsleLobe[]
}

export interface PlanIslesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	landCoverage: number
	continentSizeVariety: number
	lines: SeaLines
	heading: Float32Array
}

export interface GrowIsleParams {
	rng: () => number
	at: Vec3
	radiusKm: number
	along: Vec3
}

export interface IsleFieldParams {
	mesh: SphereMesh
	seed: number
	isles: Isle[]
	tongue: Float32Array
}

export interface IsleField {
	inlandKm: Float32Array
	liftKm: Float32Array
}
