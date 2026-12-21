import type { Colony, Stratum } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type FleshProject = {
	empire: number
	start: number
}

export type UprisingOutcome = "dormant" | "active" | "failed" | "breakaway"

export type Uprising = {
	empire: number
	cruelty: number
	outlawCharged: boolean
	progress: number
	warned: boolean
	startDay: number
	outcome: UprisingOutcome
	start: number
	end: number
	newEmpire: number
}

export type RobotsState = {
	flesh: FleshProject[]
	uprisings: Uprising[]
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type FlagParams = EmpireRef & {
	flag: string
}

export type RegroupParams = EmpireRef & {
	species: number
	stratum: Stratum
}

export type StrengthResult = {
	strength: number
	pops: number
}

export type RecordRef = {
	state: GameState
	record: Uprising
}

export type BreakawayParams = {
	state: GameState
	record: Uprising
}

export type MajorityRef = {
	state: GameState
	colony: Colony
}

