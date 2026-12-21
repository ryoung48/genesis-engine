import type { PactKind } from "@/model/starreach/diplomacy/relations/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type PactParams = {
	state: GameState
	empire: number
	pact: PactKind
}

export type EmbassyParams = {
	state: GameState
	empire: number
	partner: number
}

export type PactChoice = {
	pact: PactKind
	partner: number
}

export type PairParams = {
	state: GameState
	empire: number
	target: number
}
