import type { SharedRng } from "@/model/shared/random/rng"
import type { Chain } from "@/model/starreach/events/types"
import type { GameState } from "@/model/starreach/state/types"
import type { EventOptionTemplate, EventRewardSpec } from "@/model/starreach/tables/types"

export type OptionRef = {
	state: GameState
	chain: Chain
	option: EventOptionTemplate
}

export type WeightsParams = {
	option: EventOptionTemplate
	level: number
}

export type RollOutcomeParams = {
	rng: SharedRng
	option: EventOptionTemplate
	level: number
}

export type BestParams = {
	state: GameState
	chain: Chain
}

export type EthicWeightParams = {
	state: GameState
	empire: number
	option: EventOptionTemplate
}

export type ExpectedParams = {
	option: EventOptionTemplate
	level: number
}

export type Expected = {
	gain: number
	loss: number
}

export type ContactRouteParams = {
	state: GameState
	chain: Chain
	stance: string
}

export type SpecRef = {
	spec: EventRewardSpec
}
