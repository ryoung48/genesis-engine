import type { GenesisProvinces } from "@/model/society/types"

export interface StatehoodDatesParams {
	masks: Uint8Array[]
	years: number[]
	graph: Pick<GenesisProvinces, "count" | "adjOffset" | "adjList">
	seed: number
}

export interface HopsParams {
	graph: StatehoodDatesParams["graph"]
	first: Int32Array
	anchor: number
}
