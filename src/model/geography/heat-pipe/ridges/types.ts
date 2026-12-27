import type { Walker } from "@/model/geography/lid/walks/types"
import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface FitBeltsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
}

export interface BeltGapParams {
	mesh: SphereMesh
	belts: Track[]
	reachKm: number
}

export interface PlanRidgesParams {
	seed: number
	belts: Track[]
	inlandAt: (at: Vec3) => number
}

export interface CentredParams {
	middle: Walker
	lengthKm: number
	swing: number
}

export interface RidgeParams
	extends Pick<Fold, "track" | "halfKm" | "flare" | "peakKm" | "lane"> {}
