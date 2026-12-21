import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import type { GameState } from "@/model/starreach/state/types"
import type { FederationCondition, FederationLawWeight } from "@/model/starreach/tables/types"

export type View = {
	context: EmpireContext | null
	power: Map<string, number>
}

export type Subject = {
	state: GameState
	federation: Federation
	viewer: number
	proposer: number
}

export type ConditionRef = Subject & {
	condition: FederationCondition
}

export type WeightRef = Subject & {
	weight: FederationLawWeight
}

export type TestRef = ConditionRef & {
	view: View
}
