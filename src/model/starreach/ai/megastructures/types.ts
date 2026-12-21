import type { BudgetCategory } from "@/model/starreach/ai/budget/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type ReserveParams = EmpireParams & {
	category: BudgetCategory
	cost: Record<string, number>
}

export type FamilyParams = {
	family: string
}

export type CandidateParams = EmpireParams & {
	family: string
}

export type SiteWeightParams = CandidateParams & {
	system: number
}
