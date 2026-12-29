import type {
	GroundCells,
	GroundNoise,
	GroundSpot,
} from "@/model/geography/terrain/local-terrain/ground/types"
import type {
	GridSpec,
	LatticeSpec,
} from "@/model/geography/terrain/local-terrain/lattice/types"
import type { SpatialBins } from "@/model/geography/terrain/local-terrain/spatial-bins/types"
import type {
	DrawnRiver,
	LocalTerrainWorld,
} from "@/model/geography/terrain/local-terrain/types"
import type { MeanderLine } from "@/model/geography/terrain/local-terrain/waterways/meanders/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

// Middle lines of every river, from the globe's own drainage
export interface Waterways {
	// Where each river's points start; one longer than the number of rivers
	starts: Int32Array
	xyz: Float32Array
	flows: Float32Array
	bedKm: Float32Array
	// The river each one ends in, or -1
	joins: Int32Array
	// The river an arm of a delta leaves, or -1
	leaves: Int32Array
	bins: SpatialBins
	// Share of its flow that a river starts with, brought by the rivers that end in its first cell
	firstShare: Float32Array
}

export interface WaterwaysParams {
	world: LocalTerrainWorld
	cells: GroundCells
	rivers: DrawnRiver[]
}

export interface BedParams {
	world: LocalTerrainWorld
	cells: GroundCells
}

export interface RiverLine {
	points: Vec3[]
	flows: number[]
	regions: number[]
	beds: number[]
}

export interface SmallRiversParams extends BedParams {
	beds: Float32Array
}

export interface JoinParams {
	lines: RiverLine[]
	index: number
	byRegion: Map<number, RiverPoint[]>
	world: LocalTerrainWorld
}

export interface RiverPoint {
	line: number
	at: number
}

export interface CourseContext {
	waterways: Waterways
	lattice: LatticeSpec
	seed: number
	cells: GroundCells
	noise: GroundNoise
	courses: Map<number, RiverCourse | null>
}

export interface CourseParams {
	context: CourseContext
	river: number
}

// A river's true course: the globe's course with the bends its size gives it
export interface RiverCourse {
	xyz: Float64Array
	flows: Float32Array
	bedKm: Float32Array
	widthKm: Float32Array
	// Whether it ends in the sea
	atSea: boolean
	// Middle and reach of each run of segments, four numbers a run
	runs: Float32Array
}

export interface ChannelsParams {
	context: CourseContext
	grid: GridSpec
	// The grid's points, scattered or not
	points: Float64Array
	// How far from the bank a river of this width is still felt, in km
	reachOf: (widthKm: number) => number
}

export interface Channels {
	// Distance to the nearest bank in km, below 0 on the water
	gapKm: Float32Array
	flow: Float32Array
	bedKm: Float32Array
	widthKm: Float32Array
}

export interface ReachesParams {
	context: CourseContext
	grid: GridSpec
}

export interface MeetingParams {
	points: ArrayLike<number>
	downstream: RiverCourse
	// In globe radii
	reach: number
}

export interface LooksParams {
	context: CourseContext
	points: number[]
}

export interface SettleBedsParams {
	looks: GroundSpot[]
	beds: number[]
}

export interface AshoreParams {
	context: CourseContext
	line: MeanderLine
	looks: GroundSpot[]
}

// The part of a course on land, and whether it ends in the sea
export interface Ashore {
	from: number
	to: number
	atSea: boolean
}

export interface PartParams {
	line: MeanderLine
	from: number
	to: number
}

export interface CoursePoint {
	point: Vec3
	flow: number
	bed: number
}

export interface DistanceParams {
	xyz: ArrayLike<number>
	at: number
	point: ArrayLike<number>
}

export interface ValleyBendParams {
	context: CourseContext
	point: Vec3
}

export interface SkirtParams {
	context: CourseContext
	dense: number[]
}
