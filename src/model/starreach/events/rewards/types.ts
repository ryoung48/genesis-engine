import type { SharedRng } from "@/model/shared/random/rng"
import type { Chain, RewardResult } from "@/model/starreach/events/types"
import type { GameState } from "@/model/starreach/state/types"
import type { EventRewardSpec } from "@/model/starreach/tables/types"

export type AppliedReward = {
	result: RewardResult
	phrase: string
	slots: Record<string, string>
}

export type ApplyRewardParams = {
	state: GameState
	chain: Chain
	spec: EventRewardSpec
	level: number
	rng: SharedRng
}

export type ScaleParams = {
	level: number
	min: number
	max: number
}

export type ResourceRewardParams = {
	state: GameState
	chain: Chain
	resource: string
	level: number
}

export type ValueParams = {
	spec: EventRewardSpec
	level: number
}
