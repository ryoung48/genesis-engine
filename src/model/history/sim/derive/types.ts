import type { GenesisLandmarks } from "@/model/geography/terrain/landmarks/types"
import type { NATIONS } from "@/model/history/sim/nations"
import type { StageTiming } from "@/model/shared/timing/types"
import type { ProvincePopulation } from "@/model/society/population/types"
import type {
	GenesisNationHierarchy,
	GenesisPartition,
	GenesisProvinces,
} from "@/model/society/types"

export interface DeriveSocietyParams {
	isEarthImport: boolean
	provinces: GenesisProvinces | undefined
	population: ProvincePopulation | undefined
	landmarks: GenesisLandmarks
	coastal: Uint8Array
	waterAccess: Uint8Array
	riverVisible: Uint8Array
	r_xyz: Float32Array
	seed: number
	planetRadiusKm: number
	leaderLevel: number
	// [JUSTIFICATION] undefined outside statehood-gated pipelines -- means "all non-desolate provinces qualify".
	settledMask: Uint8Array | undefined
	// [JUSTIFICATION] undefined outside statehood-gated pipelines -- means "all non-desolate provinces qualify".
	statehoodMask: Uint8Array | undefined
	// [JUSTIFICATION] undefined outside the arrival-steered start: any held province may hold a capital.
	agrarianShare: Float32Array | undefined
	// [JUSTIFICATION] procedural worlds with nations receive them from the chronicle; undefined elsewhere (Earth imports, pre-nation levels).
	nations: GenesisNationHierarchy | undefined
	timings: StageTiming[]
}

export interface DerivedSociety {
	// [JUSTIFICATION] eras without statehood (e.g. paleolithic) produce no nations.
	nations: ReturnType<typeof NATIONS.computeNations> | undefined
	// [JUSTIFICATION] a world with no settled provinces produces no partitions.
	cultures: GenesisPartition | undefined
	// [JUSTIFICATION] follows cultures.
	heritages: GenesisPartition | undefined
	// [JUSTIFICATION] follows cultures.
	religions: GenesisPartition | undefined
	// [JUSTIFICATION] follows religions.
	religionFamilies: Int32Array | undefined
	// [JUSTIFICATION] follows religions.
	religionTypes: Uint8Array | undefined
	// [JUSTIFICATION] Earth imports and worlds without religions have no gender preference.
	religionGender: Uint8Array | undefined
}
