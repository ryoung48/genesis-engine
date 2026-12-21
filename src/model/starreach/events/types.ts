import type { EventChainKind, EventOptionTemplate, EventRewardKind } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"

export type ChainPhase = "found" | "researching" | "digging" | "contact" | "awaiting"

export type RewardResult = {
	kind: EventRewardKind
	detail: string
	amount: number
}

export type Chain = {
	id: number
	kind: EventChainKind
	template: string
	empire: number
	other: number
	system: number
	body: number
	level: number
	phase: ChainPhase
	step: number
	stages: number
	difficulties: number[]
	progress: number
	timer: number
	clues: number
	leader: number
	ship: number
	stance: string
	lines: string[]
	rewards: RewardResult[]
}

export type TimedModifier = {
	empire: number
	key: string
	value: number
	until: number
	chain: number
}

export type EventOutcome = "completed" | "failed"

export type EventRecord = {
	day: number
	empire: number
	other: number
	kind: EventChainKind
	template: string
	level: number
	system: number
	body: number
	outcome: EventOutcome
	rewards: RewardResult[]
	text: string[]
}

export type DiscoveryWork = {
	days: number
	chapterDays: number
	xp: number
	chapters: {site:string; stage:number}[]
}

export type EventsState = {
	work: Record<number, DiscoveryWork>
	claims: Record<string, boolean>
	surveys: {empire:number;system:number;body:number;ship:number}[]
	nextChain: number
	chains: Chain[]
	records: EventRecord[]
	modifiers: TimedModifier[]
	rolled: Uint8Array
	pity: Record<string, number>
	contacted: string[]
}

export type ChooseEventOptionCommand = {
	kind: "choose-event-option"
	empire: number
	chain: number
	option: number
}

export type EventRejection = "unknown-chain" | "not-owner" | "not-awaiting" | "bad-option"

export type EventResult = { accepted: true } | { accepted: false; reason: EventRejection }

export type EventParams = {
	state: GameState
	command: ChooseEventOptionCommand
}

export type SurveyedParams = {
	state: GameState
	surveyed: { empire: number; system: number }[]
}

export type StateRef = {
	state: GameState
}

export type ChainRef = {
	state: GameState
	chain: Chain
}

export type FindParams = {
	state: GameState
	id: number
}

export type ChainOptionParams = {
	state: GameState
	chain: Chain
	option: EventOptionTemplate
}
