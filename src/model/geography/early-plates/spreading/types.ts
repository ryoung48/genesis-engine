import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface Ridge extends TrackFrame {
	track: Track
	rooted: boolean
	lane: number
}

export interface PlanRidgesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	rifts: Track[]
	chains: Track[]
}

export interface BandParams {
	mesh: SphereMesh
	seed: number
	ridges: Ridge[]
	wide: Float32Array
	thin: Float32Array
}

export interface PlaceRidgeVentsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	ridges: Ridge[]
}

export type RidgeVents = EpisodicVent[]
