import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type ColonyRef = {
	state: GameState
	colony: Colony
}

export type LevelParams = ColonyRef & {
	happiness: readonly number[]
	stability: number
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type KindParams = {
	state: GameState
	empire: number
}

export type ActiveParams = ColonyRef & {
	id: string
}

export type AddParams = ColonyRef & {
	id: string
	days: number
}

export type DoublingParams = {
	value: number
	steps: readonly number[]
}

export type PulseParams = {
	state: GameState
	offset: number
}
