import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Corner {
	at: Vec3
	cells: [number, number, number]
}

export interface Edge {
	key: string
	corners: number[]
	cells: [number, number]
}

export interface Step {
	from: number
	to: number
	over: number
	under: number
	key: string
}

export interface Arc {
	track: Track
	overs: number[]
	unders: number[]
	lane: number
}

export interface PlateNet {
	seeds: Vec3[]
	arcs: Arc[]
	quiet: Track[]
}

export interface CellPairParams {
	a: number
	b: number
}

export interface NextStepParams {
	step: Step
	keepOver: boolean
}

export interface WalkParams {
	step: Step
	lengthKm: number
}

export interface LinkParams {
	corner: number
	points: Vec3[]
}

export interface PlanNetParams {
	seed: number
}
