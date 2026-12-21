import type { MilitaryTotals } from "@/model/history/sim/engine/military/recruitment/types"
import type { HistoryState } from "@/model/history/sim/engine/state/types"

export interface RecruitmentCohort {
	realms: number
	population: number
	enrolled: number
	deployed: number
	professionalShare: number
	medianProfessionalShare: number
	actualLevyPopulationShare: number
	levyEligibility: number
	fundingCommitment: number
	remainingReadinessBudget: number
	ceilingBindings: number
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
	professionalShare: number
	uncappedTargets: number
	knee: number
	levyEligibility: number
	funding: number
	remainingBudget: number
	treasury: number
	pending: number
	safetyBinding: boolean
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
