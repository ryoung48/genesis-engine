import type { Colony } from "@/model/starreach/colonies/types"
import type { StoryOp } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type ColonyRef = StateRef & {
	colony: Colony
}

export type RecordRef = StateRef & {
	record: GameState["situations"]["records"][number]
}

export type SituationRef = StateRef & {
	situation: GameState["situations"]["active"][number]
}

export type ToxifyRow = { income: StoryOp; deposit: string }
