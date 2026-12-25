import type {
	GenesisClimate,
	GenesisHydrology,
	GenesisRainfall,
} from "@/model/climate/types"
import type { GenesisLakeSeasons } from "@/model/geography/terrain/lakes/season/types"
import type { GenesisRiverRegimes } from "@/model/geography/terrain/rivers/regime/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { GenesisParams } from "@/model/pipelines/types"

// [lonDeg, latDeg, flow, elevation, regime code]
export type RiverVertex = [number, number, number, number, number]

export interface GenesisRivers extends GenesisRiverRegimes, GenesisLakeSeasons {
	lines: RiverVertex[][]
	/** Maximum flow value for normalization */
	maxFlow: number
	/** Flow threshold (minimum flow for a river cell), in m3/s */
	minFlow: number
	/** Per-cell mean discharge from upstream thawed-rain runoff, in m3/s */
	flow: Float32Array
	/** Per-cell monthly discharge, length 12*N, indexed [month*N + r], in m3/s */
	flow_monthly: Float32Array
	/** Per-cell flag for cells of a major river, which trade, travel and battles read */
	visible: Uint8Array
	/** Per-cell flag for cells of any river on the map: the major rivers and those behind floodplain wetlands. Settlement, farming and provinces read it */
	drawn: Uint8Array
	/** Per-cell neighbour the cell drains to (-1 = none) */
	drainTarget: Int32Array
	/** Per-cell river system ID (-1 = not a river cell). Tributaries share the main river's ID. */
	riverId: Int32Array
	/** Real-world name per river system ID (Earth import only), indexed by riverId. */
	riverNames?: (string | null)[]
	/** Per-cell total length of the visible river system, in km. */
	riverLengthKm: Float32Array
	/** Per-cell terminal flag for the last visible river cell before its sink. */
	terminal: Uint8Array
	/** Terminal river cells that drain into ocean or other non-land water. */
	terminalCoastal: Uint8Array
	/** Terminal river cells that end in inland basins, lakes, or playas. */
	terminalInterior: Uint8Array
	/** Per-cell enclosed basin ID (-1 = not assigned to a basin) */
	basinId: Int32Array
	/** Per-cell water surface elevation (only meaningful for lake cells) */
	waterLevel: Float32Array
	/** Per-basin flag: lake evaporation outruns the river inflow, so nothing leaves the basin. */
	basinTerminal: Uint8Array
	/** Per-basin annual mean inflow at the outlets, in m3/s. */
	basinInflow: Float32Array
	basinEvaporation: Float32Array
	/** Per-cell lake kind: 0 none, 1 fresh lake, 2 salt lake, 3 pan. Filled by computeLakes. */
	lakeKind: Uint8Array
}

export interface ComputeRiversParams {
	mesh: SphereMesh
	elevation: Float32Array
	rainfall: GenesisRainfall
	climate: GenesisClimate
	hydrology: GenesisHydrology
	isLand: Uint8Array
	params?: Pick<
		GenesisParams,
		"planetRadiusKm" | "daysPerYear" | "hoursPerDay" | "maxElevation"
	>
}

export interface DropShallowBasinsParams {
	basinId: Int32Array
	elevation: Float32Array
	waterLevel: Float32Array
	params: ComputeRiversParams["params"]
}

export interface PolylineLengthKmParams {
	line: RiverVertex[]
	radiusKm: number
}
