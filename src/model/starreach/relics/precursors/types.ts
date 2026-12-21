import type { GameState } from "@/model/starreach/state/types"

export type PrecursorSite = {
	id: string
	system: number
}

export type PrecursorRef = {
	state: GameState
	empire: number
	system: number
}
