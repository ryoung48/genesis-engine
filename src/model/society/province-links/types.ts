import type { GenesisProvinces } from "@/model/society/types"

export interface ByLandParams {
	provinces: Pick<GenesisProvinces, "adjOffset" | "adjList" | "regionProvince">
	regionAdjOffset: Int32Array
	regionAdjList: Int32Array
}
