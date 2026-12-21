import type { Shortage } from "@/model/starreach/shortages/types"
import type { GameState } from "@/model/starreach/state/types"

export type ShortageRef = {
	state: GameState
	shortage: Shortage
}
