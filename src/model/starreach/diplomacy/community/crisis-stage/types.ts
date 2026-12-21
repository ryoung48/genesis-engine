import type { GameState } from "@/model/starreach/state/types"

export type StageRef = {
	state: GameState
	stage: number
}

export type CompareRef = {
	left: number
	cmp: string
	right: number
}
