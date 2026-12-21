import type { GameState } from "@/model/starreach/state/types"

export type DeclarationRef = {
	state: GameState
	target: number
}

export type LeaveRef = {
	state: GameState
	empire: number
}

export type LeaderRef = {
	state: GameState
	candidates: number[]
}
