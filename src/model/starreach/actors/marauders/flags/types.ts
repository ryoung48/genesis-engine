import type { MarauderFlagKind } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"

export type FlagRef = {
	state: GameState
	holder: number
	kind: MarauderFlagKind
}

export type RaiseParams = FlagRef & {
	days: number
}

export type StateRef = {
	state: GameState
}
