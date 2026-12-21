import type { NativeSituation, NativeSituationType, Primitive } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"

export type StartParams = {
	state: GameState
	native: Primitive
	empire: number
	type: NativeSituationType
}

export type ChooseParams = {
	native: Primitive
	type: NativeSituationType
	approach: string
}

export type SituationStepParams = {
	state: GameState
	native: Primitive
	situation: NativeSituation
}

export type FindParams = {
	native: Primitive
	type: NativeSituationType
}
