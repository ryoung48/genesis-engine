import type { GameState } from "@/model/starreach/state/types"

export type PrivilegeRef = {
	state: GameState
	empire: number
}

export type StateRef = {
	state: GameState
}
