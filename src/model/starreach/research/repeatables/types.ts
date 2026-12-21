import type { GameState } from "@/model/starreach/state/types"

export type LevelParams = {
	state: GameState
	empire: number
	id: string
}

export type LevelCostParams = {
	id: string
	level: number
}
