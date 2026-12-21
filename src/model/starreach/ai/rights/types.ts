import type { SpeciesRights } from "@/model/starreach/pops/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type RightsParams = {
	state: GameState
	rights: SpeciesRights
}
