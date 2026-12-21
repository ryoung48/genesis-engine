import type { CrisisRecord } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"
import type { CrisisTypeRow } from "@/model/starreach/tables/types"

export type StateRef = {
	state: GameState
}

export type RecordRef = {
	state: GameState
	record: CrisisRecord
}

export type FleetsParams = {
	state: GameState
	fleets: number
	empire: number
	system: number
	type: string
}

export type CreateParams = {
	state: GameState
	row: CrisisTypeRow
	system: number
}

export type RowRef = {
	type: string
}

export type PreyParams = {
	state: GameState
	from: number
	empire: number
}
