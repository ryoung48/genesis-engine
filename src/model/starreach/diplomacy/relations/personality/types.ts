import type { GameState } from "@/model/starreach/state/types"

export type PersonalityRef = {
	state: GameState
	empire: number
}

export type BehaviourRef = PersonalityRef & {
	behaviour: string
}

export type AssignRef = PersonalityRef & {
	id: string
}
