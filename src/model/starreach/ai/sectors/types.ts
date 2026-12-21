import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type ColonyStepParams = {
	state: GameState
	colony: Colony
}
