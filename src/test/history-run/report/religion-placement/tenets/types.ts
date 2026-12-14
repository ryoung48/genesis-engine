import type { GenesisWorld } from "@/model/pipelines/types"

export interface TenetsReportParams {
	world: GenesisWorld
}

export interface TenetTypeReport {
	type: string
	religions: number
	homelandRate: number
	syncretismRate: number
	shares: Record<string, number>
}

export interface TenetsReport {
	religions: number
	homelandRate: number
	syncretismRate: number
	perType: TenetTypeReport[]
	stageMs: { tenets: number }
	pairs: PairReport
}

export interface PairStats {
	pairs: number
	meanSharedTenets: number
}

export interface PairReport {
	sameFamily: PairStats
	crossFamily: PairStats
}

export interface RulesHoldParams {
	world: GenesisWorld
	religion: number
	key: string
}
