import type { Raid } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Colony } from "@/model/starreach/colonies/types"
import type { Fleet } from "@/model/starreach/fleets/types"

export type StateRef = {
	state: GameState
}

export type RaidRef = {
	state: GameState
	raid: Raid
}

export type StartParams = {
	state: GameState
	clan: number
	target: number
	hirer: number
}

export type TargetParams = {
	state: GameState
	clan: number
	target: number
}

export type PayParams = {
	state: GameState
	raid: Raid
	resource: PayResource
}

export type PayResource = "energy" | "minerals" | "food"

export type TargetRef = {
	state: GameState
	target: number
}

export type HitParams = {
	state: GameState
	raid: Raid
	colony: Colony
}

export type EndParams = {
	state: GameState
	raid: Raid
}

export type SpeciesParams = {
	state: GameState
	speciesId: number
}

export type KillParams = {
	state: GameState
	colony: Colony
	count: number
	spared: boolean
}

export type DrivenParams = {
	state: GameState
	raid: Raid
	fleet: Fleet
}

export type BombardedParams = {
	state: GameState
	colony: number
	bomber: number
}
