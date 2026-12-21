import type { WarGoalKind } from "@/model/starreach/tables/types"

export type GoalRef = {
	goal: WarGoalKind
}

export type OfferGoalRef = GoalRef & {
	offer: string
}
