import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type SystemRef = {
	state: GameState
	system: number
}

export type FleetRef = {
	state: GameState
	fleet: number
}

export type TargetParams = {
	state: GameState
	from: number
}
