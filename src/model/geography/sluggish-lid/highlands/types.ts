import type { FoldBelt } from "@/model/geography/sluggish-lid/continents/types"
import type {
	Grain,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface FramedBelt extends FoldBelt, TrackFrame {}

export interface Core {
	alongKm: number
	acrossKm: number
	halfLongKm: number
	halfWideKm: number
	topKm: number
	cos: number
	sin: number
}

export interface PlanCoresParams {
	rng: () => number
	belt: FoldBelt
}

export interface HalfWidthParams {
	belt: FoldBelt
	alongKm: number
	side: number
	grain: Grain
}

export interface RaiseHighlandsParams {
	mesh: SphereMesh
	seed: number
	belts: FramedBelt[]
	inlandKm: Float32Array
	thin: Float32Array
	wide: Float32Array
	rough: number
}

export interface Highlands {
	liftKm: Float32Array
	beltOf: Int16Array
}
