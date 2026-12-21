import type { DiplomacyRejection, EnvoyMode, PactKind } from "@/model/starreach/diplomacy/relations/types"
import type { GameState } from "@/model/starreach/state/types"

export type ProposePactCommand = {
	kind: "propose-pact"
	empire: number
	target: number
	pact: PactKind
}

export type BreakPactCommand = {
	kind: "break-pact"
	empire: number
	target: number
	pact: PactKind
}

export type DeclareRivalCommand = {
	kind: "declare-rival"
	empire: number
	target: number
}

export type EndRivalryCommand = {
	kind: "end-rivalry"
	empire: number
	target: number
}

export type InsultCommand = {
	kind: "insult"
	empire: number
	target: number
}

export type CloseBordersCommand = {
	kind: "close-borders"
	empire: number
	target: number
}

export type OpenBordersCommand = {
	kind: "open-borders"
	empire: number
	target: number
}

export type AssignEnvoyCommand = {
	kind: "assign-envoy"
	empire: number
	target: number
	mode: EnvoyMode
}

export type RecallEnvoyCommand = {
	kind: "recall-envoy"
	empire: number
	target: number
}

export type DiplomacyCommand =
	| ProposePactCommand
	| BreakPactCommand
	| DeclareRivalCommand
	| EndRivalryCommand
	| InsultCommand
	| CloseBordersCommand
	| OpenBordersCommand
	| AssignEnvoyCommand
	| RecallEnvoyCommand

export type DiplomacyParams = {
	state: GameState
	command: DiplomacyCommand
}

export type DiplomacyResult = { accepted: true } | { accepted: false; reason: DiplomacyRejection }

export type ContactCheckRef = {
	state: GameState
	empire: number
	target: number
}

export type BreakRef = ContactCheckRef & {
	pact: PactKind
}

export type EnvoyCheckRef = ContactCheckRef & {
	mode: EnvoyMode
}
