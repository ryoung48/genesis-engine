import type { SharedRng } from "@/model/shared/random/rng"
import type { Hit } from "@/model/starreach/combat/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"

export type Exposure = {
	fleet: Fleet
	health: number
}

export type HealthSnapshot = Map<Ship, Exposure>

export type Retreat = {
	fleet: Fleet
	ships: Ship[]
}

export type SnapshotParams = {
	hits: readonly Hit[]
}

export type ChanceParams = {
	ship: Ship
	before: number
	hull: number
	mods: ModifierSet
	starReduction: number
	friendly: boolean
}

export type PickParams = {
	state: GameState
	before: HealthSnapshot
	modsOf: (fleet: Fleet) => ModifierSet
	rng: Pick<SharedRng, "uniform">
}

export type WithdrawParams = {
	state: GameState
	retreats: readonly Retreat[]
}

export type HavenParams = {
	state: GameState
	fleet: Fleet
}
