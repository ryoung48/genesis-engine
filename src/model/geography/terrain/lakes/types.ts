import type { GenesisRainfall } from "@/model/climate/types"
import type { BasinWaterBody } from "@/model/geography/terrain/endorheic/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface SelectCompactLakeFallbackParams {
	numRegions: number
	adjOffset: Int32Array
	adjList: Int32Array
	elevation: Float32Array
	lakeCells: number[]
	targetCellCount: number
}

export interface TrimLakeCorridorsParams {
	numRegions: number
	adjOffset: Int32Array
	adjList: Int32Array
	elevation: Float32Array
	lakeCells: number[]
}

export interface SelectConnectedLakeCellsParams {
	numRegions: number
	adjOffset: Int32Array
	adjList: Int32Array
	elevation: Float32Array
	basinCells: number[]
	targetCellCount: number
}

export type LakeKind = "none" | "fresh" | "salt" | "pan" | "brackish"

export interface ComputeLakesParams {
	mesh: Pick<
		SphereMesh,
		"numRegions" | "adjOffset" | "adjList" | "regionArea" | "r_xyz"
	>
	planetRadiusKm: number
	secondsPerYear: number
	elevation: Float32Array
	rainfall: Pick<GenesisRainfall, "annual">
	petMonthly: Float32Array
	waterLevel: Float32Array
	basinId: Int32Array
	basinTerminal: Uint8Array
	basinInflow: Float32Array
	basinEvaporation: Float32Array
	flow: Float32Array
	lakeKind: Uint8Array
	isLand: Uint8Array
	emergedLand?: Uint8Array
	elevationKm: Float32Array
}

export interface TypeEnclosedWaterParams {
	mesh: Pick<SphereMesh, "numRegions" | "adjOffset" | "adjList" | "regionArea">
	isLand: Uint8Array
	lakeKind: Uint8Array
	basinId: Int32Array
	basinTerminal: Uint8Array
	bodies: BasinWaterBody[]
	basinInflow: Float32Array
	basinEvaporation: Float32Array
	flow: Float32Array
	deficitMm: Float32Array
	areaM2: Float64Array
	secondsPerYear: number
}

export interface ComputeSubgraphNeighborCountParams {
	numRegions: number
	adjOffset: Int32Array
	adjList: Int32Array
	cells: number[]
}

export interface ComputeLakeSurfaceParams {
	lakeCells: number[]
	elevation: Float32Array
}

export interface EstimateSubgraphDiameterParams {
	numRegions: number
	adjOffset: Int32Array
	adjList: Int32Array
	cells: number[]
}
