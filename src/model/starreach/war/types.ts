import type { GameState } from "@/model/starreach/state/types"
import type { CasusBelliId, WarGoalKind } from "@/model/starreach/tables/types"

export type WarSide = "attackers" | "defenders"

export type PeaceTerms = "status-quo" | "demand" | "surrender"

export type PeaceOutcome = "status-quo" | "attackers-won" | "defenders-won"

export type PeaceHow = "agreed" | "forced" | "eliminated"

export type Participant = {
	empire: number
	side: WarSide
	joined: number
	shipUnits: number
	passiveUnits: number
	attritionUnits: number
	hopelessMonths: number
	highMonths: number
	staleCount: number
	assaultLostStart: number
	popsKilledStart: number
}

export type Battle = {
	day: number
	system: number
	attackersLost: number
	defendersLost: number
}

export type ExhaustionSample = {
	day: number
	attackers: number
	defenders: number
}

export type War = {
	id: number
	attacker: number
	defender: number
	casusBelli: CasusBelliId
	attackerGoal: WarGoalKind
	defenderGoal: WarGoalKind
	start: number
	participants: Participant[]
	battles: Battle[]
	samples: ExhaustionSample[]
}

export type WarMember = {
	empire: number
	side: WarSide
}

export type WarRecord = {
	id: number
	attacker: number
	defender: number
	casusBelli: CasusBelliId
	attackerGoal: WarGoalKind
	defenderGoal: WarGoalKind
	start: number
	end: number
	members: WarMember[]
	battles: Battle[]
	samples: ExhaustionSample[]
	outcome: PeaceOutcome
	how: PeaceHow
	systemsTransferred: number
	systemsReturned: number
	coloniesTransferred: number
	subjugated: boolean
	released: boolean
}

export type Truce = {
	a: number
	b: number
	until: number
}

export type Humiliation = {
	empire: number
	until: number
}

export type WarsState = {
	nextId: number
	active: War[]
	records: WarRecord[]
	truces: Truce[]
	humiliations: Humiliation[]
	eliminated: number[]
}

export type DeclareWarCommand = {
	kind: "declare-war"
	empire: number
	target: number
	goal: WarGoalKind
}

export type OfferPeaceCommand = {
	kind: "offer-peace"
	empire: number
	target: number
	terms: PeaceTerms
}

export type WarRejection =
	| "invalid-empire"
	| "same-empire"
	| "no-contact"
	| "already-at-war"
	| "truce"
	| "no-casus-belli"
	| "unknown-war-goal"
	| "is-subject"
	| "own-subject"
	| "same-federation"
	| "pact"
	| "pax-galactica"
	| "against-emperor"
	| "against-custodian"
	| "against-declared-crisis"
	| "protected-member"
	| "claims-missing"
	| "potential"
	| "eliminated"
	| "not-at-war"
	| "not-leader"
	| "forbidden-offer"
	| "refused"

export type WarResult = { accepted: true } | { accepted: false; reason: WarRejection }

export type DeclareParams = {
	state: GameState
	command: DeclareWarCommand
}

export type OfferParams = {
	state: GameState
	command: OfferPeaceCommand
}

export type OffensiveParams = {
	state: GameState
	attacker: number
	defender: number
}

export type DestroyedShip = {
	empire: number
	system: number
	navalSize: number
}

export type DayParams = {
	state: GameState
	destroyed: readonly DestroyedShip[]
}

export type EnrolledRef = {
	war: War
	empire: number
}

export type EnrollSubjectsRef = EnrolledRef & {
	state: GameState
	side: WarSide
}

export type WarParams = {
	state: GameState
	command: DeclareWarCommand | OfferPeaceCommand
}
