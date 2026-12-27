import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface Guide extends TrackFrame {
	track: Track
	reachKm: number
	angle: number
}

export interface GuideFieldParams {
	mesh: SphereMesh
	guides: Guide[]
}
