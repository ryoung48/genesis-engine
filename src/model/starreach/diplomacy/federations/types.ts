import type { ShipKind } from "@/model/starreach/fleets/ships/types"
import type { YardRejection } from "@/model/starreach/fleets/yards/types"
import type { DiplomacyRejection } from "@/model/starreach/diplomacy/relations/types"
import type { GameState } from "@/model/starreach/state/types"

export type Federation = {
	id: number
	type: string
	members: number[]
	president: number
	presidentSince: number
	served: number[]
	cohesion: number
	experience: number
	founded: number
	laws: Record<string, string>
	cooldowns: Record<string, number>
	flags: Record<string, number>
	rules: Record<string, string>
	blocked: Record<string, number>
}

export type FederationsState = {
	nextId: number
	list: Federation[]
}

export type FormFederationCommand = {
	kind: "form-federation"
	empire: number
	partner: number
	type: string
}

export type InviteToFederationCommand = {
	kind: "invite-to-federation"
	empire: number
	partner: number
}

export type LeaveFederationCommand = {
	kind: "leave-federation"
	empire: number
}

export type KickFromFederationCommand = {
	kind: "kick-from-federation"
	empire: number
	partner: number
}

export type ProposeFederationLawCommand = {
	kind: "propose-federation-law"
	empire: number
	law: string
}

export type BuildFederationShipCommand = {
	kind: "build-federation-ship"
	empire: number
	yard: number
	ship: ShipKind
}

export type FederationCommand =
	| FormFederationCommand
	| InviteToFederationCommand
	| LeaveFederationCommand
	| KickFromFederationCommand
	| ProposeFederationLawCommand
	| BuildFederationShipCommand

export type FederationOwnRejection =
	| "unknown-federation-type"
	| "type-not-allowed"
	| "in-federation"
	| "not-member"
	| "no-defensive-pact"
	| "is-subject"
	| "too-few-members"
	| "vote-failed"
	| "unknown-law"
	| "law-not-available"
	| "law-held"
	| "law-blocked"
	| "no-build-right"
	| "no-federation-capacity"

export type FederationRejection = FederationOwnRejection | DiplomacyRejection | YardRejection

export type FederationResult = { accepted: true } | { accepted: false; reason: FederationRejection }

export type FederationParams = {
	state: GameState
	command: FederationCommand
}

export type WeightRuleRef = {
	state: GameState
	empire: number
}

export type WeightRule = (ref: WeightRuleRef) => number

export type SetWeightRuleParams = {
	rule: WeightRule
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type PairRef = {
	state: GameState
	a: number
	b: number
}

export type MemberRef = {
	state: GameState
	federation: Federation
	empire: number
}

export type CreateRef = {
	state: GameState
	type: string
	founder: number
	partner: number
}

export type FormRef = {
	state: GameState
	empire: number
	partner: number
	type: string
}

export type InviteRef = {
	state: GameState
	empire: number
	partner: number
}

export type DepartureKind = "left" | "kicked"

export type DepartureRef = {
	state: GameState
	federation: Federation
	empire: number
	how: DepartureKind
}

export type SuccessionRef = {
	state: GameState
	federation: Federation
}

export type WarRef = {
	state: GameState
	attacker: number
	defender: number
}
