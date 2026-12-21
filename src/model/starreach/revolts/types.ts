import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"
import type { RevoltApproachId } from "@/model/starreach/tables/types"

export type Revolt = {
	colony: number
	empire: number
	progress: number
	approach: RevoltApproachId
	start: number
	peak: number
	flagged: boolean
	joiners: number[]
}

export type PendingRevolt = {
	colony: number
	empire: number
	due: number
}

export type RevoltOutcome = "breakaway" | "failed" | "aborted"

export type RevoltRecord = {
	colony: number
	empire: number
	start: number
	end: number
	peak: number
	outcome: RevoltOutcome
	newEmpire: number
}

export type Holding = {
	owner: number
	since: number
}

export type Cooldown = {
	colony: number
	until: number
}

export type RevoltsState = {
	active: Revolt[]
	holdings: Holding[]
	cooldowns: Cooldown[]
	pending: PendingRevolt[]
	records: RevoltRecord[]
}

export type SetRevoltApproachCommand = {
	kind: "set-revolt-approach"
	empire: number
	colony: number
	approach: RevoltApproachId
}

export type RevoltRejection = "no-revolt" | "not-owner" | "already-approach" | "unaffordable-approach"

export type RevoltResult = { accepted: true } | { accepted: false; reason: RevoltRejection }

export type RevoltParams = {
	state: GameState
	command: SetRevoltApproachCommand
}

export type StateRef = {
	state: GameState
}

export type ColonyRef = {
	state: GameState
	colony: number
}

export type ColonyEntryRef = {
	state: GameState
	colony: Colony
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type ProgressKick = {
	state: GameState
	colony: number
	amount: number
}

export type FinishParams = {
	state: GameState
	revolt: Revolt
	outcome: RevoltOutcome
	newEmpire: number
}

export type ApproachCost = {
	resource: "consumer-goods" | "unity"
	amount: number
}

export type BeginParams = {
	state: GameState
	colony: number
}

export type AdvanceParams = {
	state: GameState
	revolt: Revolt
}

export type ApproachCostParams = {
	state: GameState
	empire: number
	approach: RevoltApproachId
}

export type RebelShareParams = {
	colony: Colony
	species: number
}
