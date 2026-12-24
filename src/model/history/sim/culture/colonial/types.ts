import type { ProvinceSeedDistanceParams } from "@/model/history/sim/nations/placement/frontier/types"
import type { GenesisPartition, GenesisProvinces } from "@/model/society/types"

export interface SettleColonialCulturesParams {
	cultures: GenesisPartition
	heritages: GenesisPartition
	nations: {
		seeds: ArrayLike<number>
		assignment: Int32Array
		// The colonizer of each colony and former colony, else -1.
		nationColonizer: Int32Array
	}
	// Per nation, the coastal colony an inland colony grew from, else -1.
	colonyRoot: Int32Array
	contactYear: Int32Array
	arrivalYear: Int32Array
	startYear: number
	population: Float32Array
	// Per mesh region.
	climateZones: Uint8Array
	provinces: Pick<GenesisProvinces, "count" | "seeds" | "adjOffset" | "adjList">
	waterAccess: Uint8Array
	r_xyz: Float32Array
	planetRadiusKm: number
	seed: number
}

export interface ColonyGroup {
	root: number
	colonizer: number
	provinces: number[]
	// Sum of the settler shares of the group's provinces.
	settlers: number
	// The culture its settlers carry: its own fork, or the colonizer's.
	culture: number
	forked: boolean
}

export interface ColonialDiagnostics {
	// Per province, 0 outside colonies.
	settlerShare: Float32Array
	// Per province with a settler majority, the colonizer's capital, else -1.
	settlerHome: Int32Array
	// Per province with settlers, the culture that is not the majority, else -1.
	minorityCulture: Int32Array
	groups: ColonyGroup[]
}

export interface ColonialCultures {
	cultures: GenesisPartition
	heritages: GenesisPartition
	// The colonizer culture of each fork, in culture order after the native ones.
	forkParents: Int32Array
	diagnostics: ColonialDiagnostics
}

export interface EdgeDistanceParams
	extends Pick<ProvinceSeedDistanceParams, "aProvince" | "bProvince"> {
	params: SettleColonialCulturesParams
}

export interface ColonyGroupsParams {
	params: SettleColonialCulturesParams
	settlerShare: Float32Array
}

export interface AssignSettlersParams {
	params: SettleColonialCulturesParams
	settlerShare: Float32Array
	groups: ColonyGroup[]
}

export interface SettledAssignment {
	assignment: Int32Array
	blendSecondary: Int32Array
	blendWeight: Float32Array
	settlerHome: Int32Array
	minorityCulture: Int32Array
}

export interface CultureSeedsParams {
	params: SettleColonialCulturesParams
	assignment: Int32Array
	forks: ColonyGroup[]
}

export interface RebuildPartitionsParams {
	params: SettleColonialCulturesParams
	settled: SettledAssignment
	forks: ColonyGroup[]
	forkParents: Int32Array
}

export interface JoinLanguagesParams {
	languages: GenesisPartition
	cultures: GenesisPartition
	forkParents: Int32Array
}

export interface InheritGenderParams {
	cultures: GenesisPartition
	forkParents: Int32Array
}
