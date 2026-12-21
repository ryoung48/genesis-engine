import type { Colony, PopGroup } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ConversionForm } from "@/model/starreach/tables/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type SpeciesRef = EmpireRef & {
	species: number
}

export type FormRef = EmpireRef & {
	form: ConversionForm
}

export type Entry = {
	colony: Colony
	group: PopGroup
}

export type PickParams = {
	state: GameState
	entries: Entry[]
}

export type TransferParams = {
	state: GameState
	entry: Entry
	species: number
	amount: number
}

export type TargetParams = FormRef & {
	species: number
}

export type EligibleParams = FormRef & {
	colony?: Colony // [JUSTIFICATION] assimilation works one colony at a time; every other caller sweeps the whole empire
}

export type BatchParams = FormRef & {
	count: number
	within: (entry: Entry) => boolean
}

export type SweepParams = FormRef & {
	within: (entry: Entry) => boolean
}

export type AssimilateColonyParams = EmpireRef & {
	colony: Colony
}

export type LineageParams = EmpireRef & {
	entry: Entry
}

export type DerivedParams = {
	state: GameState
	species: number
	form: ConversionForm
}

export type ColonyRef = {
	state: GameState
	colony: Colony
}
