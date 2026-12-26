import type { Island } from "@/model/geography/lid/islands/types"
import type { LandShape, WaveField } from "@/model/geography/lid/swells/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface UplandsParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface Dome {
	at: Vec3
	axis: Vec3
	stretch: number
	reachKm: number
	peakKm: number
	island: boolean
}

export interface PlaceDomesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	landCoverage: number
	landDistribution: number
	islands: Island[]
}

export interface RaiseDomesParams {
	mesh: SphereMesh
	domes: Dome[]
	inlandKm: Float32Array
	relief: WaveField
	rough: number
}

export interface RaisedDomes {
	liftKm: Float32Array
	domeOf: Int16Array
}

export interface Uplands extends RaisedDomes {
	inlandKm: Float32Array
	heightKm: Float32Array
	domes: Dome[]
}
