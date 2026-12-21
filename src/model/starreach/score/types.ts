import type { Destruction } from "@/model/starreach/combat/types"
import type { GameState } from "@/model/starreach/state/types"

export type ScoreRow = {
	empire: number
	economy: number
	tech: number
	fleet: number
	pops: number
	colonies: number
	systems: number
	subjects: number
	federation: number
	crisis: number
	relics: number
	total: number
}

export type ScoreWinner = {
	empire: number
	years: number
	score: number
	crisis: "none" | "active" | "defeated"
}

export type ScoreState = {
	victoryYears: number
	winner: ScoreWinner | null
	crisisKills: Record<string, number>
	latest: ScoreRow[]
	history: number[][]
}

export type StateRef = {
	state: GameState
}

export type KillsParams = {
	state: GameState
	destroyed: Destruction[]
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type TalliesRef = {
	state: GameState
}

export type Tallies = {
	colonies: number[]
	systems: number[]
}

export type BaseRef = {
	state: GameState
	empire: number
	tallies: Tallies
}

export type LinkedRef = {
	state: GameState
	empire: number
	base: Map<number, number>
}

export type SystemRef = {
	state: GameState
	system: number
}
