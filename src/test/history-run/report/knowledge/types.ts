import type { HistoryState } from "@/model/history/sim/engine/state/types"

export interface KnowledgeRealm {
	nation: number
	population: number
	techLevel: number
	government: string
	type: string
	surplus: number
}

export interface KnowledgeSnapshot {
	year: number
	population: number
	weightedTechLevel: number
	quantiles: number[]
	top: KnowledgeRealm[]
	cohorts: Record<
		string,
		{ population: number; realms: number; weightedTechLevel: number }
	>
	types: Record<
		string,
		{
			population: number
			realms: number
			weightedTechLevel: number
			quantiles: number[]
		}
	>
}

export interface SnapshotParams {
	engine: HistoryState
}
