import type {
	GroundNoise,
	GroundPoint,
} from "@/model/geography/terrain/local-terrain/ground/types"
import type { LocalTerrainWorld } from "@/model/geography/terrain/local-terrain/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export type LandmarkKind = "volcano" | "caldera" | "mesas" | "riverDelta"

// One of the world's landform markers, as the ground around it knows it
export interface Landmark {
	kind: LandmarkKind
	center: Vec3
	region: number
	reachKm: number
	// Heights of the ground around it and of its top, in km
	footKm: number
	topKm: number
	// From 0 to 1, so that no two look alike
	luck: number
}

export interface LandmarksParams {
	world: LocalTerrainWorld
}

export interface NearMarksParams {
	marks: Landmark[]
	center: readonly number[]
	// Both in globe radii
	reach: number
	radiusKm: number
}

export interface RaiseParams {
	mark: Landmark
	noise: GroundNoise
	radiusKm: number
	x: number
	y: number
	z: number
	out: GroundPoint
}

export interface FinishMarkParams {
	marks: Landmark[]
	noise: GroundNoise
	radiusKm: number
	points: Float64Array
	heights: Float32Array
	targetKm: Float32Array
	// Km to the nearest river's bank
	gapKm: Float32Array
}

// One point of the ground near a marker
export interface MarkSpot {
	mark: Landmark
	point: Vec3
	km: number
	// Direction from the marker, for noise that changes this often around it
	way: (often: number) => Vec3
	height: number
	target: number
	// Km to the nearest river's bank
	gap: number
}
