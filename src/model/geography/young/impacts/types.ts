import type { Wobble } from "@/model/geography/lid/discs/types"
import type { StampedCrater } from "@/model/geography/terrain/craters/types"
import type { RiftBelt } from "@/model/geography/young/rift-belt/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Basin {
	at: Vec3
	region: number
	diameterKm: number
	sea: boolean
	key: number
}

export interface Impact {
	region: number
	diameterKm: number
	freshness: number
	key: number
}

export interface PlanBasinsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	belt: RiftBelt
}

export interface ImpactRain {
	count: number
	diameterKm: readonly [number, number]
	freshest: number
}

export interface PlanCratersParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	basins: Basin[]
	rain: ImpactRain
}

export interface DrawPlaceParams {
	rng: () => number
	nearest: (lon: number, lat: number) => number
}

export interface CraterShape {
	floorShare: number
	rimLow: number
}

export interface StampImpactsParams {
	mesh: SphereMesh
	planetRadiusKm: number
	seed: number
	heightKm: Float32Array
	basins: Basin[]
	craters: Impact[]
	shape: CraterShape
}

export interface StampedImpacts {
	craters: StampedCrater[]
	mark: Uint8Array
}

export interface StampOneParams<T> {
	mesh: SphereMesh
	heightKm: Float32Array
	mark: Uint8Array
	impact: T
	edgeKm: number
	wobble: Wobble
}

export interface StampCraterParams extends StampOneParams<Impact> {
	shape: CraterShape
}
