import type { GameState } from "@/model/starreach/state/types"
import type { War } from "@/model/starreach/war/types"
import type { WarRecord } from "@/model/starreach/war/types"

export type OutcomeRef = {
	state: GameState
	record: WarRecord
}

export type StateRef = {
	state: GameState
}

export type DissolveRef = {
	state: GameState
	empire: number
}

export type PenaltyRef = {
	state: GameState
	empire: number
	kind: "rebel" | "loyalist" | "emperor"
}

export type FlaggedRef = {
	state: GameState
	flag: string
}

export type PaxRef = {
	state: GameState
}

export type PaxWarRef = {
	state: GameState
	war: War
}
