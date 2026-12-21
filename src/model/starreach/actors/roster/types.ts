import type { ActorKind } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type KindSet = {
	state: GameState
	empire: number
	kinds: readonly ActorKind[]
}

export type PairRef = {
	state: GameState
	a: number
	b: number
}

export type RecordRef = {
	state: GameState
	kind: ActorKind
}

export type NameParams = {
	kind: ActorKind
	type: string
	generated: string
}
