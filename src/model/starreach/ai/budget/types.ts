import type { Command } from "@/model/starreach/commands/types"
import type { GameState } from "@/model/starreach/state/types"

export type BudgetCategory =
	| "ships"
	| "ship_upgrades"
	| "colonies"
	| "planets"
	| "starbases"
	| "stations"
	| "megastructures"
	| "megastructures_arkships"
	| "megastructures_waystations"
	| "megastructures_habitat"
	| "megastructures_hyper_relay"
	| "decisions"
	| "deposit_blockers"
	| "armies"
	| "edicts"
	| "leaders"
	| "traditions"
	| "terraforming"
	| "claims"
	| "operations"
	| "resolutions"
	| "agreement_proposals"
	| "trade"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type CostParams = EmpireParams & {
	category: BudgetCategory
	cost: Readonly<Record<string, number>>
}

export type ApplyParams = {
	state: GameState
	command: Command
	category: BudgetCategory
}

export type AvailableParams = EmpireParams & {
	category: BudgetCategory
	resource: string
}

export type Allocation = {
	id: string
	weight: number
	min: number
	max: number
}

export type AllocateParams = {
	income: number
	held: number
	stocks: Record<string, number>
	allocations: Allocation[]
}
