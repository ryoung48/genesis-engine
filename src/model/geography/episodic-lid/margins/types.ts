import type { Walker } from "@/model/geography/lid/walks/types"
import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Shore {
	fromKm: number
	toKm: number
	strip: -1 | 0 | 1
	stripKm: number
}

export interface ArcIsland {
	alongKm: number
	acrossKm: number
	halfLongKm: number
	halfWideKm: number
	peakKm: number
	vent: boolean
}

export interface Margin extends TrackFrame {
	track: Track
	insetKm: number
	shore: Shore | null
	islands: ArcIsland[]
	lane: number
}

export interface MarginRoute {
	track: Track
	shore: Shore | null
}

export interface MarginVent {
	at: Vec3
	strike: Vec3
	kind: "andean" | "arc"
}

export interface PlanMarginsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
}

export interface PlanCurlsParams extends PlanMarginsParams {
	margins: Margin[]
}

export interface MarginSite {
	mesh: SphereMesh
	rng: () => number
	inlandAt: (at: Vec3) => number
	taken: Vec3[]
}

export interface BesideParams {
	walker: Walker
	km: number
}

export interface TwoWayParams {
	middle: Walker
	reachKm: number
	bendAt: (km: number) => number
}

export interface JudgeParams {
	site: MarginSite
	track: Track
}

export interface JudgedRoute extends MarginRoute {
	score: number
}

export interface CropParams {
	track: Track
	from: number
	to: number
}

export interface StretchParams {
	kinds: PointKind[]
	from: number
	step: 1 | -1
	kind: PointKind
	most: number
	gaps: number
}

export type PointKind = "coast" | "open" | "blocked"

export interface IslandsAlongParams {
	rng: () => number
	track: Track
	shore: Shore | null
	insetKm: number
}

export interface MakeMarginParams extends MarginRoute {
	mesh: SphereMesh
	insetKm: number
	islands: ArcIsland[]
	lane: number
}

export interface CurlParams {
	rng: () => number
	at: Vec3
	radiusKm: number
}

export interface PlaceMarginVentsParams {
	seed: number
	margins: Margin[]
}
