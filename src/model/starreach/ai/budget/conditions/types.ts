import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { Arkship } from "@/model/starreach/nomads/types"
import type { Starbase } from "@/model/starreach/starbases/types"
import type { GameState } from "@/model/starreach/state/types"
import type { BudgetCondition, BudgetValue } from "@/model/starreach/tables/types"

export type Facts = {
	state: GameState
	empire: number
	context: () => EmpireContext
	naval: () => number
	starbases: () => number
	colonies: () => number
	plans: () => number
	frontier: () => boolean
	exploitable: () => number
	bodies: () => number[]
	bases: () => BaseFact[]
	claims: () => boolean
	edictResources: () => Set<string>
}

export type BaseFact = {
	starbase: Starbase
	ring: boolean
	upgradable: boolean
}

export type FactsParams = {
	state: GameState
	empire: number
}

export type HoldsParams = {
	facts: Facts
	condition: BudgetCondition
}

export type ValueParams = {
	facts: Facts
	value: BudgetValue
}

export type PlanetScope = {
	body: number
	colony: number
}

export type BaseScope = {
	fact: BaseFact
}

export type SystemScope = {
	system: number
	base: Starbase | undefined
}

export type MegaScope = {
	family: string
	stage: string
	upgrading: boolean
}

export type Scope = { kind: "empire" } | ({ kind: "planet" } & PlanetScope) | ({ kind: "base" } & BaseScope) | ({ kind: "system" } & SystemScope) | ({ kind: "mega" } & MegaScope)

export type ScopedParams = HoldsParams & {
	scope: Scope
}

export type CompareParams = {
	left: number
	cmp: string
	right: number
}

export type ArkshipHoldsParams = { state: GameState; arkship: Arkship; condition: BudgetCondition }
