import type { GameState } from "@/model/starreach/state/types"
import type { FaunaFleetRow, FaunaMixRow, FaunaTemplateRow } from "@/model/starreach/tables/types"

export type FaunaSite = {
	system: number
	template: string
}

export type FaunaFleetRecord = {
	fleet: number
	home: number
	system: number
	country: string
	wanders: boolean
	salvage: number
}

export type FaunaTravel = {
	kind: "mining" | "aggressive" | "shard"
	to: number
	arrive: number
}

export type FaunaProvocation = {
	empire: number
	actor: number
	until: number
}

export type FaunaState = {
	sites: FaunaSite[]
	fleets: FaunaFleetRecord[]
	travels: FaunaTravel[]
	provoked: FaunaProvocation[]
	crystalsSplit: number
	nextDecade: number
}

export type StateRef = {
	state: GameState
}

export type SystemRef = StateRef & {
	system: number
}

export type SpeciesRef = StateRef & {
	species: string
}

export type SpawnFleetParams = StateRef & {
	system: number
	row: FaunaFleetRow
}

export type SpawnMixParams = StateRef & {
	system: number
	country: string
	mix: FaunaMixRow[]
}

export type SpawnTemplateParams = StateRef & {
	system: number
	template: FaunaTemplateRow
}

export type ActorParams = StateRef & {
	country: string
	system: number
}

export type Candidate = {
	system: number
	template: FaunaTemplateRow
	weight: number
}

export type Cluster = {
	x: number
	y: number
}

export type PowerRef = StateRef & {
	empire: number
}

export type TravelParams = StateRef & {
	from: number
	maxJumps: number
}

export type ArrivalParams = StateRef & {
	travel: FaunaTravel
}

export type ProvokeParams = StateRef & {
	empire: number
	system: number
}

export type ClosedRuleRef = StateRef & {
	empire: number
	system: number
}
