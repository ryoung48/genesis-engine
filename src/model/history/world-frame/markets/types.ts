import type { ProvinceGraph } from "@/model/history/record/types"

export interface MarketsParams {
	graph: ProvinceGraph
	urbanPopulation: Float32Array
	provinceNation: Int32Array
}
