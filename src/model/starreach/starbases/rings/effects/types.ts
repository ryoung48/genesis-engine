import type { Ring } from "@/model/starreach/starbases/rings/types"
import type { GameState } from "@/model/starreach/state/types"

export type RingStateParams = {
	state: GameState
	ring: Ring
}

export type RingOnly = {
	ring: Ring
}
