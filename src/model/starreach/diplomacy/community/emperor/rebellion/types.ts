import type { GameState } from "@/model/starreach/state/types"
import type { War } from "@/model/starreach/war/types"

export type RebelSide = "rebel" | "loyalist"

export type RebelRef = {
	state: GameState
	rebel: number
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type PoolRef = {
	state: GameState
	strict: boolean
}

export type RecruitRef = {
	state: GameState
	leader: number
	strict: boolean
}

export type JoinRef = {
	state: GameState
	empire: number
	leader: number
	side: RebelSide
}

export type SubjectsRef = {
	state: GameState
	overlord: number
	leader: number
}

export type SparkRef = {
	state: GameState
	empire: number
	target: number
}

export type StateRef = {
	state: GameState
}

export type FlagRef = {
	state: GameState
	empire: number
	flag: string
}

export type LeaderRef = {
	state: GameState
	empire: number
	leader: number
}

export type AbortRef = {
	state: GameState
	target: number
}

export type TimedWeightRef = {
	state: GameState
	empire: number
	kind: "rebel" | "loyalist" | "emperor"
}

export type WarLeaveRef = {
	state: GameState
	empire: number
	war: War
}
