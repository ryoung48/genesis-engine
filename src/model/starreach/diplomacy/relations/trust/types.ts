import type { RelationKind } from "@/model/starreach/diplomacy/relations/types"
import type { GameState } from "@/model/starreach/state/types"

export type TrustRef = {
	state: GameState
	holder: number
	target: number
}

export type TrustChangeRef = TrustRef & {
	amount: number
}

export type HeldRelation = {
	kind: RelationKind
	rate: number
	cap: number
}
