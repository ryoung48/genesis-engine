import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"

export type StrengthQuery = {
	state: GameState
	empire: number
	system: number
}

export type VisibleQuery = {
	state: GameState
	viewer: number
	fleet: Fleet
}
