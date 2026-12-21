import type { GameState } from "@/model/starreach/state/types"
import type { HullId } from "@/model/starreach/tables/types"

export type OffspringDesignParams = {
	state: GameState
	empire: number
	hull: HullId
}
