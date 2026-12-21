import type { Colony } from "@/model/starreach/colonies/types"
import type { Species } from "@/model/starreach/species/types"
import type { GameState } from "@/model/starreach/state/types"

export type FoundingRule = "split" | "machine"

export type CreateParams = {
	state: GameState
	from: number
	systems: number[]
	founder: number
	rule: FoundingRule
}

export type FoundingParams = {
	state: GameState
	founder: number
	rule: FoundingRule
}

export type FoundingGovernmentParams = {
	state: GameState
	from: number
	rule: FoundingRule
	species: Species
	colonies: Colony[]
}

export type ColoniesRef = {
	state: GameState
	colonies: Colony[]
}

export type EthicWeightsParams = {
	colonies: Colony[]
}

export type ShareParams = {
	state: GameState
	from: number
	colonies: Colony[]
}

export type MoveParams = {
	state: GameState
	empire: number
	systems: number[]
}

export type TakeStockParams = {
	state: GameState
	from: number
	fraction: number
}

export type StockShare = Record<string, number>
