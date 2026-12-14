import type { IdentitySeeds } from "@/model/history/sim/nested-partition/types"
import type { CultureEdgesParams } from "@/model/history/sim/travel-cost/types"
import type { Route } from "@/model/society/infrastructure/transport/types"
import type { GenesisPartition } from "@/model/society/types"

export interface ComputeLanguageAreasParams {
	travel: CultureEdgesParams
	routes: Route[]
	inhabited: Uint8Array
	cultures: GenesisPartition
	heritages: GenesisPartition
	population: Float32Array
	contactYear: Int32Array
	startYear: number
	seed: number
}

export interface CultureContact {
	a: number
	b: number
	count: number
	cost: number
}

export interface CultureLinksParams {
	contacts: CultureContact[]
	params: ComputeLanguageAreasParams
}

export interface LayerAreasParams {
	params: Pick<ComputeLanguageAreasParams, "cultures">
	assignment: Int32Array
	seeds: Int32Array
	identity: IdentitySeeds
}

export interface AddLinkParams {
	a: number
	b: number
	cost: number
}
