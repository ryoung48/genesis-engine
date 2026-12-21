import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type PatronRef = EmpireRef & {
	patron: string
}

export type DelveEncounterParams = EmpireRef & {
	rng: SharedRng
}
