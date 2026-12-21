import type { GameState } from "@/model/starreach/state/types"
import type { War } from "@/model/starreach/war/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type PairParams = EmpireParams & {
	other: number
}

export type WarParams = EmpireParams & {
	war: War
}

export type ScoreParams = WarParams & {
	system: number
	enemies: readonly number[]
	fleetSystems: ReadonlySet<number>
}

export type Candidate = {
	system: number
	score: number
}

export type NearestParams = {
	state: GameState
	empire: number
	candidates: readonly Candidate[]
}

export type PowerSumParams = {
	state: GameState
	empires: number[]
}
