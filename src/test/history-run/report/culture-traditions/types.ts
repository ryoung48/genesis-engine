import type { GenesisWorld } from "@/model/pipelines/types"

export interface TraditionsReportParams {
	world: GenesisWorld
}

export interface TraditionPairStats {
	pairs: number
	meanSharedTraditions: number
}

export interface TraditionsReport {
	cultures: number
	ethosShares: Record<string, number>
	countShares: number[]
	meanTraditions: number
	gatedShare: number
	pairs: {
		sameHeritage: TraditionPairStats
		crossHeritage: TraditionPairStats
	}
	traditionShares: Record<string, number>
	stageMs: number
}
