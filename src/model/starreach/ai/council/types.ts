import type { Leader } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"
import type { CouncilSeatRow } from "@/model/starreach/tables/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type SeatParams = EmpireParams & {
	row: CouncilSeatRow
}

export type LeaderRef = {
	leader: Leader
}

export type PickParams = {
	candidates: Leader[]
}
