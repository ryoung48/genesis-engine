import type { WaveField } from "@/model/geography/lid/swells/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Shield {
	at: Vec3
	radiusKm: number
	riseKm: number
}

export interface Bulge {
	at: Vec3
	reachKm: number
	peakKm: number
	shields: Shield[]
}

export interface PlaceBulgesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	landCoverage: number
	landDistribution: number
}

export interface PlaceShieldsParams {
	at: Vec3
	reachKm: number
	peakKm: number
	rng: () => number
	inlandAt: (at: Vec3) => number
}

export interface RaiseBulgesParams {
	mesh: SphereMesh
	bulges: Bulge[]
	inlandKm: Float32Array
	relief: WaveField
}

export interface ProfileParams {
	t: number
	power: number
}
