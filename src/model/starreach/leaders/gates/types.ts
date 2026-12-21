import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { Leader } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ModifierGroup, Predicate, Weight } from "@/model/starreach/tables/types"

export type GateSubject = Pick<Leader, "class" | "ethic" | "traits" | "level" | "assignment" | "council" | "isRuler" | "isHeir">

export type GateScopeParams = {
	state: GameState
	empire: number
	subject: GateSubject
	pool: boolean
}

export type GateScope = GateScopeParams & {
	context: EmpireContext
}

export type HoldsParams = {
	scope: GateScope
	predicate: Predicate
}

export type WeightParams = {
	scope: GateScope
	weight: Weight
}

export type ResolveParams = {
	scope: GateScope
	group: ModifierGroup
}

export type ResolveSetParams = {
	scope: GateScope
	groups: readonly ModifierGroup[]
}

export type CompareParams = {
	left: number
	cmp: "=" | "<" | ">" | "<=" | ">=" | "!="
	right: number
}

export type GateContextParams = { state: GameState; empire: number }
