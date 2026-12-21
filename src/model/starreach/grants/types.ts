import type { GameState } from "@/model/starreach/state/types"
import type { FlatGrantRow, IncomeGrantRow } from "@/model/starreach/tables/types"

export type ApplyGrantsParams = {
	state: GameState
	empire: number
	income: readonly IncomeGrantRow[]
	flat: readonly FlatGrantRow[]
}

export type IncomeAmountParams = {
	net: number
	grant: IncomeGrantRow
}
