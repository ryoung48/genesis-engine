import type { GenesisProvinces } from "@/model/society/types"

export interface IntegerMassParams {
	total: number
	weights: number[]
}

export interface BuildNationPlanParams {
	total: number
	nationPercentages?: number[]
	nationBuckets?: [number, number][]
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
	/** [JUSTIFICATION] when provided, only provinces where eraActiveMask[p] === 1 are eligible for nations; omitted entirely outside era-gated pipelines */
	eraActiveMask?: Uint8Array
	// [JUSTIFICATION] null where any province may hold a capital, unweighted (fast history, Earth imports).
	agrarian: Float32Array | null
	/** [JUSTIFICATION] era-specific nation budget percentages (must align with nationBuckets); omitted callers fall back to the default NATION_PERCENTAGES */
	nationPercentages?: number[]
	/** [JUSTIFICATION] era-specific province-size ranges for nation buckets; omitted callers fall back to ERAS.nationBuckets */
	nationBuckets?: [number, number][]
	leadingTechLevel: number
	/**
	 * Per-province migration wave (0 = settlement cradle, 1 = frontier).
	 * Frontier nations skew tribal; core nations skew toward established states.
	 * [JUSTIFICATION] not every pipeline computes a migration wave; the frontier/core tribal skew is simply skipped when absent
	 */
	migrationWave?: Float32Array
}
