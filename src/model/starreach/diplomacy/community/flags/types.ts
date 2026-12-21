import type { GameState } from "@/model/starreach/state/types"

export type FlagRef = {
	state: GameState
	flag: string
}

export type TimedFlagRef = FlagRef & {
	days: number
}

export type StateRef = {
	state: GameState
}
