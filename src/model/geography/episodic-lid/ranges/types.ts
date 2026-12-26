import type { Margin } from "@/model/geography/episodic-lid/margins/types"
import type { Grain } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface RaiseRangesParams {
	mesh: SphereMesh
	seed: number
	margins: Margin[]
	inlandKm: Float32Array
	rough: number
}

export interface Raised {
	liftKm: Float32Array
	ofMargin: Int8Array
}

export interface CrossSectionParams {
	margin: Margin
	alongKm: number
	grain: Grain
}

export interface CrossSection {
	stand: number
	crestAtKm: number
	crestHalfKm: number
	crestKm: number
	plateauKm: number
	wideKm: number
	innerAtKm: number
	innerKm: number
	fine: number
}

export interface PlaceMarginVentsParams {
	seed: number
	margins: Margin[]
}

export interface MarginVent {
	at: Vec3
	strike: Vec3
	kind: "andean" | "arc"
}
