import type { GameState } from "@/model/starreach/state/types"

export type SealWeightRef = {
	state: GameState
	empire: number
	system: number
}

export type SealEmpireRef = {
	state: GameState
	empire: number
}
