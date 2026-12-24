import type {
	ForagerLand,
	RealmLandParams,
} from "@/model/history/sim/nations/placement/forager-land/types"
import type { DejureTitles, TitleMembers } from "@/model/society/dejure/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface PlaceCountriesParams {
	provinces: GenesisProvinces
	active: Uint8Array
	habitability: Float32Array
	waterAccess: Uint8Array
	provinceContinent: Uint8Array | undefined
	migrationWave: Float32Array | undefined
	r_xyz: Float32Array
	seed: number
	maxSpreadRad: number
	targets: number[]
	// [JUSTIFICATION] Only simulation placement supplies physical-area targets.
	targetAreasKm2?: number[]
	policy: PlacementPolicy
	// [JUSTIFICATION] null where any province may hold a capital without weighting.
	agrarian: Float32Array | null
	leaderLevel: number
}

export interface SharePocketParams {
	members: number[]
	provinces: GenesisProvinces
	assignment: Int32Array
	seeds: number[]
	sizes: number[]
	r_xyz: Float32Array
	foragerLand: ForagerLand
	claim: (params: RealmLandParams) => void
}

export interface PlacedCountries {
	assignment: Int32Array
	seeds: number[]
	sizes: number[]
}

export type PlacementPolicy = {
	kind: "simulation"
	titles: DejureTitles
	titleMembers: TitleMembers
}
