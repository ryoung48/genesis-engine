import type { GameState } from "@/model/starreach/state/types"

export type RelationKind =
	| "nap"
	| "defensive-pact"
	| "research"
	| "commercial"
	| "migration"
	| "embassy"
	| "guarantee"
	| "rival"
	| "closed-borders"
	| "waystation" // M38
	| "war"
	| "subject"
	| "federation"

export type PactKind = "nap" | "defensive-pact" | "research" | "commercial" | "migration" | "embassy" | "guarantee" | "waystation"

export type Relation = {
	kind: RelationKind
	from: number
	to: number
	day: number
}

export type OpinionOrigin = "derived" | "event"

export type OpinionRecord = {
	modifier: string
	value: number
	day: number
	origin: OpinionOrigin
}

export type EnvoyMode = "improve" | "harm"

export type EnvoyAssignment = {
	empire: number
	target: number
	mode: EnvoyMode
}

export type RelationsState = {
	contact: Uint8Array
	closed: Uint8Array
	distance: Int16Array
	range: Float64Array
	strength: Float64Array
	trust: Float64Array
	threat: Float64Array
	relations: Relation[]
	opinions: OpinionRecord[][]
	envoys: EnvoyAssignment[]
	personalities: string[]
	priority: Uint8Array
	priorityDay: Int32Array
}

export type PactNameRef = {
	kind: string
}

export type StateRef = {
	state: GameState
}

export type PairRef = {
	state: GameState
	a: number
	b: number
}

export type DirectedRef = {
	state: GameState
	from: number
	to: number
}

export type RelationRef = {
	state: GameState
	kind: RelationKind
	from: number
	to: number
}

export type PartnersRef = {
	state: GameState
	empire: number
	kind: RelationKind
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type WarCallRef = {
	state: GameState
	attacker: number
	defender: number
}

export type ClosedRuleRef = {
	state: GameState
	empire: number
	system: number
}

export type IndexRef = {
	state: GameState
	holder: number
	target: number
}

export type RivalRuleRef = {
	state: GameState
	claimant: number
	owner: number
}

export type DiplomacyRejection =
	| "invalid-empire"
	| "same-empire"
	| "no-contact"
	| "at-war"
	| "genocidal"
	| "already-held"
	| "not-held"
	| "no-embassy"
	| "opinion-too-low"
	| "opinion-too-high"
	| "rival"
	| "guarantee-limit"
	| "refused"
	| "no-envoy"
	| "rival-slots-full"
	| "too-soon"
	| "allied"
	| "not-rival"
	| "not-nomadic" // M38
	| "no-adjacent-waystations"
	| "civic-barred"
	| "subject-no-diplomacy"

