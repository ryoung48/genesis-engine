import type { GameState } from "@/model/starreach/state/types"
import type { IntelCategory } from "@/model/starreach/tables/types"

export type IntelRef = {
	state: GameState
	holder: number
	target: number
}

export type SetIntelParams = IntelRef & {
	value: number
}

export type AddIntelParams = IntelRef & {
	amount: number
}

export type DriftParams = IntelRef & {
	speed: number
}

export type CategoryParams = IntelRef & {
	category: IntelCategory
}

export type UnlockParams = {
	category: IntelCategory
}

export type EstimateParams = CategoryParams & {
	truth: number
}

export type NoiseParams = IntelRef & {
	category: IntelCategory
	spread: number
}

export type EmpireView = {
	fleetPower: number
	techs: number
	income: number
	pacts: number
	ethics: string[]
	civics: string[]
	known: Record<IntelCategory, boolean>
}
