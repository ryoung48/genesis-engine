import type { Colony } from "@/model/starreach/colonies/types"
import type { ConditionContext } from "@/model/starreach/conditions/types"
import type { GameState } from "@/model/starreach/state/types"
import type { JobSwap } from "@/model/starreach/tables/types"

export type VariantQuery = {
	state: GameState
	colony: Colony
}

export type SwapQuery = {
	swaps: readonly JobSwap[]
	context: ConditionContext
}

export type VariantAmounts = {
	produces: Record<string, number>
	upkeep: Record<string, number>
	amenities: number
}
