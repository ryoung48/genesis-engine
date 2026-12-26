import type { LandShape } from "@/model/geography/lid/swells/types"
import type { Walker } from "@/model/geography/lid/walks/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

type Range = readonly [number, number]

export interface FoldBelt {
	track: Track
	halfKm: number
	skew: number
	lesser: boolean
	lane: number
}

export interface PlanContinentsParams {
	mesh: SphereMesh
	seed: number
	shape: LandShape
}

export interface Continents {
	inlandKm: Float32Array
	belts: FoldBelt[]
	coastScale: number
}

export interface Shoulder {
	track: Track
	halfKm: number
}

export interface BodySpot {
	at: Vec3
	halfKm: number
}

export interface Body {
	spine: Track
	halfKm: number
	sizeKm: number
	shoulder: Shoulder | null
	spots: BodySpot[]
}

export interface DrawBodyParams {
	rng: () => number
	sizeKm: number
}

export interface GapParams {
	body: Body
	bodies: Body[]
}

export interface PlaceBodiesParams {
	seed: number
	shape: LandShape
}

export interface WindingParams {
	rng: () => number
	middle: Walker
	lengthKm: number
}

export interface SpanParams {
	track: Track
	span: Range
}

export interface MakeBeltParams {
	rng: () => number
	track: Track
	sizeKm: number
	lesser: boolean
	lane: number
}

export interface FitBeltsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
}

export interface FitTrackParams {
	rng: () => number
	mesh: SphereMesh
	cells: number[]
	inlandAt: (at: Vec3) => number
	taken: Vec3[]
	lengthKm: number
	halfKm: number
}
