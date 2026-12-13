import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { GenesisProvinces } from "@/model/society/types"

export type MarketGraph = Pick<
	GenesisProvinces,
	"adjOffset" | "adjList" | "desolate"
>

export interface MarketsParams {
	graph: MarketGraph
	urbanPopulation: Float32Array
	provinceNation: Int32Array
}

export interface MarketLinksParams {
	provinceMarket: Int32Array
	provinces: Pick<
		GenesisProvinces,
		"adjOffset" | "adjList" | "desolate" | "seeds" | "count"
	>
	locations: Pick<
		GenesisLocations,
		"regionLocation" | "locationProvince" | "count"
	>
	mesh: Pick<SphereMesh, "r_xyz" | "regionArea" | "numRegions">
	settlementRegions: Int32Array | null
	planetRadiusKm: number
}

export interface MarketLinks {
	centers: Int32Array
	marketOfCenter: Int32Array
	linkOffset: Int32Array
	linkList: Int32Array
	linkDecimas: Float32Array
}
