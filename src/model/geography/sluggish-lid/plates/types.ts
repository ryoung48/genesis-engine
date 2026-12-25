import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface PlateEdge extends TrackFrame {
	track: Track
}

export interface BuildPlatesParams {
	mesh: SphereMesh
	edges: PlateEdge[]
	inlandKm: Float32Array
}

export interface JoinParams {
	mesh: SphereMesh
	half: Int32Array
	lines: number
}
