import type { GameState } from "@/model/starreach/state/types"

export type BodyContextParams = {
	state: GameState
	body: number
	deposits: readonly string[]
}
