import type { GameState } from "@/model/starreach/state/types"

export type HarvestParams = {
	state: GameState
	empire: number
	dna: string
}

export type CanHarvestParams = {
	state: GameState
	empire: number
}
