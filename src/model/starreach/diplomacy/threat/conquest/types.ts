import type { GameState } from "@/model/starreach/state/types"

export type WorthRef = {
	state: GameState
	victim: number
	systems: readonly number[]
}

export type SpreadRef = {
	state: GameState
	victim: number
	source: number
	worth: number
	multiplier: number
}

export type ReceiverRef = {
	state: GameState
	receiver: number
	victim: number
	source: number
}
