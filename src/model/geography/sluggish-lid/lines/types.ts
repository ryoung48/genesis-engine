import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface SeaLine extends TrackFrame {
	track: Track
	lane: number
}

export interface SeaLines {
	trenches: SeaLine[]
	ridges: SeaLine[]
}

export interface PlanLinesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
}
