import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface HighlandsParams {
	mesh: SphereMesh
	seed: number
	landCoverage: number
	landDistribution: number
	continentSizeVariety: number
	roughness: number
	maxElevKm: number
}

export interface Lobe {
	at: Vec3
	radiusKm: number
}

export interface Swell {
	centre: Vec3
	reachKm: number
	lobes: Lobe[]
}

export type PlaceSwellsParams = Pick<
	HighlandsParams,
	"seed" | "landCoverage" | "landDistribution" | "continentSizeVariety"
>

export interface GrowLobesParams {
	centre: Vec3
	share: number
	rng: () => number
}

export interface OutlineParams {
	mesh: SphereMesh
	swells: Swell[]
	side: 1 | -1
}

export interface ShoreLevelParams {
	mesh: SphereMesh
	inlandKm: Float32Array
	landCoverage: number
}

export interface Highlands {
	inlandKm: Float32Array
	heightKm: Float32Array
}
