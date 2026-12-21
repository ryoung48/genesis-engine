import type { GameState } from "@/model/starreach/state/types"
import type { ModifierEntry, TraditionRow, TraditionTree, TraditionVariant } from "@/model/starreach/tables/types"

export type EmpireTraditions = {
	trees: string[]
	taken: string[]
	perks: string[]
	marks: string[]
}

export type AdoptTraditionCommand = {
	kind: "adopt-tradition"
	empire: number
	tree: string
}

export type TakeTraditionCommand = {
	kind: "take-tradition"
	empire: number
	tradition: string
}

export type TakeAscensionPerkCommand = {
	kind: "take-ascension-perk"
	empire: number
	perk: string
}

export type TraditionCommand = AdoptTraditionCommand | TakeTraditionCommand | TakeAscensionPerkCommand

export type TraditionRejection =
	| "invalid-empire"
	| "unknown-tree"
	| "tree-unavailable"
	| "tree-adopted"
	| "tree-not-adopted"
	| "unknown-tradition"
	| "tradition-taken"
	| "tradition-locked"
	| "unknown-perk"
	| "perk-taken"
	| "perk-unavailable"
	| "no-perk-slot"
	| "no-unity"

export type TraditionResult = { accepted: true } | { accepted: false; reason: TraditionRejection }

export type TraditionParams = {
	state: GameState
	command: TraditionCommand
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type TreeRef = EmpireRef & {
	tree: TraditionTree
}

export type FinishedParams = {
	traditions: EmpireTraditions
	tree: TraditionTree
}

export type RowRef = EmpireRef & {
	row: TraditionRow
}

export type VariantParams = EmpireRef & {
	entries: ModifierEntry[]
	variants: TraditionVariant[]
}

export type TreeIdParams = {
	id: string
}
