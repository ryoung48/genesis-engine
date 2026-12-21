import type { Primitive } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Project } from "@/model/starreach/territory/projects/types"
import type { NativeCommand } from "@/model/starreach/actors/primitives/types"

export type ActionParams = {
	state: GameState
	command: NativeCommand
}

export type CompleteParams = {
	state: GameState
	project: Project
}

export type BattleParams = {
	state: GameState
	native: Primitive
	empire: number
	fleet: number
}

export type BattleResult = {
	won: boolean
	lossShare: number
}

export type NativeOf = {
	state: GameState
	primitive: number
}
