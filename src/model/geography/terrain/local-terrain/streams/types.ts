import type { Ground } from "@/model/geography/terrain/local-terrain/ground/types"
import type {
	GridSpec,
	LatticeSpec,
} from "@/model/geography/terrain/local-terrain/lattice/types"
import type {
	Channels,
	RiverCourse,
} from "@/model/geography/terrain/local-terrain/waterways/types"
import type { SimplexNoise } from "@/model/shared/math/simplex-noise"

export interface StreamsParams {
	seed: number
	noise: SimplexNoise
	lattice: LatticeSpec
	grid: GridSpec
	heights: Float32Array
	drainage: Float32Array
	targetKm: Float32Array
	ground: Ground
	channels: Channels
}

export interface CourseLinesParams {
	grid: GridSpec
	runs: [RiverCourse, number, number][]
	placeOf: (point: ArrayLike<number>) => { i: number; j: number }
}

export interface SmoothLineParams {
	x: number[]
	y: number[]
	widths: number[]
}
