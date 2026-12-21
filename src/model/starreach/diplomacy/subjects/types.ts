import type { GameState } from "@/model/starreach/state/types"

export type Holding = {
	id: string
	colony: number
	ready: number
}

export type Subject = {
	overlord: number
	subject: number
	preset: string
	specialist: string
	loyalty: number
	day: number
	conversion: number
	experience: number
	level: number
	integrating: boolean
	integration: number
	tribute: Record<string, number>
	holdings: Holding[]
	changed: number
	newly: number
	tithe: boolean // M36 term subject_gives_evopred_dna
}

export type StateRef = {
	state: GameState
}

export type SubjectRef = {
	state: GameState
	subject: number
}

export type OverlordRef = {
	state: GameState
	overlord: number
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type CreateRef = {
	state: GameState
	overlord: number
	subject: number
	preset: string
}

export type WarRuleRef = {
	state: GameState
	subject: number
	offensive: boolean
}

export type SubjectOnlyRef = {
	record: Subject
}

export type RecordRef = SubjectOnlyRef & {
	state: GameState
}

export type SubjectRejection =
	| "invalid-empire"
	| "same-empire"
	| "no-contact"
	| "at-war"
	| "genocidal"
	| "refused"
	| "already-subject"
	| "is-subject"
	| "invalid-preset"
	| "not-eligible"
	| "not-subject"
	| "not-integrable"
	| "too-soon"
	| "integrating"
	| "integration-busy"
	| "same-preset"
	| "cooldown"
	| "unaffordable"
	| "invalid-holding"
	| "invalid-colony"
	| "no-slot"
	| "holding-unavailable"

export type SubjectResult = { accepted: true } | { accepted: false; reason: SubjectRejection }

export type ModeRef = {
	mode: string
	offensive: boolean
}
