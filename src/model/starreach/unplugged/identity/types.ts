import type { Situation } from "@/model/starreach/situations/types"
import type { GameState } from "@/model/starreach/state/types"

export type SituationRef = {
	state: GameState
	situation: Situation
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type VariableRef = EmpireRef & {
	name: VariableName
}

export type VariableName = "benefits" | "negatives" | "recent" | "neutral" | "same" | "different" | "last" | "next"

export type SetVariableRef = VariableRef & {
	value: number
}

export type TraitRef = EmpireRef & {
	family: string
}

export type ShiftRef = EmpireRef & {
	amount: number
}
