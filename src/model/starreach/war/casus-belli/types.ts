import type { GameState } from "@/model/starreach/state/types"
import type { Predicate, WarGoalKind } from "@/model/starreach/tables/types"
import type { WarRejection } from "@/model/starreach/war/types"

export type ValidateRef = {
	state: GameState
	attacker: number
	defender: number
	goal: WarGoalKind
}

export type Validity = WarRejection | null

export type TargetsRef = {
	state: GameState
	attacker: number
	defender: number
}

export type CivicRef = {
	state: GameState
	attacker: number
	goal: WarGoalKind
}

export type TotalWarRef = {
	state: GameState
	empire: number
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type PredicateRef = EmpireRef & {
	predicate: Predicate
}
