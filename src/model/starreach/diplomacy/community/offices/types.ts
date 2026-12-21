import type { GameState } from "@/model/starreach/state/types"

export type OfficeRef = {
	state: GameState
}

export type HolderRef = {
	state: GameState
	empire: number
}
