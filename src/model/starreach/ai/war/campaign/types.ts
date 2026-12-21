import type { Colony } from "@/model/starreach/colonies/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"
import type { War } from "@/model/starreach/war/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type WarParams = {
	state: GameState
	empire: number
	war: War
}

export type FleetTargetParams = {
	state: GameState
	empire: number
	system: number
}

export type TargetsParams = {
	state: GameState
	empire: number
	enemies: readonly number[]
}

export type PowerParams = {
	state: GameState
	colony: Colony
}

export type FleetsPowerParams = {
	state: GameState
	fleets: readonly Fleet[]
}

export type LandParams = {
	state: GameState
	empire: number
	target: Colony
	idle: readonly Fleet[]
}

export type InvadeParams = {
	state: GameState
	empire: number
	target: Colony
	lead: number
}
