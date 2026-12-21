import type { Colony, JobTable } from "@/model/starreach/colonies/types"
import type { ModifierSet, PopCategory } from "@/model/starreach/modifiers/types"
import type { AuthorityKind } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Stratum } from "@/model/starreach/colonies/types"

export type ResourceId =
	| "energy"
	| "minerals"
	| "food"
	| "alloys"
	| "consumer-goods"
	| "unity"
	| "trade"
	| "influence"
	| "physics"
	| "society"
	| "engineering"
	| "nebular-gas"
	| "lattice-crystals"
	| "volatile-particulates"
	| "void-ore"
	| "dark-flux"
	| "living-metal" // M27
	| "nanites" // M27
	| "advanced-logic" // M41
	| "entropy-crystals" // M43c
	| "minor-artifacts"

export type DeficitResource = "food" | "energy" | "consumer-goods" | "minerals" | "unity" | "trade"

export type ResourceStock = Record<ResourceId, number>

export type EmpireStock = {
	resources: ResourceStock
	net: ResourceStock
	spent: ResourceStock
	deficits: Record<DeficitResource, boolean>
	outposts: number
	stationIncome: ResourceStock
	shipUpkeep: ResourceStock
	leaderUpkeep: ResourceStock
	logisticUpkeep: ResourceStock
	edictUpkeep: ResourceStock
	armyUpkeep: ResourceStock
	tradeProduced: number
	pactTradeIncome: number
	unrestTradeUpkeep: number
	starbaseIncome: ResourceStock
	factionIncome: ResourceStock
	navalUpkeepMult: number
	budget: Record<string, number>
	budgetStarted: boolean
}

export type AutomationParams = {
	capacity: JobTable
	mods: ModifierSet
}

export type AutomatedFlowParams = {
	automated: JobTable
	mods: ModifierSet
	flows: ResourceStock
}

export type FillParams = {
	colony: Colony
	capacity: JobTable
}

export type FillResult = {
	filled: Record<string, number[]>
	unemployed: number[]
}

export type MaintenanceParams = {
	state: GameState
	colony: Colony
	fill: FillResult
}

export type TotalsParams = {
	filled: Record<string, number[]>
}

export type PopUpkeepParams = {
	mods: ModifierSet
	robotic: boolean
}

export type MultParams = {
	mods: ModifierSet
	job: string
	resource: string
}

export type ColonyFlowParams = {
	state: GameState
	colony: Colony
	flows: ResourceStock
	kind: AuthorityKind
	// [JUSTIFICATION] Only the colony panel asks for each job's flows; the monthly economy and income breakdowns need totals only.
	byJob?: Map<string, ResourceStock>
}

export type AddJobFlowParams = AddFlowParams & Pick<ColonyFlowParams, "byJob"> & { job: string }

export type RecordJobParams = Omit<AddJobFlowParams, "flows">

export type PopTermsParams = {
	upkeep: number
	mods: ModifierSet
	census: Record<PopCategory, number>
	flows: ResourceStock
	hedonist: boolean
	byJob: ColonyFlowParams["byJob"]
}

export type AddEmpireParams = {
	state: GameState
	share: ResourceStock
}

export type EmpireRefParams = {
	state: GameState
	empire: number
}

export type EmpireFlowParams = {
	state: GameState
	empire: number
	flows: ResourceStock
}

export type StructureUpkeepParams = {
	state: GameState
	colony: Colony
	flows: ResourceStock
	mods: ModifierSet
}

export type GroupAccessParams = {
	stratum: Stratum
	category: string
}

export type AddFlowParams = {
	flows: ResourceStock
	resource: string
	amount: number
}


export type HomeBodyParams = {
	state: GameState
	empire: number
}

export type SettleParams = {
	stock: EmpireStock
	flows: ResourceStock
	capAdd: number
	goodsCapAdd: number
	energyCapAdd: number // M47
	uncapped: readonly ResourceId[]
}

export type OutputKeysParams = {
	job: string
	resource: string
}

export type ProducedTradeParams = {
	stock: EmpireStock
	colonyTrade: number
}

export type BalanceTermsParams = {
	stock: EmpireStock
	resource: ResourceId
	megastructures: ResourceStock
	armyCost: number
}
