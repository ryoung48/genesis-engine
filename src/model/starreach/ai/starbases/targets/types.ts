import type { GameState } from "@/model/starreach/state/types"

export type SystemRef = {
	state: GameState
	system: number
}

export type FrontierParams = SystemRef & {
	empire: number
}

export type WithinParams = FrontierParams & {
	jumps: number
}

export type Tally = {
	colonies: Map<number, number>
	taken: Set<number>
	sites: Map<number, number>
	bypasses: Set<number>
	capitals: Set<number>
}

export type ScoreParams = FrontierParams & {
	tally: Tally
}

export type Candidate = {
	system: number
	level: number
	score: number
}

export type FriendlyParams = {
	state: GameState
	empire: number
	other: number
}

export type PriorityParams = {
	candidate: Candidate
}

export type Order = {
	fresh: number[]
	raised: number[]
}

export type UnfriendlyParams = {
	state: GameState
	empire: number
	owner: number
}
