import type { Colony, Stratum } from "@/model/starreach/colonies/types"
import type { Species } from "@/model/starreach/species/types"
import type { GameState } from "@/model/starreach/state/types"

export type LivingStandard =
	| "normal"
	| "good"
	| "stratified"
	| "subsistence"
	| "utopian"
	| "decadent"
	| "shared-burden"
	| "dystopian-society"
	| "worker-ownership"
	| "servitude"

export type IntegrationId = "no-integration" | "integrate-into-default"

export type PurgeType = "normal" | "neutering" | "displacement" | "labor-camps" | "processing"

export type SpeciesRights = {
	empire: number
	species: number
	citizenship: Stratum
	livingStandard: LivingStandard
	purge: PurgeType
	integration: IntegrationId
}

export type SetCitizenshipCommand = {
	kind: "set-citizenship"
	empire: number
	species: number
	citizenship: Stratum
}

export type SetLivingStandardCommand = {
	kind: "set-living-standard"
	empire: number
	species: number
	livingStandard: LivingStandard
}

export type SetPurgeCommand = {
	kind: "set-purge"
	empire: number
	species: number
	purge: PurgeType
}

export type SetIntegrationCommand = {
	kind: "set-integration"
	empire: number
	species: number
	integration: IntegrationId
}

export type ResettleCommand = { kind: "resettle"; empire: number; source: number; target: number; group: number; count: number }
export type ResettleParams = { state: GameState; command: ResettleCommand }
export type RightsCommand = ResettleCommand | SetCitizenshipCommand | SetLivingStandardCommand | SetPurgeCommand | SetIntegrationCommand

export type RightsRejection = "unaffordable" | "unknown-species" | "unknown-row" | "not-subspecies" | "not-permitted"

export type PermittedParams = {
	state: GameState
	empire: number
	citizenship: Stratum
}

export type RightsModifiersParams = {
	rights: SpeciesRights
}

export type RightsResult = { accepted: true } | { accepted: false; reason: RightsRejection }

export type RightsParams = {
	state: GameState
	command: RightsCommand
}

export type RightsRef = {
	state: GameState
	empire: number
	species: number
}

export type AddGroupParams = {
	state: GameState
	colony: number
	speciesId: number
	ethic: string
	count: number
}

export type InsertFounderParams = {
	state: GameState
	empire: number
	species: Species
}

export type RobotSpeciesParams = {
	state: GameState
	empire: number
}

export type MoveParams = {
	state: GameState
	source: Colony
	group: number
	amount: number
}

export type DestinationParams = {
	state: GameState
	source: Colony
	speciesId: number
}

export type Destination = {
	colony: Colony
	score: number
}

export type EmpireColoniesParams = {
	state: GameState
	empire: number
}


export type RobotTermsParams = {
	state: GameState
	colony: Colony
}
