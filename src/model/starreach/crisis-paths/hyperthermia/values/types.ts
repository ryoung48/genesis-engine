import type { Situation } from "@/model/starreach/situations/types"
import type { GameState } from "@/model/starreach/state/types"

export type ValuesRef = {
	state: GameState
	situation: Situation
}
