import type { Margin } from "@/model/geography/episodic-lid/margins/types"
import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface PlanSuturesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	margins: Margin[]
}

export interface SutureSite {
	rng: () => number
	inlandAt: (at: Vec3) => number
	clearAt: (at: Vec3) => boolean
}

export interface SutureTrackParams {
	site: SutureSite
	start: { at: Vec3; along: Vec3 }
	lengthKm: number
}

export interface BranchParams {
	site: SutureSite
	trunk: Fold
	side: number
	lane: number
}

export interface TrunkFit {
	track: Track
	score: number
}
