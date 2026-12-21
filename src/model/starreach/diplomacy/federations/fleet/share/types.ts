import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type DeductionRef = EmpireRef & {
	raw: number
}

export type ControlRef = EmpireRef & {
	fleet: Fleet
}

export type FleetFederationRef = {
	state: GameState
	id: number
}

export type SpeedRef = {
	state: GameState
	ship: Ship
	system: number
}
