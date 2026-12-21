import type { GameState } from "@/model/starreach/state/types"

export type Offer = {
	target: number
	preset: string
}

export type TargetParams = {
	state: GameState
	empire: number
	target: number
}

export type EmpireParams = {
	state: GameState
	empire: number
}

export type OfferParams = {
	state: GameState
	overlord: number
	target: number
	preset: string
}

export type WeightedParams = TargetParams & {
	accepts: (params: OfferParams) => boolean
}
