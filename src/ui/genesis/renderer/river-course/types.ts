import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface RiverCourse {
	/** Points on the unit sphere, evenly spaced along the river */
	points: Vec3[]
	flows: number[]
	elevations: number[]
	regimes: number[]
}

export interface RiverCourseParams {
	lines: RiverVertex[][]
	minFlow: number
	maxFlow: number
}

export interface RiverSample {
	point: Vec3
	/** Unit vector across the river, to the left of its flow */
	across: Vec3
	/** Unit vector down the river */
	along: Vec3
	flow: number
	elevation: number
	regime: number
}

export interface SmoothedLineParams {
	line: RiverVertex[]
	anchored: boolean[]
}

export interface RiverPath {
	points: Vec3[]
	/** Arc length from the source to each point, in radians */
	distances: number[]
}

export interface RiverSampleParams {
	line: RiverVertex[]
	path: RiverPath
	distance: number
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
	flow: number
	elevation: number
	/** Whether the bend starts at a join or the river's source */
	joined: boolean
}

export interface BendParams {
	line: RiverVertex[]
	path: RiverPath
	anchors: number[]
	seed: number
}

export interface DisplaceParams {
	sample: RiverSample
	across: number
	along: number
}

export interface MainCourseParams {
	line: RiverVertex[]
	path: RiverPath
	bends: RiverBend[]
	seed: number
}

export interface WanderParams {
	distance: number
	/** 0 to 1; tells one river's irregularities from another's */
	phase: number
}

export interface MixParams {
	values: number[]
	index: number
}

export interface BetweenParams {
	range: { min: number; max: number }
	/** 0 to 1 */
	roll: number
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
	/** Share of the river's flow in this arm */
	share: number
}

export interface PartParams {
	reach: RiverCourse
	seed: number
	salt: number
}

export interface PartedParams {
	course: RiverCourse
	bends: RiverBend[]
	seed: number
	strongFlow: number
}
