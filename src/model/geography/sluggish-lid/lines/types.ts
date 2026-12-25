import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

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

export interface PlacedLine {
	track: Track
	spots: Vec3[]
}
