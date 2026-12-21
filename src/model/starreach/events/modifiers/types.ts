import type { TimedModifier } from "@/model/starreach/events/types"
import type { GameState } from "@/model/starreach/state/types"

export type AddModifierParams = {
	state: GameState
	modifier: TimedModifier
}

export type StateRef = {
	state: GameState
}
