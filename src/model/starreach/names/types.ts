import type { GameState } from "@/model/starreach/state/types"

export type SystemNameParams = {
	state: GameState
	system: number
}

export type BodyNameParams = {
	state: GameState
	body: number
}
