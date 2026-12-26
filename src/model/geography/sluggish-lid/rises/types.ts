import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import type { SeaLine } from "@/model/geography/sluggish-lid/lines/types"
import type { Grain } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface CrestParams {
	ridge: SeaLine
	alongKm: number
	grain: Grain
}

export interface RaiseRisesParams {
	mesh: SphereMesh
	seed: number
	ridges: SeaLine[]
	thin: Float32Array
	rough: number
}

export interface RiseVentsParams {
	mesh: SphereMesh
	seed: number
	ridges: SeaLine[]
}

export type RiseVents = Vent[]
