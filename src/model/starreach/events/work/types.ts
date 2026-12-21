import type { Chain } from "@/model/starreach/events/types"
import type { Leader } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"

export type DaysParams = {
	level: number
	scientist: number
}

export type LeaderChainParams = {
	state: GameState
	chain: Chain
	leader: Leader
}
