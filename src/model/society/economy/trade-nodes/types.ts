import type { SerializedRoutes } from "@/model/society/infrastructure/transport/types"
import type { GenesisProvinces } from "@/model/society/types"

// How the cheapest way along a link mostly travels.
export type TradeLinkKind = "land" | "river" | "sea"

export interface TradeNetworkParams {
	provinces: Pick<
		GenesisProvinces,
		"count" | "adjOffset" | "adjList" | "regionProvince"
	>
	// Region each province is measured from: its town, or its middle.
	places: Int32Array
	// Center province of each province's market, -1 for none.
	markets: Int32Array
	population: Float32Array
	urbanPopulation: Float32Array
	routes: SerializedRoutes | null
	riverId: Int32Array
	riverVisible: Uint8Array
	r_xyz: Float32Array
	planetRadiusKm: number
}

export interface TradeLink {
	// Nodes, from the one with less access to cities to the one with more.
	from: number
	to: number
	// Cost in kilometres of road that would cost the same.
	roadKm: number
	kind: TradeLinkKind
}

export interface TradeNetwork {
	// Center province of each node's market.
	centers: Int32Array
	// Node of each province, -1 for none.
	nodeOf: Int32Array
	population: Float64Array
	townPopulation: Float64Array
	// Sorted so that every link into a node comes before the links out of it.
	links: TradeLink[]
}

export interface MarketOutputParams {
	network: TradeNetwork
	// Province × good, the part of its people who make it.
	goodShares: Float32Array
	population: Float32Array
	techLevel: Float32Array
	leaderLevel: number
}

export interface TradeFlowParams {
	network: TradeNetwork
	// Node × good: value made in the market, in any unit.
	made: Float64Array
}

export interface TradeFlows {
	// Node × good: value made in the market or brought to it.
	passing: Float64Array
	// Link × good: value arriving at the far end.
	carried: Float64Array
}

export interface ProvinceLeg {
	from: number
	to: number
	roadKm: number
	kind: TradeLinkKind
}

// From one market center to each of the others.
export interface Reach {
	roadKm: Float64Array
	// Index of the wettest leg on the way: land, river or sea.
	kind: Uint8Array
}

export interface LegGraph {
	// Legs of province p run from offset[p] to offset[p + 1].
	offset: Int32Array
	to: Int32Array
	roadKm: Float64Array
	kind: Uint8Array
}

export interface ReachParams {
	graph: LegGraph
	centers: Int32Array
}

export interface MarketPairsParams {
	legs: readonly ProvinceLeg[][]
	nodeOf: Int32Array
	count: number
}

export interface SpareParams {
	// Value the market has of each good, made there or brought in.
	has: Float64Array
	// Value of the food its people use.
	eaten: number
}
