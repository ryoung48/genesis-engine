import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import type { GameState } from "@/model/starreach/state/types"

export type CentrifugeRef = {
	state: GameState
	record: PathRecord
}
