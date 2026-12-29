import type {
	Ground,
	GroundCells,
	GroundNoise,
} from "@/model/geography/terrain/local-terrain/ground/types"
import type {
	GridJitter,
	GridSpec,
	LatticeSpec,
} from "@/model/geography/terrain/local-terrain/lattice/types"
import type { CourseContext } from "@/model/geography/terrain/local-terrain/waterways/types"

export interface CarveStage {
	stride: number
	rounds: number
	// Bumps that give water somewhere to start: length in km, and height against the stream slope
	bumps: { lengthKm: number; height: number }
}

export interface ValleyFields {
	grid: GridSpec
	heights: Float32Array
	drainage: Float32Array
	// Lift in km a round that holds the ground to the globe's height; empty where nothing finer will be cut
	push: Float32Array
}

export interface CarveParams {
	cells: GroundCells
	noise: GroundNoise
	lattice: LatticeSpec
	courses: CourseContext
	seed: number
	window: GridSpec
	stages: readonly CarveStage[]
	// The valleys a wider window has already cut, or null for the widest
	start: ValleyFields | null
}

export interface ResampleParams {
	values: Float32Array
	columns: number
	rows: number
	// Points of the new grid between two points of the old one
	factor: number
	grid: GridSpec
	jitter: GridJitter | null
}

export interface GatherParams {
	heights: Float32Array
	jitter: GridJitter
	grid: GridSpec
}

export interface BlurParams {
	values: Float32Array
	columns: number
	rows: number
	radius: number
}

export interface LowerBedsParams {
	bedKm: Float32Array
	targetKm: Float32Array
	inland: Float32Array
}

export interface FinishParams {
	cells: GroundCells
	noise: GroundNoise
	lattice: LatticeSpec
	courses: CourseContext
	grid: GridSpec
	heights: Float32Array
	topKm: number
}

export interface GroundSampler {
	ground: Ground
	grid: GridSpec
	jitter: GridJitter | null
}

export type LiftParams = Pick<ResampleParams, "values" | "jitter">
