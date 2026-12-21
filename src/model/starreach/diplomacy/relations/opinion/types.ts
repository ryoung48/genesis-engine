import type { OpinionRecord, RelationKind } from "@/model/starreach/diplomacy/relations/types"
import type { GameState } from "@/model/starreach/state/types"

export type OpinionRef = {
	state: GameState
	holder: number
	target: number
}

export type OpinionModifierRef = OpinionRef & {
	modifier: string
}

export type OpinionValueRef = OpinionModifierRef & {
	value: number
}

export type PairDerivedRef = {
	state: GameState
	borderSystems: Int32Array
	holder: number
	target: number
}

export type FrictionRef = {
	state: GameState
	holder: number
	target: number
	systems: Int32Array
}

export type PushRef = {
	records: OpinionRecord[]
	modifier: string
	value: number
	day: number
}

export type EthicsRef = {
	state: GameState
	holder: number
	target: number
}

export type EthicsSums = {
	ethics: number
	xeno: number
}

export type DerivedFact = {
	modifier: string
	holds: (ref: OpinionRef) => boolean
}

export type DirectedFactRef = {
	kind: RelationKind
	subject: "holder" | "target"
}

export type ClaimCountRef = {
	state: GameState
	owner: number
	claimant: number
}
