export type TechScale = "early-ftl" | "established-ftl" | "mature-ftl"

export interface LaneNetwork {
	adjOffset: Int32Array
	adjList: Int32Array
}

export interface BuildGalaxyNationsParams extends LaneNetwork {
	/** Which systems sit side by side on the map, whether or not a lane joins
	 * them. */
	mapNeighbors: LaneNetwork
	/** 1 = boundary/decorative ring system, excluded from nation claims. */
	r_edge: Uint8Array
	techScale: TechScale
	seed: number
}

export interface SelectCapitalsParams extends LaneNetwork {
	r_edge: Uint8Array
	mapNeighbors: LaneNetwork
	seed: number
}

export interface PlaceCapitalsParams extends LaneNetwork {
	candidates: number[]
	placed: number[]
	count: number
}

export interface FindNestedParams {
	assignment: Int32Array
	mapNeighbors: LaneNetwork
	count: number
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
