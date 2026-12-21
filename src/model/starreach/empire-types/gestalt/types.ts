import type { Colony, PopGroup } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Species } from "@/model/starreach/species/types"
import type { AuthorityKind, DroneKindRow, GestaltCitizenshipRow, EconomyJob } from "@/model/starreach/tables/types"

export type KindRef = { kind: AuthorityKind }

export type JobTermsParams = KindRef & { row: EconomyJob }

export type JobTerms = Pick<DroneKindRow, "produces" | "upkeep">

export type JobAmenitiesParams = KindRef & { row: EconomyJob }

export type AssemblesParams = {
	state: GameState
	empire: number
	species: number
}

export type MachineSpeciesParams = { species: Species }

export type GroupOutputParams = {
	state: GameState
	colony: Colony
	group: PopGroup
}

export type RuleParams = {
	state: GameState
	empire: number
}

export type CivicRule = GestaltCitizenshipRow

