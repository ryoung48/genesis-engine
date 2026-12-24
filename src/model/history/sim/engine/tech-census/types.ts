import type { HistoryState } from "@/model/history/sim/engine/state/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface TechCensusParams {
	state: HistoryState
}

export interface CensusTarget {
	leaderLevel: number
	year: number
	provinces: Pick<
		GenesisProvinces,
		"count" | "desolate" | "adjOffset" | "adjList" | "waterAccess"
	>
	population: Float32Array
	sovereign: Int32Array
	foraging: Uint8Array
	urbanPopulation: Float32Array
	development: Float32Array
}

export interface AssignCensusParams {
	state: HistoryState
	target: CensusTarget
}
