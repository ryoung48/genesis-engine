import type { Crafts } from "@/model/society/economy/trade-profile/crafts/types"
import type {
	SourceScope,
	SupplyState,
} from "@/model/society/economy/trade-profile/supply/types"

export type ImportReason = "food" | "need" | "luxury" | "ingredient"

export type ImportScope = Exclude<SourceScope, "own" | "none">

export interface ImportEntry {
	good: number
	reason: ImportReason
	partner: number
	scope: ImportScope
	decimas: number
}

export interface ImportsParams {
	state: SupplyState
	settlements: Int32Array
	tier: Uint8Array
	foodImporter: Uint8Array
	techLevel: Float32Array
	crafts: Crafts
}

export interface SettlementImportsParams {
	params: ImportsParams
	province: number
}

export interface AddImportParams {
	state: SupplyState
	province: number
	good: number
	reason: ImportReason
	into: ImportEntry[]
}

export interface BestSourceParams {
	state: SupplyState
	province: number
	candidates: readonly number[]
	score: (good: number) => number
}
