import type { GameState } from "@/model/starreach/state/types"

export type ChangeClassParams = {
	state: GameState
	body: number
	to: string
	clearBlockers: boolean
	rerollDeposits: boolean
}

export type BodyRef = {
	state: GameState
	body: number
}
