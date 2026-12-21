import type { SharedRng } from "@/model/shared/random/rng"
import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type DevastationRef = {
	state: GameState
	colony: number
}

export type DevastationChange = DevastationRef & {
	amount: number
}

export type RuinParams = {
	state: GameState
	colony: Colony
	rng: Pick<SharedRng, "random" | "randint">
}

export type CollateralKillParams = RuinParams & {
	damage: number
}

export type RemoveParams = Pick<RuinParams, "colony" | "rng">

export type CullParams = {
	colony: Colony
	amount: number
}
