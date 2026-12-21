import type { SharedRng } from "@/model/shared/random/rng"
import type { GateScope } from "@/model/starreach/leaders/gates/types"
import type { Leader } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"

export type NegativeLeaderParams = {
	state: GameState
	empire: number
	leader: Leader
}

export type RollParams = {
	rng: SharedRng
}

export type YearlyParams = {
	state: GameState
	empire: number
	rng: SharedRng
}

export type GainParams = NegativeLeaderParams & {
	rng: SharedRng
}

export type DrawParams = {
	scope: GateScope
	rng: SharedRng
}

export type TierSumParams = {
	traits: readonly string[]
}
