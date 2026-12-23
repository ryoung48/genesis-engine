export type RiverRegime = "permanent" | "flood" | "seasonal" | "dry"

export interface ClassifyRegimesParams {
	flowMonthly: Float32Array
	numRegions: number
	cells: number[]
	rainfallAnnual: Float32Array
	petMonthly: Float32Array
}

export interface GenesisRiverRegimes {
	// Per-cell regime code: 0 not a river, otherwise 1 + index into RIVER_REGIME.regimes
	regime: Uint8Array
	// First and last month (0 to 11) of a flood-season river's high water; the run can wrap past December
	floodFrom: Uint8Array
	floodTo: Uint8Array
	// Permanent river crossing land whose rain is under 35% of its potential evaporation
	farFed: Uint8Array
}
