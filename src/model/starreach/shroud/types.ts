import type { ExiledLeader } from "@/model/starreach/shroud/leaders/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ShroudOp } from "@/model/starreach/tables/types"

export type ActiveDeed = {
	id: string
	base: number
}

export type ActiveCalling = {
	id: string
	tier: number
	base: number
}

export type DelveLogEntry = {
	day: number
	event: string
}

export type PatronContact = "in-progress" | "completed"

export type PatronTrack = {
	deeds: ActiveDeed[]
	calling: ActiveCalling
	callingReadyDay: number
}

export type PatronEnvoy = {
	patron: string
	since: number
}

export type PendingOps = {
	day: number
	ops: ShroudOp[]
}

export type EmpireShroud = {
	readyDay: number
	patron: string
	patronDay: number
	accessed: boolean
	breached: boolean
	base: Record<string, number>
	delta: Record<string, number>
	tracks: Record<string, PatronTrack>
	envoys: PatronEnvoy[]
	bonusDay: number
	accords: Record<string, number>
	greatRolled: boolean
	greatDone: boolean
	preferred: string
	timed: Record<string, number>
	cooldownCut: number
	contacts: Record<string, PatronContact>
	contactProgress: Record<string, number>
	log: DelveLogEntry[]
	exiled: Record<string, ExiledLeader>
	later: PendingOps[]
	replaced: string
	greatPending: string
	cycle: boolean
}

export type DelveCommand = {
	kind: "delve-shroud"
	empire: number
}

export type ContactPatronCommand = {
	kind: "contact-patron"
	empire: number
	patron: string
}

export type AssignPatronEnvoyCommand = {
	kind: "assign-patron-envoy"
	empire: number
	patron: string
}

export type RecallPatronEnvoyCommand = {
	kind: "recall-patron-envoy"
	empire: number
	patron: string
}

export type ActivateAccordCommand = {
	kind: "activate-accord"
	empire: number
	patron: string
	accord: string
}

export type AnswerGreatPatronCommand = {
	kind: "answer-great-patron"
	empire: number
	accept: boolean
	replace: string
}

export type ShroudCommand = AnswerGreatPatronCommand | ActivateAccordCommand | DelveCommand | ContactPatronCommand | AssignPatronEnvoyCommand | RecallPatronEnvoyCommand

export type ShroudRejection = "invalid-empire" | "shroud-locked" | "shroud-cooldown" | "unknown-patron" | "patron-held" | "patron-too-far" | "patron-unknown" | "no-free-envoy" | "envoy-locked" | "no-envoy" | "opposing-envoy" | "no-covenant" | "unknown-accord" | "accord-cooldown" | "accord-unaffordable" | "accord-unavailable" | "no-great-offer" | "unknown-replacement"

export type ShroudResult = { accepted: true } | { accepted: false; reason: ShroudRejection }

export type ShroudParams = {
	state: GameState
	command: ShroudCommand
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type PatronRef = EmpireRef & {
	patron: string
}

export type AccordRef = PatronRef & {
	accord: string
}
