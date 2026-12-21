import type { GameState } from "@/model/starreach/state/types"

export type FormationRef = {
	state: GameState
}

export type ShareRef = {
	state: GameState
	share: number
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type VoteRef = {
	state: GameState
	empire: number
	table: "vote" | "invite"
}

export type BallotRef = {
	state: GameState
	voters: number[]
}
