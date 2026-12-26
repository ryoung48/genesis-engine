import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export type Point = readonly [number, number]

export interface Stroke {
	points: Point[]
	halfKm: number[]
}

export interface StrokeInsideParams {
	stroke: Stroke
	at: Point
}

export interface BentStrokeParams {
	rng: () => number
	from: Point
	heading: number
	lengthKm: number
	halfKm: readonly number[]
	bend: number
}

export interface PlaneParams {
	mesh: SphereMesh
	centre: Vec3
	turn: number
}

export type Plane = (region: number) => Point
