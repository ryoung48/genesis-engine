import type { GameState } from "@/model/starreach/state/types"

export type Claim = {
	claimant: number
	system: number
	owner: number
	day: number
	cost: number
}

export type ClaimSystemCommand = {
	kind: "claim-system"
	empire: number
	system: number
}

export type ClaimRejection =
	| "invalid-empire"
	| "unknown-system"
	| "system-unowned"
	| "system-own"
	| "already-claimed"
	| "unaffordable"

export type ClaimResult = { accepted: true } | { accepted: false; reason: ClaimRejection }

export type ClaimParams = {
	state: GameState
	command: ClaimSystemCommand
}

export type OffensiveWarRule = (params: { state: GameState; attacker: number; defender: number }) => boolean

export type RivalRule = (params: { state: GameState; claimant: number; owner: number }) => boolean

export type SetRivalRuleParams = {
	rule: RivalRule
}

export type SetOffensiveRuleParams = {
	rule: OffensiveWarRule
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type SystemRef = {
	state: GameState
	empire: number
	system: number
}

export type PairParams = {
	state: GameState
	a: number
	b: number
}
