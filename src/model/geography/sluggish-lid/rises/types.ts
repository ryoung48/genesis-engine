import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import type { SeaLine } from "@/model/geography/sluggish-lid/lines/types"
import type { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import type { Grain } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

type Widened<Shape> = {
	readonly [Key in keyof Shape]: Shape[Key] extends number
		? number
		: readonly [number, number]
}

export type RiseShape = Widened<typeof SLUGGISH_CONFIG.ridge>

export interface CrestParams {
	shape: RiseShape
	ridge: SeaLine
	alongKm: number
	grain: Grain
}

export interface RaiseRisesParams {
	shape: RiseShape
	mesh: SphereMesh
	seed: number
	ridges: SeaLine[]
	thin: Float32Array
	rough: number
}

export interface RiseVentsParams {
	shape: RiseShape
	mesh: SphereMesh
	seed: number
	ridges: SeaLine[]
}

export type RiseVents = Vent[]
