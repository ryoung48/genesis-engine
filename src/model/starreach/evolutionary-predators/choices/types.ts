import type { EmpireRef, OptionParams, TraitPickParams } from "@/model/starreach/evolutionary-predators/types"
import type { GameState } from "@/model/starreach/state/types"
import type { SpeciesTrait } from "@/model/starreach/tables/types"

export type EmpireParams = EmpireRef

export type PickParams = TraitPickParams

export type ApplyParams = OptionParams

export type TagOfParams = {
	option: string
}

export type Tagging = {
	tags: string[]
	species: boolean
}

export type PoolParams = TraitPickParams & {
	advanced: boolean
}

export type Candidates = SpeciesTrait[]

export type LeviathanParams = {
	state: GameState
	empire: number
	dna: string
	trait: string
}
