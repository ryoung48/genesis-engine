import type { BilinearWeights } from "@/model/climatev2/outputs/types"
import type { PlanetClimateResult } from "@/model/climatev2/vendor/climate.js"
import type { CellRange } from "@/model/shared/parallel/types"

export interface DayCycleTilesParams extends CellRange {
	w: number
	G: number
	p: Record<string, number>
	earthDay: boolean
	omega: number
	omegaE: number
	orbit: { pressureScale: number }
	landFrac: Float64Array
	ice: Float64Array
	harm: Float64Array
	xr: Float64Array
	xi: Float64Array
	cos: Float64Array
	sin: Float64Array
	tiles: Float64Array
	rangeL: Float64Array
	rangeS: Float64Array
	heatK: Float64Array | null
	rectK: Float64Array | null
	lowR: Float64Array
	lowI: Float64Array
	wind2On: boolean
	offset: number
}

export interface DiurnalCellsParams {
	result: PlanetClimateResult
	weights: BilinearWeights
	isLand: Uint8Array
}

export interface DiurnalCells {
	monthly: Float32Array
	annual: Float32Array
}
