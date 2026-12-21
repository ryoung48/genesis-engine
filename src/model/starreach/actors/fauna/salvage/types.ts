import type { FaunaFleetRecord } from "@/model/starreach/actors/fauna/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"

export type AliveParams = {
	state: GameState
	fleet: Fleet
}

export type PayParams = {
	state: GameState
	record: FaunaFleetRecord
	amount: number
}
