import type { HistoryEventKind } from "@/model/starreach/history/types"
import type { GameState } from "@/model/starreach/state/types"

export type LogKind =
	| HistoryEventKind
	| "war-declared"
	| "war-ended"
	| "revolt-ended"
	| "event-chain"
	| "resolution"
	| "awakening"
	| "crisis"
	| "victory"
	| "relic-found"
	| "relic-activated"
	| "relic-taken"

export type LogEntry = {
	day: number
	kind: LogKind
	empire: number
	other: number
	ref: number
	detail: string
}

export type LogRef = {
	state: GameState
}

export type PageParams = {
	entries: readonly LogEntry[]
	before: number
	limit: number
}

export type DiscoveryRow = {
	id: number
	empire: number
	location: string
	kind: "anomaly" | "archaeology"
	level: number
	chapter: number
	stages: number
	clues: number
	scientist: string
	status: string
	days: number
	percent: number
	remaining: number
	rewards: string[]
}

export type DiscoveryPage = LogPage & {
	discoveryRows: DiscoveryRow[]
	viewer: number
}

export type LogPage = {
	entries: LogEntry[]
	total: number
	more: boolean
}
