import type { Stroke } from "@/model/geography/episodic-lid/strokes/types"
import type { Island } from "@/model/geography/lid/islands/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface IslesShoreParams {
	mesh: SphereMesh
	seed: number
	islands: Island[]
}

export interface DrawIsleParams {
	rng: () => number
	radiusKm: number
}

export type Isle = Stroke[]
