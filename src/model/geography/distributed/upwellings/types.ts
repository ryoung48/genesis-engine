import type { ArcPiece } from "@/model/geography/distributed/isles/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface PlanUpwellingsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	pieces: ArcPiece[]
	quiet: Track[]
	heading: Float32Array
}
