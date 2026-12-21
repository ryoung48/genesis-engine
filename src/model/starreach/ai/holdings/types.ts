import type { HoldingRow } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Subject } from "@/model/starreach/diplomacy/subjects/types"

export type RecordParams = {
	state: GameState
	record: Subject
}

export type Choice = {
	colony: number
	row: HoldingRow
	worth: number
}
