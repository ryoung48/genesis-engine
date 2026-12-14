import type { TravelEdges } from "@/model/history/sim/travel-cost/types"

export interface Ancestry {
	predecessor: Int32Array
	contactYear: Int32Array
	startYear: number
}

export interface GrowParams {
	edges: TravelEdges
	parent: Int32Array
	parentCount: number
	perGroup: number
	nodeWeight: Float64Array | null
	spacing: "hex" | "none"
	population: Float32Array
	ancestry: Ancestry | null
	fixed: NestedGroups | null
	seed: number
}

export interface NestedGroups {
	assignment: Int32Array
	seeds: Int32Array
	count: number
}

export interface FallbackParams {
	params: GrowParams
	heap: Int32Array
	assignment: Int32Array
	seeds: number[]
}

export interface AncestorGroupParams {
	params: GrowParams
	heap: Int32Array
	anchor: number
}

export interface IdentitySeedsParams {
	sources: Int32Array
	seed: number
}

export interface IdentitySeeds {
	languageSeeds: Int32Array
	nameSeeds: Int32Array
}

export interface LayerPartitionParams {
	childToGroup: Int32Array
	seeds: Int32Array
	childAdjOffset: Int32Array
	childAdjList: Int32Array
	identity: IdentitySeeds
	colors: Float32Array
}
