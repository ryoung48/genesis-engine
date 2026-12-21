import type { Starbase } from "@/model/starreach/starbases/types"
import type { GameState } from "@/model/starreach/state/types"
import type { StarbaseCondition, StarbaseTypeId, StarbaseWeight, Comparator } from "@/model/starreach/tables/types"

export type TypeOf = (starbase: Starbase) => StarbaseTypeId | undefined

export type BaseRef = {
	state: GameState
	starbase: Starbase
	typeOf: TypeOf
}

export type HoldsParams = BaseRef & {
	condition: StarbaseCondition
}

export type WeighParams = BaseRef & {
	weight: StarbaseWeight
}

export type CompareParams = {
	left: number
	cmp: Comparator
	right: number
}

export type SectorParams = BaseRef & {
	types: readonly StarbaseTypeId[]
}

export type ModuleCountParams = {
	starbase: Starbase
	module: string
}

export type BypassParams = {
	state: GameState
	system: number
	kind: string
}
