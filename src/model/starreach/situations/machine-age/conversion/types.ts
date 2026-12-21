import type { Situation } from "@/model/starreach/situations/types"
import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type BuildingRef = EmpireRef & {
	building: string
}

export type SituationRef = StateRef & {
	situation: Situation
}

export type FlagRef = {
	situation: Situation
	flag: string
}

export type RecordRef = StateRef & {
	record: GameState["situations"]["records"][number]
}
