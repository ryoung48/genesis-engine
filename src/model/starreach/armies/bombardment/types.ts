import type { SharedRng } from "@/model/shared/random/rng"
import type { PlanetStatus } from "@/model/starreach/armies/types"
import type { Colony } from "@/model/starreach/colonies/types"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"
import type { StanceRow } from "@/model/starreach/tables/types"

export type Bombarded = {
	colony: number
	bomber: number
}

export type BombardStep = {
	state: GameState
}

export type StanceParams = {
	state: GameState
	empire: number
}

export type FleetPowerParams = {
	state: GameState
	fleet: Fleet
}

export type ColonyRef = {
	state: GameState
	colony: number
}

export type Bombardier = {
	empire: number
	colony: Colony
	power: number
	naval: number
}

export type ShipStrengthParams = {
	state: GameState
	empire: number
	ship: Ship
}

export type EfficiencyParams = {
	size: number
}

export type CollectParams = {
	state: GameState
	engaged: ReadonlySet<number>
}

export type StrikeParams = {
	state: GameState
	bombardier: Bombardier
	stance: StanceRow
	rng: Pick<SharedRng, "random" | "randint">
}

export type PlanetHitParams = {
	state: GameState
	colony: Colony
	power: number
	stance: StanceRow
}

export type ArmyHitParams = {
	state: GameState
	colony: Colony
	power: number
	stance: StanceRow
	health: number
}

export type KillPopsParams = {
	state: GameState
	colony: Colony
	stance: StanceRow
	status: PlanetStatus
	rng: StrikeParams["rng"]
}

export type RecoverParams = {
	state: GameState
	bombarded: ReadonlySet<number>
}

export type FractionParams = {
	fraction: number
}
