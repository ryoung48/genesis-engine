import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import type { SeaLine } from "@/model/geography/sluggish-lid/lines/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface PlanArcsParams {
	mesh: SphereMesh
	seed: number
	trenches: SeaLine[]
}

export interface CurvatureParams {
	track: Track
	km: number
}

export interface Arcs {
	shoals: Vent[]
	vents: Vent[]
}
