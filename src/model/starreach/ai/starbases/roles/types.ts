import type { AI_STARBASE_CONDITIONS } from "@/model/starreach/ai/starbases/conditions"
import type { Starbase } from "@/model/starreach/starbases/types"
import type { GameState } from "@/model/starreach/state/types"
import type { StarbaseBuildingRow, StarbaseTypeId, StarbaseTypeRow } from "@/model/starreach/tables/types"

export type TypeOf = Parameters<typeof AI_STARBASE_CONDITIONS.holds>[0]["typeOf"]

export type BaseParams = {
	state: GameState
	starbase: Starbase
}

export type ResolverParams = BaseParams & {
	typeOf: TypeOf
}

export type RowParams = ResolverParams & {
	row: StarbaseTypeRow
}

export type CountParams = {
	starbase: Starbase
	id: string
}

export type AllowedParams = {
	state: GameState
	starbase: Starbase
	row: StarbaseBuildingRow
}

export type EmpireCountParams = {
	state: GameState
	empire: number
	id: string
}

export type SeedParams = {
	state: GameState
	starbase: Starbase
	row: StarbaseTypeRow
	typeOf: TypeOf
}

export type RankedItem = {
	id: string
	priority: number
}

export type RankParams = {
	state: GameState
	items: readonly RankedItem[]
}

export type ScoredItem = {
	kind: "module" | "building"
	id: string
	value: number
}

export type CachedType = StarbaseTypeId | undefined
