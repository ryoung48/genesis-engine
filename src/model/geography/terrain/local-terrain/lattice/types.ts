import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface LatticeSpec {
	radiusKm: number
	// Tiles along one side of a cube face
	tiles: number
}

export interface LatticePlace {
	face: number
	i: number
	j: number
}

export interface PlaceParams {
	spec: LatticeSpec
	point: ArrayLike<number>
	face: number
}

export interface GridSpec extends LatticePlace {
	columns: number
	rows: number
	// Lattice points between two neighbouring points of the grid
	stride: number
}

export interface GridParams {
	spec: LatticeSpec
	grid: GridSpec
}

export interface GridPointsParams extends GridParams {
	// How far each point lies off the even grid, or null
	jitter: GridJitter | null
}

export interface PointParams {
	spec: LatticeSpec
	place: LatticePlace
}

export interface WritePointParams extends PointParams {
	out: Float64Array | number[]
	// Where the point's three numbers go
	at: number
}

export interface AlongParams {
	point: ArrayLike<number>
	axis: Vec3
}

export interface GridJitter {
	x: Float32Array
	y: Float32Array
}

export interface GridMetric {
	// Length in km of a step (x, y) of the grid is hypot(xx * x + xy * y, yy * y)
	xx: number
	xy: number
	yy: number
	cellKm2: number
	spacingKm: number
}

export interface GridBounds {
	center: Vec3
	reach: number
}

export interface FaceWeightParams {
	spec: LatticeSpec
	// Half the width of the fade between two faces, in lattice points
	fade: number
	point: ArrayLike<number>
	weights: Float64Array
}

export interface ScatterParams {
	seed: number
	grid: GridSpec
}
