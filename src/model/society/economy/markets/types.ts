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
