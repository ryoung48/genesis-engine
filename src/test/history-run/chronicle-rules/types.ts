import type { SteeringTargets } from "@/model/history/chronicle/steering/types"
import type { ChronicleGraph } from "@/model/history/chronicle/types"

export interface LatticeParams {
	count: number
	chord: boolean
}

export interface RunRulesParams {
	graph: ChronicleGraph
	seed: number
	untilYear: number
}

export interface ObjectiveInput {
	hist: Float64Array
	total: number
	realms: number
	targets: SteeringTargets
}
