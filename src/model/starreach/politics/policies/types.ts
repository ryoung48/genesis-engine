import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { GameState } from "@/model/starreach/state/types"
import type { PolicyGroup } from "@/model/starreach/tables/types"

export type EmpirePolicies = {
	held: Record<string, string>
	changed: Record<string, number>
	flags: string[]
}

export type SetPolicyCommand = {
	kind: "set-policy"
	empire: number
	group: string
	option: string
}

export type PolicyRejection =
	| "invalid-empire"
	| "unknown-policy"
	| "unknown-option"
	| "policy-unavailable"
	| "option-unavailable"
	| "option-invalid"
	| "policy-locked"
	| "same-option"
	| "policy-cooldown"

export type PolicyResult = { accepted: true } | { accepted: false; reason: PolicyRejection }

export type PolicyParams = {
	state: GameState
	command: SetPolicyCommand
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type GroupRef = EmpireRef & {
	group: PolicyGroup
}

export type ContextRef = {
	context: EmpireContext
}

export type ContextGroupRef = ContextRef & {
	group: PolicyGroup
}

export type ChangeableRef = GroupRef & ContextRef

export type StartRef = EmpireRef & {
	group: string
	option: string
}

export type FlagsParams = {
	held: Record<string, string>
}
