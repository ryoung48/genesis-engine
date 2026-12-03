import type { HarmonicGrid } from "@/model/climatev2/harmonics/types"
import type { CellRange } from "@/model/shared/parallel/types"

export interface AirMassJob {
	time: number
	sun: Float64Array
}

export interface AirMassBatchParams {
	grid: HarmonicGrid
	jobs: AirMassJob[]
	c0: Float64Array
	c1r: Float64Array
	c1i: Float64Array
	c2r: Float64Array
	c2i: Float64Array
	landFrac: Float64Array
	landKm: Float64Array
	lapseEff: Float64Array
	uM: Float64Array
	vM: Float64Array
	faces: { e: Float64Array; n: Float64Array } | null
	dryLapse: number
	iceWarmC: number
	iceColdC: number
	stableSun: number
	mixedSun: number
	sunDays: number
	darkDays: number
	seaDays: number
}

export interface AirMassKernelParams extends AirMassBatchParams, CellRange {
	out: Float64Array
}
