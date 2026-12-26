import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

type Range = readonly [number, number]

export interface SwellOutline {
	maxSwells: number
	varietySpan: number
	placeTries: number
	lobes: Range
	coreShare: number
	lobeSize: Range
	lobeOverlap: number
	blendKm: number
}

export interface Seabed {
	shelfKm: number
	shelfReachKm: number
	floorKm: number
	floorReachKm: number
	swellKm: number
	swellAmpKm: number
	deepKm: number
	deepWaveKm: number
	deepFrom: Range
	deepReachKm: Range
}

export interface LandShape {
	landCoverage: number
	landDistribution: number
	continentSizeVariety: number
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

export interface PlaceSwellsParams extends LandShape {
	seed: number
	outline: SwellOutline
}

export interface GrowLobesParams {
	centre: Vec3
	share: number
	rng: () => number
	outline: SwellOutline
}

export interface OutlineParams extends PlaceSwellsParams {
	mesh: SphereMesh
}

export interface ShoreLevelParams {
	mesh: SphereMesh
	inlandKm: Float32Array
	landCoverage: number
}

export interface WaveAtParams {
	r: number
	km: number
	octaves: number
}

export type WaveField = (params: WaveAtParams) => number

export interface WaveFieldParams {
	mesh: SphereMesh
	seed: number
}

export interface SeabedKmParams {
	r: number
	outKm: number
	grainKm: number
	deepGrain: number
	relief: WaveField
	seabed: Seabed
}
