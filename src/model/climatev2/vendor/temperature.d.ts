import type { CellRange } from "@/model/shared/parallel/types"
import type { TemperatureStage } from "./core.js"

export interface TemperatureHarmonics {
	c0: Float64Array
	c1r: Float64Array
	c1i: Float64Array
	c2r: Float64Array
	c2i: Float64Array
}

export interface ForcingTablesParams extends CellRange, TemperatureHarmonics {
	G: number
	landFrac: Float64Array
	lapseEff: Float64Array
	surfKm: Float64Array
	olr: { A: number; B: number }
	absorb: Float64Array
	space: Float64Array
}

export interface SeaMonthsParams extends CellRange, TemperatureHarmonics {
	grid: { step: number; w: number; h: number; radiusM: number; lat: Float64Array }
	G: number
	n: number
	phase: number
	sp: number
	landFrac: Float64Array
	wS: Float64Array
	offset: Float64Array
	Tn: Float64Array
}

export function energyBalanceTemperature(): TemperatureStage

export const TEMPERATURE_KERNELS: {
	forcingTables: (params: ForcingTablesParams) => void
	seaMonths: (params: SeaMonthsParams) => void
}
