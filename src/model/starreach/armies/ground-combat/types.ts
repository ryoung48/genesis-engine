import type { SharedRng } from "@/model/shared/random/rng"
import type { Army } from "@/model/starreach/armies/types"
import type { ModsCache } from "@/model/starreach/armies/roster/types"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"

export type MoraleParams = {
	army: Army
	mods: ModifierSet
}

export type DamageParams = {
	army: Army
	mods: ModifierSet
}

export type RollParams = DamageParams & {
	rng: Pick<SharedRng, "uniform">
}

export type Strike = {
	attacker: Army
	target: Army
	damage: number
	moraleMult: number
}

export type PresentParams = {
	state: GameState
	colony: number
}

export type StrikesParams = {
	state: GameState
	present: readonly Army[]
	cache: ModsCache
	rng: Pick<SharedRng, "uniform" | "weightedChoice">
}

export type ApplyStrikesParams = {
	strikes: readonly Strike[]
}

export type EngagedParams = {
	state: GameState
}

export type WidthParams = {
	state: GameState
	colony: number
}

export type FrontParams = WidthParams & {
	armies: readonly Army[]
}

export type FoesParams = {
	state: GameState
	army: Army
	armies: readonly Army[]
}

export type CollateralParams = {
	state: GameState
	colony: number
	strikes: readonly Strike[]
	cache: ModsCache
	rng: Pick<SharedRng, "random" | "randint">
}
