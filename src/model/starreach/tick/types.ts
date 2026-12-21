import type { GameState } from "@/model/starreach/state/types"

export type TickParams = {
	state: GameState
}

export type AdvanceParams = {
	state: GameState
	days: number
}

export type CalendarDate = {
	year: number
	month: number
	dayOfMonth: number
}

export type DateOfParams = {
	day: number
}
