import type { Strand } from "@/model/geography/distributed/bodies/types"
import type { Arc } from "@/model/geography/distributed/net/types"
import type { Extra } from "@/model/geography/distributed/outline/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface ArcPiece extends TrackFrame {
	arc: Arc
	track: Track
	fromKm: number
	lane: number
}

export interface CutParams {
	mesh: SphereMesh
	arcs: Arc[]
	inlandKm: Float32Array
}

export interface CutArcs {
	pieces: ArcPiece[]
	buried: Track[]
}

export interface PlanIslesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	pieces: ArcPiece[]
	shape: LandShape
}

export interface ArcIsle {
	piece: number
	alongKm: number
	longKm: number
	halfKm: number
	offKm: number
	bow: number
	topKm: number
}

export interface Isles {
	arcIsles: ArcIsle[]
	slivers: Strand[]
	vents: Vec3[]
}

export interface FieldParams {
	mesh: SphereMesh
	pieces: ArcPiece[]
	isles: Isles
}

export interface IsleField extends Extra {
	arcTopKm: Float32Array
}
