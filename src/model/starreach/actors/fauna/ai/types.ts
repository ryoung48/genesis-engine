import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type Target = {
	system: number
	threat: number
	hostile: boolean
	actor: number
}

export type PowerCache = {
	month: number
	threats: Map<number, number>
	empires: Map<number, number>
}

export type ClosedParams = {
	state: GameState
	empire: number
	system: number
}

export type HuntParams = {
	state: GameState
	empire: number
	target: Target
}
