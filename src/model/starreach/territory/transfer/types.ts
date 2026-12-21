import type { GameState } from "@/model/starreach/state/types"

export type SystemTransferRef = {
	state: GameState
	system: number
	to: number
}

export type EmpireTransferRef = {
	state: GameState
	from: number
	to: number
}
