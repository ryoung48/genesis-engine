import type { ActorKind } from "@/model/starreach/actors/types"
import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import type { SpeciesArchetype } from "@/model/starreach/tables/types"

export type CreateActorParams = {
	state: GameState
	kind: ActorKind
	type: string
	system: number
	archetype: SpeciesArchetype
	ethicWeights: Record<string, number>
	authority: string
	civics: string[]
	techTier: number
	resources: Record<string, number>
	pops: number
	cluster: number
	personality: string
}

export type ActorSpeciesParams = Pick<CreateActorParams, "kind" | "type" | "archetype"> & { rng: SharedRng }

export type EmpireRef = {
	state: GameState
	empire: number
}

export type HomeBodyParams = {
	state: GameState
	system: number
}

export type SurveyParams = EmpireRef & {
	systems: "all" | number[]
}

export type GrantAncestryParams = {
	state: GameState
	empire: number
	roots: string[]
} // M37b
