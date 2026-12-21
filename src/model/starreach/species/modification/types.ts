import type { Species } from "@/model/starreach/species/types"
import type { GameState } from "@/model/starreach/state/types"

export type ModifyProject = {
	empire: number
	species: number
	addTraits: string[]
	removeTraits: string[]
	start: number
}

export type HybridRecord = {
	empire: number
	a: number
	b: number
	child: number
}

export type ModifiedRecord = {
	empire: number
	day: number
}

export type ModificationState = {
	projects: ModifyProject[]
	hybrids: HybridRecord[]
	history: ModifiedRecord[]
}

export type ModifySpeciesCommand = {
	kind: "modify-species"
	empire: number
	species: number
	addTraits: string[]
	removeTraits: string[]
}

export type ModifyRejection =
	| "unknown-species"
	| "not-allowed"
	| "no-change"
	| "unknown-trait"
	| "invalid-traits"
	| "trait-locked"
	| "already-modifying"
	| "research-debt"

export type ModifyResult = { accepted: true } | { accepted: false; reason: ModifyRejection }

export type ModifyParams = {
	state: GameState
	command: ModifySpeciesCommand
}

export type SpeciesRef = {
	state: GameState
	empire: number
	species: number
}

export type TraitsRef = SpeciesRef & {
	addTraits: string[]
	removeTraits: string[]
}

export type PairRef = {
	state: GameState
	empire: number
	a: number
	b: number
}

export type SpawnParams = {
	state: GameState
	empire: number
	parent: number
	child: Species
}

export type ShiftGroupsParams = {
	state: GameState
	empire: number
	from: number
	to: number
	share: number
}

export type FinishParams = {
	state: GameState
	project: ModifyProject
}

export type ColonyRef = {
	state: GameState
	colony: number
}

export type CrossbreedColonyParams = {
	state: GameState
	empire: number
	colony: number
}

export type ColonySpeciesPops = {
	species: number
	count: number
}

export type TraitSetParams = {
	state: GameState
	empire: number
	species: Species
	traits: string[]
}

export type TraitWeightParams = TraitSetParams & { trait: string }

export type ValueParams = {
	state: GameState
	empire: number
	species: Species
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type AreaParams = {
	state: GameState
	species: number
}
