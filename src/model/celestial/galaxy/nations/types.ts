export type TechScale = "early-ftl" | "established-ftl" | "mature-ftl"

export interface TechScaleProfile {
	homeworldSpacingLanes: number
	reachLanes: number
}

export interface LaneNetwork {
	adjOffset: Int32Array
	adjList: Int32Array
}

export interface BuildGalaxyNationsParams extends LaneNetwork {
	numSystems: number
	/** 1 = boundary/decorative ring system, excluded from nation claims. */
	r_edge: Uint8Array
	/** Habitability of each system's best natural homeworld, 0 for none. */
	homeworldHabitability: Uint8Array
	techScale: TechScale
	seed: number
}

export interface SelectHomeworldsParams extends LaneNetwork {
	r_edge: Uint8Array
	homeworldHabitability: Uint8Array
	spacingLanes: number
	seed: number
}

export interface BlockNearbyParams extends LaneNetwork {
	start: number
	lanes: number
	blocked: Uint8Array
}

export interface GrowNationsParams extends LaneNetwork {
	r_edge: Uint8Array
	capitals: number[]
	reachLanes: number
	seed: number
}

export interface GalaxyNations {
	/** Nation index per system, -1 for edge and unclaimed systems. */
	assignment: Int32Array
	/** Capital system index per nation. */
	seeds: Int32Array
	/** System count per nation. */
	size: Int32Array
	/** Interleaved rgb (0-1) per nation. */
	colors: Float32Array
	count: number
}
