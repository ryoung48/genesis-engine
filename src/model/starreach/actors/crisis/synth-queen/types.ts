import type { CrisisPathsState } from "@/model/starreach/crisis-paths/types"
import type { CrisisRecord } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type RecordRef = StateRef & {
	record: CrisisRecord
}

export type QueenRef = RecordRef & {
	queen: CrisisPathsState["queen"]
}

export type ArmParams = RecordRef & {
	system: number
}
