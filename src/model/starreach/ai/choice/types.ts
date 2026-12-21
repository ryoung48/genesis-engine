import type { ConditionContext } from "@/model/starreach/conditions/types"
import type { Weight } from "@/model/starreach/tables/types"

export type Weighted = {
	id: string
	weight: Weight
}

export type BestParams = {
	context: ConditionContext
	options: readonly Weighted[]
}
