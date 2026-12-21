import type { Predicate } from "@/model/starreach/tables/types"
import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import type { GameState } from "@/model/starreach/state/types"

export type HyperRef = {
	state: GameState
	record: PathRecord
}

export type HyperLevelRef = HyperRef & {
	level: number
}

export type HyperEventRef = HyperRef & {
	event: string
}

export type CoalitionRef = {
	state: GameState
	empire: number
}

export type LevelGateRef = {
	state: GameState
	empire: number
	level: number
	flags: string[]
}

export type OptionWeightRow = {
	add: number
	when: Predicate
}

export type CoalitionWeightRef = CoalitionRef & {
	crisis: number
}

export type WarRef = {
	state: GameState
	coalition: number[]
	crisis: number
}

export type LadderRef = {
	state: GameState
	candidates: number[]
	crisis: number
}

export type HyperRuleRef = {
	state: GameState
	empire: number
	name: string
}

export type BombardedRef = {
	state: GameState
	colony: number
	bomber: number
}
