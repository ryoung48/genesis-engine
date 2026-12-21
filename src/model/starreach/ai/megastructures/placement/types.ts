import type { GameState } from "@/model/starreach/state/types"

export type PlacementParams = {
	state: GameState
	empire: number
	family: string
	system: number
}

export type SystemEmpireParams = {
	state: GameState
	empire: number
	system: number
}
