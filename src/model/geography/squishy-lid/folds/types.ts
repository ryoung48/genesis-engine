import type { Island } from "@/model/geography/lid/islands/types"
import type { Rift } from "@/model/geography/squishy-lid/rifts/types"
import type { Grain, Track } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

type Range = readonly [number, number]

export interface Fold {
	track: Track
	halfKm: number
	flare: Range
	peakKm: number
	coastSide: number
	plateau: boolean
	skirts: boolean
	vents: Vec3[]
	lane: number
}

export interface PlanFoldsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	islands: Island[]
	rifts: Rift[]
}

export interface RidgeShape {
	perAreaKm2: number
	most: number
	candidates: number
	apartKm: number
	roomShare: number
	roomVary: Range
	sizeVary: Range
	reachKm: Range
	halfShare: number
	lengthShare: number
	peakKm: Range
	peakVary: Range
	bearings: number
	secondVentKm: number
	secondVentChance: number
	ventChance: number
}

export interface PlanRidgesParams extends PlanFoldsParams {
	folds: Fold[]
	shape: RidgeShape
}

export interface FoldSite extends Omit<PlanFoldsParams, "seed"> {
	rng: () => number
	inlandAt: (at: Vec3) => number
	riftGapAt: (at: Vec3) => number
}

export interface WindingTrackParams {
	site: FoldSite
	start: number
	lengthKm: number
}

export interface FlareParams {
	flare: Range
	share: number
}

export interface FitPlateauParams {
	site: FoldSite
	track: Track
	targetKm: number
	halfKm: number
	flare: Range
}

export interface SpurParams {
	site: FoldSite
	plateau: Fold
	side: number
	lane: number
}

export interface CoastSideParams {
	site: FoldSite
	track: Track
}

export interface AddRidgesParams {
	site: FoldSite
	folds: Fold[]
	shape: RidgeShape
}

export interface AddRidgeParams {
	site: FoldSite
	shape: RidgeShape
	at: Vec3
	reachKm: number
	lane: number
}

export interface RoomParams {
	at: Vec3
	folds: Fold[]
	apartKm: number
}

export interface RaiseFoldsParams {
	mesh: SphereMesh
	folds: Fold[]
	inlandKm: Float32Array
	rough: number
	grain: Grain
}

export interface RaisedFolds {
	liftKm: Float32Array
	foldOf: Int16Array
}

export interface SharpenFoldsParams {
	heightKm: Float32Array
	groundKm: Float32Array
	liftKm: Float32Array
}
