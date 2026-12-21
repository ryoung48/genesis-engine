import type { GameState } from "@/model/starreach/state/types"

export type TargetParams = {
	state: GameState
	empire: number
	target: number
}

export type TargetOption = {
	system: number
	colonized: boolean
	score: number
	cost: number
}
