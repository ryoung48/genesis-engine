import type { GameState } from "@/model/starreach/state/types"

export type StatParams = {
	state: GameState
	empire: number
}

export type ObjectiveParams = StatParams & {
	objective: string
}

export type CountParams = ObjectiveParams & {
	amount: number
}

export type TraditionCountParams = StatParams & {
	tree: string
}
