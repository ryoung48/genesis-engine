import type { Bypass } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"

export type LinkParams = {
	state: GameState
	a: number
	b: number
}

export type StateRef = {
	state: GameState
}

export type ConnectParams = LinkParams & {
	kind: Bypass["kind"]
}
