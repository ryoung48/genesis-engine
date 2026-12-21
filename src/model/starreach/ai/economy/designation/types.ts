import type { Colony } from "@/model/starreach/colonies/types"
import type { ResourceId } from "@/model/starreach/economy/types"
import type { GameState } from "@/model/starreach/state/types"

export type AssignParams = {
	state: GameState
	empire: number
	goals: readonly ResourceId[]
}

export type ChooseParams = {
	state: GameState
	colony: Colony
	goal: ResourceId
}
