import type { Fleet } from "@/model/starreach/fleets/types"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { GameState } from "@/model/starreach/state/types"

export type ShipCloakParams = {
	state: GameState
	empire: number
	ship: Ship
}

export type FleetCloakParams = {
	state: GameState
	fleet: Fleet
}

export type StrengthParams = {
	strength: number
}
