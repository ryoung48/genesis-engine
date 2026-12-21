import type { GameState } from "@/model/starreach/state/types"
import type { PeerScope } from "@/model/starreach/tables/types"

export type OwnRef = {
	state: GameState
	empire: number
}

export type PairRef = {
	state: GameState
	empire: number
	target: number
}

export type RelationRef = {
	state: GameState
	subject: number
	other: number
}

export type LevelRef = {
	mine: number
	theirs: number
}

export type PeerRef = {
	state: GameState
	empire: number
	scope: PeerScope
}

export type PowerRef = {
	state: GameState
	empire: number
}

export type BuildRef = {
	state: GameState
	empire: number
	naval: boolean
}
