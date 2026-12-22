import type { GenesisPartition, GenesisProvinces } from "@/model/society/types"

export interface ComputeCulturesParams {
	provinces: Pick<
		GenesisProvinces,
		"count" | "desolate" | "adjOffset" | "adjList"
	>
	seed: number
	settledMask?: Uint8Array
	inhabited: Uint8Array
}

export interface CultureTraitsParams {
	partition: GenesisPartition
	provinces: Pick<GenesisProvinces, "count" | "adjOffset" | "adjList">
	inhabited: Uint8Array
	seed: number
}

export interface CultureColorsParams {
	cultures: Pick<GenesisPartition, "count">
	heritages: Pick<GenesisPartition, "assignment" | "colors">
	seed: number
}
