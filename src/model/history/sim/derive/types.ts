import type { GenesisLandmarks } from "@/model/geography/terrain/landmarks/types"
import type { NATIONS } from "@/model/history/sim/nations"
import type { StageTiming } from "@/model/shared/timing/types"
import type {
	FarmingResult,
	WayOfLifeArrays,
} from "@/model/society/farming/types"
import type { ProvincePopulation } from "@/model/society/population/types"
import type { GenesisPartition, GenesisProvinces } from "@/model/society/types"

export interface DeriveSocietyParams {
	isEarthImport: boolean
	provinces: GenesisProvinces | undefined
	population: ProvincePopulation | undefined
	landmarks: GenesisLandmarks
	coastal: Uint8Array
	waterAccess: Uint8Array
	riverVisible: Uint8Array
	r_xyz: Float32Array
	topography: Uint8Array | null
	vegetation: Uint8Array | null
	farming: FarmingResult | null
	wayOfLife: WayOfLifeArrays | null
	seed: number
	planetRadiusKm: number
	leaderLevel: number
	// [JUSTIFICATION] undefined outside statehood-gated pipelines -- means "all non-desolate provinces qualify".
	settledMask: Uint8Array | undefined
	// [JUSTIFICATION] undefined outside statehood-gated pipelines -- means "all non-desolate provinces qualify".
	statehoodMask: Uint8Array | undefined
	// [JUSTIFICATION] undefined outside the arrival-steered start: any held province may hold a capital.
	agrarianShare: Float32Array | undefined
	timings: StageTiming[]
}

export interface DerivedSociety {
	// [JUSTIFICATION] eras without statehood (e.g. paleolithic) produce no nations.
	nations: ReturnType<typeof NATIONS.computeNations> | undefined
	// [JUSTIFICATION] a world with no settled provinces produces no partitions.
	cultures: GenesisPartition | undefined
	// [JUSTIFICATION] follows cultures.
	heritages: GenesisPartition | undefined
	// [JUSTIFICATION] Earth imports and worlds without farming have no language families.
	// [JUSTIFICATION] follows cultures.
	cultureReligions: GenesisPartition | undefined
	// [JUSTIFICATION] follows cultureReligions.
	cultureReligionFamilies: Int32Array | undefined
	// [JUSTIFICATION] Only derived when religion families exist.
	cultureReligionFamilySources: Int32Array | undefined
}

export interface DeriveReligionMetadataParams {
	society: Pick<
		DerivedSociety,
		| "cultures"
		| "cultureReligions"
		| "cultureReligionFamilies"
		| "cultureReligionFamilySources"
	>
	population: ProvincePopulation | undefined
	agrarianShare: Float32Array | undefined
	seed: number
}

export interface ReligionMetadata {
	// [JUSTIFICATION] follows religions.
	religionTypes: Uint8Array | undefined
}

export interface ProjectReligionsParams {
	society: Pick<
		DerivedSociety,
		"cultures" | "cultureReligions" | "cultureReligionFamilies"
	>
	provinces: GenesisProvinces | undefined
	population: ProvincePopulation | undefined
}

export interface ProvinceReligions {
	// [JUSTIFICATION] worlds without culture-derived religions have no province religions.
	religions: GenesisPartition | undefined
	// [JUSTIFICATION] follows religions.
	religionFamilies: Int32Array | undefined
}

export interface RestrictGenderSystemsParams {
	cultures: GenesisPartition | undefined
	religions: GenesisPartition | undefined
	religionGender: Uint8Array | undefined
	seed: number
}
