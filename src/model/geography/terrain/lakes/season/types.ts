import type { SphereMesh } from "@/model/mesh/types"

export type LakeSeason = "permanent" | "seasonal" | "drying"

export interface GenesisLakeSeasons {
	// Per-cell season code: 0 not a lake, otherwise 1 + index into LAKE_SEASON.seasons
	lakeSeason: Uint8Array
	// Months (0 to 11) of the lake's highest and lowest water
	lakeHigh: Uint8Array
	lakeLow: Uint8Array
	// The lake's level swing over the year, in m
	lakeSwingM: Float32Array
}

export interface ClassifyLakeSeasonsParams {
	mesh: Pick<SphereMesh, "numRegions" | "adjOffset" | "adjList" | "regionArea">
	planetRadiusKm: number
	secondsPerYear: number
	elevation: Float32Array
	rainfallMonthly: Float32Array
	petMonthly: Float32Array
	flow: Float32Array
	flowMonthly: Float32Array
	basinId: Int32Array
	basinTerminal: Uint8Array
	lakeKind: Uint8Array
	regulation: number
	out: GenesisLakeSeasons
}

export interface LakeYearParams {
	netM3: Float64Array
	areaM2: number
	secondsPerMonth: number
	outlet: boolean
}

export interface LakeYear {
	swingM: number
	high: number
	low: number
}
