import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface RiverStrand {
	/** Points down the middle of the water, on the unit sphere */
	points: Vec3[]
	/** Unit vectors to the left of the flow */
	across: Vec3[]
	/** Half the water's width, in radians */
	halfWidths: number[]
	/** How far sand reaches from the middle of the water to each side, in radians */
	sandLeft: number[]
	sandRight: number[]
	/** 0 for the smallest river drawn to 1 for the largest */
	sizes: number[]
	elevations: number[]
	regimes: number[]
}

export interface RiverCourseParams {
	lines: RiverVertex[][]
	minFlow: number
	maxFlow: number
}

export interface RiverCourse {
	points: Vec3[]
	/** Full width of the water, in radians */
	widths: number[]
	sizes: number[]
	flatness: number[]
	elevations: number[]
	regimes: number[]
}

export interface RiverPath {
	points: Vec3[]
	/** Arc length from the source to each point, in radians */
	distances: number[]
}

export interface PathSampleParams {
	path: RiverPath
	distance: number
}

export interface PathSample {
	point: Vec3
	/** Unit vector down the river */
	along: Vec3
	/** Unit vector across the river, to the left of its flow */
	across: Vec3
	/** Position among the river's vertices, counted in vertices */
	at: number
}

export interface RiverBend {
	from: number
	to: number
	/** How far the bend swings to the left of the river, in radians; negative swings right */
	swing: number
	/** How far the bend leans down the river, as a share of its swing */
	lean: number
	/** 1 on level ground, falling towards 0 as the river steepens */
	flatness: number
}

export interface CourseParams {
	line: RiverVertex[]
	/** Where the first and last points belong, once the rivers they meet have been placed */
	source: Vec3
	mouth: Vec3
	seed: number
	sizeOf: (flow: number) => number
}

export interface BendsParams extends CourseParams {
	path: RiverPath
}

export interface InterpolateParams {
	values: number[]
	at: number
}

export interface ReachParams {
	course: RiverCourse
	from: number
	to: number
}

export interface ReachEndParams {
	course: RiverCourse
	from: number
	length: number
}

export interface ArmParams {
	reach: RiverCourse
	/** How far the arm eases to the left of the river, in radians */
	offset: number
	/** Width of the arm at both ends and in the middle, against the whole river's */
	end: number
	width: number
}

export interface PartParams {
	reach: RiverCourse
	seed: number
	salt: number
	depth: number
}

export interface PartedParams {
	course: RiverCourse
	seed: number
	depth: number
}

export interface BetweenParams {
	range: { min: number; max: number }
	/** 0 to 1 */
	roll: number
}

export interface WaveParams {
	/** Distance down the river, in wavelengths */
	turn: number
	/** 0 to 1; tells one river's irregularities from another's */
	phase: number
}

export interface StrandParams {
	course: RiverCourse
	phase: number
}

export interface MeetingParams {
	strands: RiverStrand[]
	/** Where the shared vertex was before the river was bent */
	vertex: Vec3
	/** The next vertex of the river that joins or leaves here */
	from: Vec3
}
