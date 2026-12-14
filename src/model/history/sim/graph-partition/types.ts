export interface HslToRgbParams {
	h: number
	s: number
	l: number
}

export interface GeneratePartitionColorsParams {
	count: number
	rng: { random(): number }
}

export interface RgbToHslParams {
	r: number
	g: number
	b: number
}

export type GraphPartitionParams = {
	nodeCount: number
	adjOffset: Int32Array
	adjList: Int32Array
	active: Uint8Array
	targetCount: number
	seed: number
}

export interface PartitionAdjacencyParams {
	count: number
	assignment: Int32Array
	adjOffset: Int32Array
	adjList: Int32Array
}
export interface PartitionAdjacency {
	adjOffset: Int32Array
	adjList: Int32Array
}

export interface ShuffleActiveParams {
	rng: { randint(a: number, b: number): number }
	nodeCount: number
	active: Uint8Array
	activeCount: number
}

export interface SpacedSeedsParams {
	nodes: Int32Array
	nodeCount: number
	adjOffset: Int32Array
	adjList: Int32Array
	active: Uint8Array
	desiredCount: number
	spacing: number
}

export interface AllocateSeedsParams {
	weights: Float64Array
	capacity: Int32Array
	total: number
}

export type WeightedSeeding =
	| { kind: "fixed"; seeds: Int32Array }
	| {
			kind: "target"
			targetCount: number
			spacing: "hex" | "none"
			nodeWeight: Float64Array | null
	  }

export interface WeightedPartitionParams {
	nodeCount: number
	adjOffset: Int32Array
	adjList: Int32Array
	edgeCost: Float64Array
	active: Uint8Array
	transit: Uint8Array | null
	seeding: WeightedSeeding
	strength: "random" | "uniform"
	maxCost: number
	seed: number
}

export interface WeightedPartition {
	assignment: Int32Array
	seeds: Int32Array
	cost: Float64Array
	count: number
}

export interface QueueEntry {
	readonly cost: number
	readonly node: number
	readonly owner: number
}

export interface ComponentsParams {
	nodeCount: number
	adjOffset: Int32Array
	adjList: Int32Array
	active: Uint8Array
}
