import type { SupplyState } from "@/model/society/economy/trade-profile/supply/types"

export interface CraftsParams {
	state: SupplyState
	settlements: Int32Array
	slots: Uint8Array
	techLevel: Float32Array
	coastal: Uint8Array
	neighbours: Int32Array
	neighbourCount: number
}

export interface Crafts {
	good: Int16Array
	recipe: Int8Array
}

export interface RecipeChoice {
	recipe: number
	locality: number
	own: number
}

export interface BestRecipeParams {
	state: SupplyState
	province: number
	good: number
	techLevel: number
	coastal: boolean
}

export interface PickParams {
	params: CraftsParams
	index: number
	made: Uint8Array
	owned: Uint8Array
}

export interface CraftPick {
	good: number
	recipe: number
}
