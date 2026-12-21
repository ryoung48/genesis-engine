import type { GameState } from "@/model/starreach/state/types"
import type { FaunaFleetRecord } from "@/model/starreach/actors/fauna/types"

export type TargetParams = {
	state: GameState
	record: FaunaFleetRecord
}
