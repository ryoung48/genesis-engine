import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Route } from "@/model/society/infrastructure/transport/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface SupplyGraphParams {
	provinces: Pick<
		GenesisProvinces,
		"adjOffset" | "adjList" | "desolate" | "seeds" | "count"
	>
	sovereign: Int32Array
	locations: Pick<
		GenesisLocations,
		"regionLocation" | "locationProvince" | "count"
	>
	mesh: Pick<SphereMesh, "r_xyz" | "regionArea" | "numRegions">
	settlementRegions: Int32Array | null
	routes: readonly Route[]
	planetRadiusKm: number
}

export interface RegionPointParams {
	mesh: SupplyGraphParams["mesh"]
	region: number
}

export interface LinkParams {
	a: number
	b: number
	decimas: number
}

export interface SupplyGraph {
	count: number
	offset: Int32Array
	list: Int32Array
	decimas: Float64Array
}

export interface Nearest {
	source: Int32Array
	decimas: Float64Array
}

export interface Queue {
	keys: Float64Array
	values: Int32Array
	size: number
}

export interface EnqueueParams {
	queue: Queue
	key: number
	value: number
}

export interface SupplyState {
	graph: SupplyGraph
	queue: Queue
	exporter: Uint8Array
	provinceMarket: Int32Array
	outside: Nearest[]
	inMarket: Nearest[]
}

export interface SupplyStateParams {
	graph: SupplyGraph
	exporter: Uint8Array
	provinceMarket: Int32Array
}

export interface ExtendParams {
	state: SupplyState
	good: number
	provinces: readonly number[]
}

export interface RelaxParams {
	graph: SupplyGraph
	good: number
	provinceMarket: Int32Array
	scope: SearchScope
	nearest: Nearest
	seeds: readonly number[]
	queue: Queue
}

export type SearchScope = "market" | "outside"

export type SourceScope = "own" | "market" | "outside" | "none"

export interface Source {
	scope: SourceScope
	partner: number
	decimas: number
	weight: number
}

export interface SourceParams {
	state: SupplyState
	province: number
	good: number
}

export interface WeightParams {
	good: number
	decimas: number
}

export interface NeighboursParams {
	graph: SupplyGraph
	settlements: Int32Array
	count: number
}
