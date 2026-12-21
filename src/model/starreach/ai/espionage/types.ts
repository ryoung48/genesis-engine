import type { GameState } from "@/model/starreach/state/types"

export type TargetRef = {
	state: GameState
	empire: number
	target: number
}

export type EmpireRef = {
	state: GameState
	empire: number
}
