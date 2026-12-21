import type { RecoveryResult } from "@/model/history/sim/engine/military/recovery/types"
import type { HistoryState } from "@/model/history/sim/engine/state/types"

export interface RecruitmentLimits {
	budget: boolean
	population: boolean
	logistics: boolean
}

export interface ShipLimits {
	budget: number
	sailors: number
}

export interface RecruitmentTargets {
	army: number
	// Share of the army that is paid professionals; the rest are levies.
	professionalShare: number
	safety: number
	knee: number
	limits: RecruitmentLimits
	uncapped: number
	levyEligibility: number
	funding: number
	budget: number
	remainingBudget: number
	// Yearly price of one soldier at home and on campaign.
	home: number
	campaign: number
	ships: number
	shipLimits: ShipLimits
	crew: number
	shipHome: number
	shipCampaign: number
	fleetCost: number
	militaryBudget: number
}

export interface RealmTargetCacheEntry {
	inputs: TargetParams
	targets: RecruitmentTargets
}

export interface Upkeep {
	army: number
	naval: number
}

export interface Bill {
	targets: RecruitmentTargets
	army: RecoveryResult
	ships: RecoveryResult
	expense: Upkeep
}

export interface NationParams {
	state: HistoryState
	nation: number
}

export interface DecommissionParams extends NationParams {
	targets: RecruitmentTargets
}

export interface ForceParams extends NationParams {
	soldiers: number
}

export interface TargetParams {
	manpower: number
	coastalManpower: number
	tribal: boolean
	techLevel: number
	surplus: number
	outputPerHead: number
	navalShare: number
}

export interface ReconcileParams {
	holdings: number
	targets: RecruitmentTargets
}

export interface RefillParams {
	share: number
	peace: number
	war: number
}

export interface TerritoryTargetParams extends NationParams {
	provinces: number[]
}

export interface StateParams {
	state: HistoryState
}

export interface MilitaryTotals {
	recruited: number
	casualties: number
	demobilized: number
	settled: number
	fiscalDiscrepancy: number
}
