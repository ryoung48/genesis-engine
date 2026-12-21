import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type SideParams = {
	state: GameState
	empire: number
}

export type WeightParams = {
	state: GameState
	empire: number
	champion: number
}
