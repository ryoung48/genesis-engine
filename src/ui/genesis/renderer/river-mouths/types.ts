import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type {
	RiverCourseParams,
	RiverStrand,
} from "@/ui/genesis/renderer/river-course/types"

export interface RiverGround {
	mesh: Pick<
		SerializedGenesisWorld["mesh"],
		"numRegions" | "r_xyz" | "adjOffset" | "adjList"
	>
	isLand: Uint8Array
}

/** A strand that opens into the lakes and seas it meets */
export interface OpenStrand extends RiverStrand {
	/** 1 over land, falling to 0 inside standing water */
	opacities: number[]
	/** 0 far inland, rising to 1 at the shore and over water */
	nearness: number[]
	/** Region under each point */
	regions: number[]
}

export interface NearestParams {
	mesh: RiverGround["mesh"]
	point: Vec3
	/** Region to start looking from */
	start: number
}

export interface ReachWaterParams {
	lines: RiverVertex[][]
	ground: RiverGround
	regionAt: (lonDeg: number, latDeg: number) => number
}

export interface WithoutLoopsParams extends Omit<ReachWaterParams, "ground"> {
	bodies: Int32Array
}

export interface DryRun {
	/** First dry vertex after the lake */
	from: number
	/** First vertex past the run, or the line's length */
	to: number
}

export interface LineEndParams {
	line: number
	from: number
}

export interface WaterBesideParams {
	vertex: RiverVertex
	ground: RiverGround
	region: number
	/** Furthest the shore can be, as a share of the distance between the two region centres */
	limit: number
}

export interface TraceParams {
	rivers: RiverCourseParams
	ground: RiverGround
}

export interface Reach {
	/** First and last point */
	from: number
	to: number
	wet: boolean
}

export interface ReachesParams {
	wet: boolean[]
	distances: number[]
	halfWidths: number[]
	/** Body of water under each point */
	bodies: number[]
}

export interface ShoreParams {
	reaches: Reach[]
	index: number
	distances: number[]
}

export interface OpenedParams {
	strand: RiverStrand
	regions: number[]
	bodies: Int32Array
}

export interface IntoParams {
	/** Distance along the river from the shore, or null where there is none on that side */
	away: number | null
	/** Widening at the shore and where the fade ends */
	mouth: { shore: number; end: number }
}
