import type { GameState } from "@/model/starreach/state/types"

export type ForgerRef = {
	state: GameState
}

export type NeighborRule = {
	rank: number
	classId: string
}
