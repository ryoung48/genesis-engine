import type { GameState } from "@/model/starreach/state/types"

export type SystemValueRef = {
	state: GameState
	system: number
	owner: number
}

export type ShareRef = {
	state: GameState
	empire: number
	by: number[]
}
