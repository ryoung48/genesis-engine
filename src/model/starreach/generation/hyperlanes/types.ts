import type { SharedRng } from "@/model/shared/random/rng"
import type { SystemPositions } from "@/model/starreach/generation/placement/types"

export type PartitionMethod = "breadth_first" | "depth_first"

export interface PartitionRule {
	maxSystems: number
	minSystems: number
	minBridges: number
	maxBridges: number
	method: PartitionMethod
}

export interface HyperlaneConfig {
	maxHyperlaneDistance: number
	homeSystemPartitions: PartitionRule
	openSpacePartitions: PartitionRule
	hyperlaneGenRemovedMaxDist: number
	hyperlaneGenRemoveTooManyEdges: number
}

export interface HyperlaneParams {
	config: HyperlaneConfig
	positions: SystemPositions
	homes: Int32Array
	rng: SharedRng
	coreRadius: number
}

export interface HyperlaneGraph {
	lanes: Int32Array
	laneCount: number
	laneAdjOffset: Int32Array
	laneAdjList: Int32Array
	partitionOf: Int32Array
}

export interface CoreCrossingParams {
	positions: SystemPositions
	edge: Edge
	coreRadius: number
}

export interface Edge {
	a: number
	b: number
	length: number
}

export interface Adjacency {
	neighbors: Set<number>[]
}

export interface PartitionGrowth {
	method: PartitionMethod
	frontier: number[]
	head: number
	size: number
	target: number
}

export interface GrowStepParams {
	growth: PartitionGrowth
	partitionIndex: number
	partitionOf: Int32Array
	neighbors: readonly (readonly number[])[]
}

export interface PartitionParams {
	config: HyperlaneConfig
	homes: Int32Array
	neighbors: readonly (readonly number[])[]
	rng: SharedRng
}

export interface BridgeParams {
	config: HyperlaneConfig
	edges: readonly Edge[]
	partitionOf: Int32Array
	homeCount: number
	rng: SharedRng
}

export interface PruneParams {
	config: HyperlaneConfig
	kept: Edge[]
	systemCount: number
}

export interface DetourParams {
	adjacency: Adjacency
	from: number
	to: number
	maxHops: number
	scratch: { stamp: Int32Array; dist: Int32Array; round: number }
}

export interface ConnectParams {
	kept: Edge[]
	delaunay: readonly Edge[]
	systemCount: number
}
