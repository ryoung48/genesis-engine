import type { HistoryState } from "@/model/history/sim/engine/state/types"
import type { SharedRng } from "@/model/shared/random/rng"

export interface InitRaidParams {
	state: HistoryState
	rng: SharedRng
}

export interface RunRaidParams {
	state: HistoryState
	nation: number
	rng: SharedRng
}

export interface ScheduleRaidParams {
	state: HistoryState
	nation: number
	years: number
}

export interface RaidTarget {
	victim: number
	province: number
	// The raider's own province the party sets out from.
	origin: number
	// Province output times the chance of success.
	expected: number
	// The most raiders that can get there; infinite across a land border.
	lift: number
}

export interface RaidNationParams {
	state: HistoryState
	nation: number
}
