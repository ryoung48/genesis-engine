import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"

export type LimitParams = {
	state: GameState
	fleet: Fleet
}

export type UsedParams = {
	state: GameState
	empire: number
	ships: readonly Ship[]
}

export type JoinParams = LimitParams & {
	joining: readonly Ship[]
}
