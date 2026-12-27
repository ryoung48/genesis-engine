import type { ArmedBody } from "@/model/geography/ridge-only/arms/types"
import type {
	FramedArm,
	Outline,
} from "@/model/geography/ridge-only/outline/types"
import type { SeaLine } from "@/model/geography/sluggish-lid/lines/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

type Range = readonly [number, number]

export interface HighCore {
	at: Vec3
	along: Vec3
	halfLongKm: number
	halfWideKm: number
	topKm: number
}

export interface CoreShape {
	longShare: number | Range
	wideShare: number | Range
	topKm: Range
}

export interface SpotCoreParams {
	rng: () => number
	track: Track
	km: number
	sizeKm: number
	acrossKm: number
}

export interface PlanCoresParams {
	seed: number
	bodies: ArmedBody[]
	seams: SeaLine[]
}

export interface FoldMaskParams {
	mesh: SphereMesh
	seed: number
	outline: Outline
	bodies: ArmedBody[]
	arms: FramedArm[]
	seams: SeaLine[]
	ridges: SeaLine[]
}

export interface RaisePlateausParams {
	mesh: SphereMesh
	inlandKm: Float32Array
	depthKm: Float32Array
	fullKm: Float32Array
	cores: HighCore[]
	thin: Float32Array
	wide: Float32Array
	fold: Float32Array
	foldShare: Float32Array
	rough: number
}
