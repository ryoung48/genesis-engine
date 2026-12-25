import type {
	Margin,
	Shore,
} from "@/model/geography/episodic-lid/margins/types"
import type { Grain } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface CoastKmParams {
	margin: Margin
	alongKm: number
	grain: Grain
}

export interface FillKmParams extends CoastKmParams {
	shore: Shore
}

export interface ShapeShoresParams {
	mesh: SphereMesh
	seed: number
	margins: Margin[]
	inlandKm: Float32Array
}

export interface IslandAtParams {
	margin: Margin
	alongKm: number
	acrossKm: number
	grain: Grain
}

export interface IslandHit {
	inlandKm: number
	peakKm: number
}

export interface StripShareParams {
	shore: Shore
	alongKm: number
}
