import type { Fleet } from "@/model/starreach/fleets/types"
import type { DesignStats } from "@/model/starreach/designs/stats/types"
import type { FaunaClassRow } from "@/model/starreach/tables/types"
import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"

export type ClassRef = {
	state: GameState
	empire: number
	ship: string
}

export type MixEntry = {
	ship: string
	count: number
}

export type SpawnParams = {
	state: GameState
	empire: number
	system: number
	mix: MixEntry[]
}

export type WeightedClass = {
	ship: string
	weight: number
	max: number
}

export type DrawParams = {
	rng: SharedRng
	weights: WeightedClass[]
	budget: number
}

export type FaunaStatsParams = {
	base: DesignStats
	row: FaunaClassRow
}

export type CountsParams = {
	state: GameState
	empire: number
	system: number
	counts: MixEntry[]
}

export type DisbandParams = {
	state: GameState
	fleet: Fleet
}

export type EmpireParams = {
	state: GameState
	empire: number
}

export type FindParams = {
	state: GameState
	id: number
}

export type TypeParams = {
	type: string
}
