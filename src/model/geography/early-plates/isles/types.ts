import type {
	ArcIsle,
	ArcPiece,
} from "@/model/geography/distributed/isles/types"
import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface Chain {
	track: Track
	lane: number
	strips: (readonly [number, number])[]
}

type Range = readonly [number, number]

export interface IsleShape {
	longKm: Range
	longPower: number
	gapKm: Range
	offKm: Range
	slantDeg: Range
	halfShare: Range
	halfKm: Range
	topKm: Range
}

export interface AddIsleParams
	extends Pick<ArcIsle, "alongKm" | "longKm" | "halfKm" | "offKm"> {
	shape: IsleShape
}

export type ChainPiece = ArcPiece<Chain>

export interface PlanIslesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	pieces: ChainPiece[]
	ridges: Track[]
}

export interface EarlyIsles {
	arcIsles: ArcIsle[]
	trails: TrackFrame[]
	vents: EpisodicVent[]
}

export interface PlaceVentsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	pieces: ChainPiece[]
	arcIsles: ArcIsle[]
}
