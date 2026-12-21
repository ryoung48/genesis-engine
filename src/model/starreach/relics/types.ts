import type { PrecursorSite } from "@/model/starreach/relics/precursors/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Predicate, RelicRow } from "@/model/starreach/tables/types"

export type HeldRelic = {
	relic: string
	receivedDay: number
}

export type ActiveRelic = {
	relic: string
	endDay: number
}

export type EmpireRelics = {
	held: HeldRelic[]
	active: ActiveRelic | null
	cooldownUntil: number
}

export type RelicRecordKind = "found" | "activated" | "taken"

export type RelicRecord = {
	day: number
	kind: RelicRecordKind
	empire: number
	other: number
	relic: string
}

export type RelicsState = {
	holdings: EmpireRelics[]
	records: RelicRecord[]
	precursors: PrecursorSite[] // M29b
}

export type ActivateRelicCommand = {
	kind: "activate-relic"
	empire: number
	relic: string
}

export type RelicRejection = "invalid-empire" | "unknown-relic" | "relic-not-held" | "relic-cooldown" | "relic-inert" | "relic-unaffordable"

export type RelicResult = { accepted: true } | { accepted: false; reason: RelicRejection }

export type RelicParams = {
	state: GameState
	command: ActivateRelicCommand
}

export type StateRef = {
	state: GameState
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type RngParams = {
	state: GameState
	key: string
}

export type SlainParams = {
	state: GameState
	empire: number
	template: string
}

export type CaptureParams = {
	state: GameState
	colony: number
	occupier: number
}

export type ChanceParams = {
	state: GameState
	occupier: number
}

export type IntegrateParams = {
	state: GameState
	from: number
	to: number
}

export type RowParams = {
	row: RelicRow
}

export type GrantParams = {
	state: GameState
	empire: number
	relic: string
}

export type PassiveEntry = {
	when: Predicate
	set: Record<string, number>
}
