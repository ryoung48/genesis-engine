import type { SharedRng } from "@/model/shared/random/rng"
import type { GateScope, GateSubject } from "@/model/starreach/leaders/gates/types"
import type { Leader } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"
import type { LeaderTrait, LeaderTraitTier } from "@/model/starreach/tables/types"

export type AgeParams = {
	state: GameState
	leader: Leader
}

export type CostParams = {
	level: number
}

export type LevelParams = {
	xp: number
}

export type DeathParams = {
	age: number
	lifespanBonus: number
}

export type AwardParams = {
	state: GameState
	empire: number
	leader: Leader
	amount: number
	choices: number
	rng: SharedRng
}

export type OfferParams = {
	state: GameState
	empire: number
	leader: Leader
	choices: number
	rng: SharedRng
}

export type ChoicesParams = {
	state: GameState
	empire: number
}

export type AllowedParams = {
	scope: GateScope
	row: LeaderTrait
}

export type TierRowsParams = {
	scope: GateScope
	tier: LeaderTraitTier
}

export type UpgradeRowsParams = {
	scope: GateScope
}

export type DrawTraitsParams = {
	state: GameState
	empire: number
	subject: GateSubject
	tier: LeaderTraitTier
	rng: SharedRng
	count: number
}

export type TierParams = {
	scope: GateScope
}

export type AdoptParams = {
	leader: Leader
	trait: string
}

export type PickParams = {
	scope: GateScope
	rows: readonly LeaderTrait[]
	rng: SharedRng
	count: number
}

export type LifespanParams = {
	state: GameState
	empire: number
	leader: Leader
}

export type HeldParams = {
	traits: readonly string[]
	tier: LeaderTraitTier
}

export type DestinyOfferParams = {
	scope: GateScope
	rng: SharedRng
}
