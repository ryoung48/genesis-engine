import type { GameState } from "@/model/starreach/state/types"
import type { FocusRow } from "@/model/starreach/tables/types"

export type FocusRef = {
	state: GameState
}

export type RowRef = {
	state: GameState
	row: FocusRow
}
