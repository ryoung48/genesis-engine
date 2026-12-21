import type { GameState } from "@/model/starreach/state/types"

export type StepRef = {
	state: GameState
}

export type SystemRef = {
	state: GameState
	system: number
}

export type OwnerSystemRef = SystemRef & {
	owner: number
}

export type ClearRef = SystemRef & {
	occupier: number
}
