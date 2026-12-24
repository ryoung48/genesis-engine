import type { HistoryState } from "@/model/history/sim/engine/state/types"
import type { GenerateGenesisWorldParams } from "@/model/pipelines/generate-world/types"
import type { GenesisWorld } from "@/model/pipelines/types"

export interface HistoryRunOptions {
	seed: number
	leaderLevel: number
	numPoints: number
	years: number
	summaryPath: string
	log: (line: string) => void
}

export interface EnvParams {
	env: Record<string, string | undefined>
	log: (line: string) => void
}

export interface YearReport {
	year: number
	tickMs: number
	frameMs: number
	nations: number
	activeWars: number
	activeRebelWars: number
	rebelStripedProvinces: number
	occupiedProvinces: number
	recordNations: number
	provinceEvents: number
	titleEvents: number
	wars: number
	diplomacyEvents: number
	population: number
}

export interface HistoryRunSummary {
	seed: number
	leaderLevel: number
	numPoints: number
	provinceCount: number
	generationMs: number
	initMs: number
	reports: YearReport[]
}

export interface CreateEngineParams {
	seed: number
	leaderLevel: number
	numPoints: number
	// [JUSTIFICATION] Omitted, wars use the tuned reach of 400 km.
	reachKm?: number
	// [JUSTIFICATION] Omitted, rebellions use the tuned cohesion step of 0.1.
	cohesionStep?: number
}

export interface BuildEngineParams extends CreateEngineParams {
	generate: (params: GenerateGenesisWorldParams) => GenesisWorld
}

export interface CreatedEngine {
	generated: GenesisWorld
	engine: HistoryState
	generationMs: number
	engineMs: number
}

export interface SiegeCalibrationScenario {
	terrain: number
	multiple: number
	ratio: number
	field: number
	median: number
	p99: number
	max: number
	failures: number
	storms: number
	outcomes: Record<string, number>
}
