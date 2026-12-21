import type { GameState } from "@/model/starreach/state/types"

export type MutationState = {
	offers: number[]
	declined: number[]
}

export type ChooseMutationCommand = {
	kind: "choose-mutation-ascension"
	empire: number
	accept: boolean
}

export type MutationRejection = "invalid-empire" | "no-offer"

export type MutationResult = { accepted: true } | { accepted: false; reason: MutationRejection }

export type MutationParams = {
	state: GameState
	command: ChooseMutationCommand
}

export type ImmortalParams = {
	state: GameState
	empire: number
	council: string
}

export type EmpireRef = {
	state: GameState
	empire: number
}
