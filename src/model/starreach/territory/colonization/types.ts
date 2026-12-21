import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Project } from "@/model/starreach/territory/projects/types"

export type ColonizeCommand = {
	kind: "colonize"
	empire: number
	ship: number
	body: number
}

export type ColonizeParams = {
	state: GameState
	command: ColonizeCommand
}

export type BodyParams = {
	state: GameState
	body: number
}

export type HabitabilityParams = {
	state: GameState
	empire: number
	body: number
}

export type ColonyCandidatesParams = {
	state: GameState
	empire: number
}

export type ColonyCandidate = {
	body: number
	habitability: number
	species: number
}

export type SpeciesHabitabilityParams = HabitabilityParams & {
	species: number
}

export type ColonistsParams = {
	state: GameState
	empire: number
}

export type BestSpecies = {
	species: number
	habitability: number
}

export type ColonyRef = {
	state: GameState
	colony: Colony
}

export type CompleteParams = {
	state: GameState
	project: Project
}

export type BestOfParams = HabitabilityParams & { species: readonly number[] }
