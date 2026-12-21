import type { ApexRecord } from "@/model/starreach/evolutionary-predators/apex/types"
import type { HiveState } from "@/model/starreach/evolutionary-predators/hive/types"
import type { GameState } from "@/model/starreach/state/types"

export type EvopredApproach = "consume" | "incorporate" | "synthesize"

export type EvopredBiosphereKind = "fresh" | "exhausted"

export type EvopredRecord = {
	empire: number
	ran: number
	progress: number
	approach: EvopredApproach
	offers: string[]
}

export type EvopredBiosphere = {
	colony: number
	owner: number
	kind: EvopredBiosphereKind
	until: number
}

export type EvopredBlockerSnapshot = {
	colony: number
	blockers: string[]
}

export type EvopredState = {
	records: EvopredRecord[]
	biospheres: EvopredBiosphere[]
	harvested: { colony: number; empire: number }[]
	blockers: EvopredBlockerSnapshot[]
	apex: ApexRecord[]
	warsSeen: number
	hive: HiveState
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type RecordRef = {
	state: GameState
	record: EvopredRecord
}

export type SourceParams = RecordRef & {
	flag: (name: string) => boolean
}

export type GiveParams = EmpireRef & {
	amount: number
}

export type ProcureParams = EmpireRef & {
	target: number
}

export type TitheParams = {
	state: GameState
	overlord: number
	subject: number
	gives: boolean
}

export type SetTitheParams = {
	state: GameState
	subject: number
	gives: boolean
}

export type TitheMonthlyParams = {
	record: { tithe: boolean }
}

export type PayParams = EmpireRef & {
	tier: { mult: number; min: number; max: number }
}

export type ProgressShare = "small" | "medium" | "large"

export type GiveShareParams = EmpireRef & {
	share: ProgressShare
	dna: string
}

export type ShareParams = {
	share: ProgressShare
	record: EvopredRecord
}

export type BiosphereParams = {
	state: GameState
	colony: number
	owner: number
}

export type SelectParams = EmpireRef & {
	approach: EvopredApproach
}

export type RewardParams = {
	state: GameState
	command: ChooseRewardCommand
}

export type SetApproachCommand = {
	kind: "set-evopred-approach"
	empire: number
	approach: EvopredApproach
}

export type ChooseRewardCommand = {
	kind: "choose-evopred-reward"
	empire: number
	option: string
}

export type EvopredCommand = SetApproachCommand | ChooseRewardCommand

export type EvopredRejection = "invalid-empire" | "not-evopred" | "already-approach" | "no-offer" | "unknown-option" | "unavailable-approach"

export type EvopredResult = { accepted: true } | { accepted: false; reason: EvopredRejection }

export type EvopredParams = {
	state: GameState
	command: EvopredCommand
}

export type TraitPickParams = EmpireRef & {
	tags: string[]
	species: boolean
}

export type OptionParams = EmpireRef & {
	option: string
}
