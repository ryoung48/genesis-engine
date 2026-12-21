import type { ResourceId } from "@/model/starreach/economy/types"
import type { GameState } from "@/model/starreach/state/types"

export type MonthlyStore = {
	empire: number
	firstDay: number
	rows: number[][]
}

export type MonthlyRecordParams = {
	store: MonthlyStore
	state: GameState
	empire: number
}

export type MonthlySeries = {
	empire: number
	firstDay: number
	width: number
	resources: readonly ResourceId[]
	samples: Float64Array
}
