import type { DejureTitles, TitleMembers } from "@/model/society/dejure/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface IntegerMassParams {
	total: number
	weights: number[]
}

export interface BuildNationPlanParams {
	total: number
	nationPercentages: number[]
	nationBuckets: [number, number][]
}

export interface SpreadBucketSizesParams {
	budget: number
	minSize: number
	maxSize: number
	count: number
}

export interface ComputeNationsParams {
	provinces: GenesisProvinces
	coastal: Uint8Array
	riverVisible: Uint8Array
	/** [JUSTIFICATION] callers rarely have water access pre-computed; when omitted it's derived from coastal/riverVisible via WATER_ACCESS.computeProvinceWaterAccess */
	waterAccess?: Uint8Array
	/** [JUSTIFICATION] the large-nation continent-spread bonus only applies to planets that track per-province continent ids; not every caller supplies one */
	provinceContinent?: Uint8Array
	habitability: Float32Array
	r_xyz: Float32Array
	seed: number
	// [JUSTIFICATION] Only procedural generation provides a historical calibration year.
	calibrationYear?: number
	/** [JUSTIFICATION] defaults to UNITS.defaultPlanetRadiusKm when the caller doesn't model a custom planet size */
	planetRadiusKm?: number
	/** [JUSTIFICATION] when provided, only provinces where activeMask[p] === 1 are eligible for nations; omitted entirely outside statehood-gated pipelines */
	activeMask?: Uint8Array
	// [JUSTIFICATION] null where any province may hold a capital, unweighted (Earth imports).
	agrarian: Float32Array | null
	nationPercentages: number[]
	nationBuckets: [number, number][]
	leadingTechLevel: number
	/**
	 * Per-province migration wave (0 = settlement cradle, 1 = frontier).
	 * Frontier nations skew tribal; core nations skew toward established states.
	 * [JUSTIFICATION] not every pipeline computes a migration wave; the frontier/core tribal skew is simply skipped when absent
	 */
	migrationWave?: Float32Array
}

export interface AssembleNationsParams {
	provinces: GenesisProvinces
	titles: DejureTitles
	titleMembers: TitleMembers
	habitability: Float32Array
	assignment: Int32Array
	seeds: number[]
	sizes: number[]
	nationTypes: Uint8Array
	nationColonizer: Int32Array
	waterAccess: Uint8Array
	seed: number
}

export interface BuildTitlesParams {
	provinces: GenesisProvinces
	active: Uint8Array
	habitability: Float32Array
	waterAccess: Uint8Array
}

export interface SeatNameSeedsParams {
	provinceCount: number
	seeds: ArrayLike<number>
	seed: number
}
