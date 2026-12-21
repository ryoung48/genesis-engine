import type { ResourceId } from "@/model/starreach/economy/types"
import type { ExplainLine, JobId, ModifierKey, ModifierScope } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"

export type DerivedKey =
	| `income:${ResourceId}`
	| `job-output:${JobId}`
	| "empire-size"
	| "naval-cap"
	| "fleet-power"
	| "research-speed"
	| "stability"
	| "happiness"
	| "amenities"
	| "amenities-use"
	| "habitability"
	| "pop-count"
	| "organic-pop-growth"
	| "pop-assembly"
	| "crime-level"
	| "deviancy-level"

export type ExplainKey = ModifierKey | DerivedKey

export type ExplainRequest = {
	scope: ModifierScope
	key: ExplainKey
}

export type ExplainQuery = ExplainRequest & {
	state: GameState
}

export type ExplainAnswer = ExplainRequest & {
	lines: ExplainLine[]
	total: number
}

export type FoldParams = {
	lines: readonly ExplainLine[]
	max: number
}
