import type { ResourceStock } from "@/model/starreach/economy/types"
import type { GameState } from "@/model/starreach/state/types"
import type { StarbaseConditionalProduce } from "@/model/starreach/tables/types"
import type { Starbase } from "@/model/starreach/starbases/types"

export type ScaleAddParams = {
	flows: ResourceStock
	amounts: Record<string, number>
	scale: number
}

export type CrewParams = {
	state: GameState
	flows: ResourceStock
	starbase: Starbase
}

export type BaseFlowParams = CrewParams & {
	mult: number
}

export type FlowsParams = {
	state: GameState
	empire: number
	naval: number
}

export type PlatformFlowParams = {
	state: GameState
	flows: ResourceStock
	starbase: Starbase
	scale: number
}

export type ConditionalParams = {
	state: GameState
	flows: ResourceStock
	starbase: Starbase
	rows: StarbaseConditionalProduce[]
}
