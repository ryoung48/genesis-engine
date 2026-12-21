import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type ScoreParams = {
	state: GameState
	empire: number
	system: number
}

export type ConstructionOption = {
	score: number
	system: number
	body: number
}

export type NeededParams = {
	state: GameState
	empire: number
	produces: Record<string, number>
}
