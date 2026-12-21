import type { SharedRng } from "@/model/shared/random/rng"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"
import type { CritterRarity } from "@/model/starreach/tables/types"

export type Critter = {
	empire: number
	rarity: CritterRarity
	country: string
	born: number
}

export type FleetCooldown = {
	fleet: number
	until: number
}

export type EmpireCooldown = {
	empire: number
	until: number
}

export type BioState = {
	critters: Critter[]
	fleetCooldowns: FleetCooldown[]
	empireCooldowns: EmpireCooldown[]
	captured: Record<CritterRarity, number>
	expired: number
}

export type EmpireParams = {
	state: GameState
	empire: number
}

export type RarityParams = {
	rng: SharedRng
	containment: boolean
}

export type SnareParams = EmpireParams & {
	fleet: Fleet
}

export type TargetParams = {
	state: GameState
	system: number
}
