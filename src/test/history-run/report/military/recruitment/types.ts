import type { MilitaryTotals } from "@/model/history/sim/engine/military/recruitment/types"
import type { HistoryState } from "@/model/history/sim/engine/state/types"

export interface RecruitmentCohort {
	realms: number
	population: number
	enrolled: number
	deployed: number
	enlistment: number
	enlistedShare: number
	budgetLimitedRealms: number
	logisticsLimitedRealms: number
	treasuryDebt: number
}

export interface RecruitmentRealm {
	nation: number
	government: string
	techLevel: number
	population: number
	surplus: number
	enrolled: number
	deployed: number
	targets: number
	eligible: number
	knee: number
	enlistment: number
	treasury: number
	pending: number
	budgetLimited: boolean
	logisticsLimited: boolean
}

export interface RecruitmentSnapshot {
	year: number
	totals: MilitaryTotals
	pending: number
	world: RecruitmentCohort
	cohorts: Record<string, RecruitmentCohort>
	top: RecruitmentRealm[]
	concentrationTop20: number
	lateTechLevelBand: number
}

export interface SnapshotParams {
	engine: HistoryState
	lateTechLevelBand: number
}

export interface CohortParams {
	realms: RecruitmentRealm[]
}
