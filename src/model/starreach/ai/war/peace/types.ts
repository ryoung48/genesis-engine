import type { GameState } from "@/model/starreach/state/types"
import type { War } from "@/model/starreach/war/types"

export type WarParams = {
	state: GameState
	empire: number
	war: War
}
