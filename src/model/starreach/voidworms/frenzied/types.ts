import type { GameState } from "@/model/starreach/state/types"
import type { FrenziedRecord } from "@/model/starreach/voidworms/types"

export type StateRef = {
	state: GameState
}

export type RecordRef = {
	state: GameState
	record: FrenziedRecord
}

export type EmpireRef = {
	state: GameState
	empire: number
}
