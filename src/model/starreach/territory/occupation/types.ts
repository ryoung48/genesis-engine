import type { GameState } from "@/model/starreach/state/types"

export type SystemOccupation = {
	system: number
	owner: number
	occupier: number
}

export type SystemRef = {
	state: GameState
	system: number
}

export type HoldsRef = SystemRef & {
	empire: number
}

export type SetOccupationRef = SystemRef & {
	occupier: number
}
