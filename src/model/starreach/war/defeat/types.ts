import type { GameState } from "@/model/starreach/state/types"

export type StepRef = {
	state: GameState
}

export type EmpireRef = {
	state: GameState
	empire: number
}
