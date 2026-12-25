import type {
	Point,
	Stroke,
} from "@/model/geography/episodic-lid/strokes/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Continent {
	centre: Vec3
	corners: Point[]
	bays: Stroke[]
	points: Stroke[]
	slivers: Stroke[]
}

export interface DrawContinentParams {
	rng: () => number
	centre: Vec3
	reachKm: number
}

export interface OutlineContinentsParams extends LandShape {
	mesh: SphereMesh
	seed: number
}

export interface ContinentOutline {
	inlandKm: Float32Array
	sliverKm: Float32Array
}

export interface CornersInsideParams {
	corners: Point[]
	at: Point
}
