import type { Chain, EventOutcome } from "@/model/starreach/events/types"
import type { GameState } from "@/model/starreach/state/types"

export type FinishParams = {
	state: GameState
	chain: Chain
	outcome: EventOutcome
}
