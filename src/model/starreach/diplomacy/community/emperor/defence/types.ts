import type { GameState } from "@/model/starreach/state/types"
import type { War } from "@/model/starreach/war/types"

export type StateRef = {
	state: GameState
}

export type WarRef = {
	state: GameState
	war: War
}
