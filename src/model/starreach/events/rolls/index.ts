import { RNG } from "@/model/shared/random/rng"
import type { SharedRng } from "@/model/shared/random/rng"
import type { DiceParams, RollKeyParams } from "@/model/starreach/events/rolls/types"

function rng({ state, key }: RollKeyParams): SharedRng {
	return RNG.createStringRng({ seed: `${state.seed}:events:${key}` })
}

function dice({ state, key, min, max }: DiceParams): number {
	return rng({ state, key }).randint(min, max)
}

export const EVENT_ROLLS = { rng, dice }
