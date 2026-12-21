import type { Chain } from "@/model/starreach/events/types"
import type { GameState } from "@/model/starreach/state/types"

export type OutcomeParams = {
	state: GameState
	chain: Chain
}
