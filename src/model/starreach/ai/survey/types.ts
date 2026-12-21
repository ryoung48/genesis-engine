import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"

export type ExtendParams = {
	state: GameState
	fleet: Fleet
}
