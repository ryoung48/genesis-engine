import type { GameState } from "@/model/starreach/state/types"

export type RiseRef = {
	state: GameState
	empire: number
}

export type FallRef = {
	state: GameState
	restore: boolean
}

export type AuthorityRef = {
	state: GameState
	amount: number
}

export type CharterRef = {
	state: GameState
	empire: number
	granted: boolean
}

export type CrusadeRef = {
	state: GameState
	target: number
}

export type HolderRef = {
	state: GameState
	empire: number
}
