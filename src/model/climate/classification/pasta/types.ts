import type {
	GenesisClimate,
	GenesisHydrology,
	GenesisRainfall,
} from "@/model/climate/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { CellRange } from "@/model/shared/parallel/types"

export type GdmParams = {
	temp: number
	monthDays: number
	base: number
	platStart: number
	platEnd: number
	comp: number
}

export type GddiDayParams = {
	insolationWm2: number
	baseline: number
}

export type GddTotalParams = {
	gdd: Float64Array
	gint: Float64Array
	gddAcc: Float64Array
	giAcc: Float64Array
	gintInterruptionThreshold: number | null
}

export type PastaThresholds = {
	cool: number
	cold: number
	frigid: number
	hot: number
	torrid: number
	boil: number
	iceThickness: number
	iceWarmest: number
	barrenGddz: number
	semidesertAr: number
	desertAr: number
	tundraGdd: number
	drySavannaGar: number
	lowGrs: number
	rainforestAr: number
	rainforestGsPrecipToPet: number
	hyperpluvialEvr: number
	forestAr: number
	borealGdd: number
	pluvialGsPrecipToPet: number
}

export type ClassifyOceanParams = PastaClassificationBuffers & {
	seaIceMonths: number
	dpm: number
	warmest: number
	coldest: number
	thresholds: PastaThresholds
}

export type ClassifyLandParams = PastaClassificationBuffers & {
	rain: Float64Array
	petBuf: Float64Array
	aetBuf: Float64Array
	mGDD: Float64Array
	iceVal: number
	dpm: number
	gintThreshold: number
	warmest: number
	coldest: number
	thresholds: PastaThresholds
}

export type ComputePastaZonesParams = {
	mesh: SphereMesh
	isLand: Uint8Array
	temperatureMonthly: Float32Array
	temperatureMax: Float32Array
	temperatureMin: Float32Array
	insolationMonthly: Float32Array
	rainfallMonthly: Float32Array
	petMonthly: Float32Array
	aetMonthly: Float32Array
	params: GenesisParams
	seaIceMonths: Uint8Array
	thresholds: PastaThresholds
	/** Omitted when no ice model has been computed. */
	iceThickness?: Float32Array
}

export type AssignEarthPastaClimateParams = Omit<
	AssignPastaClimateParams,
	"hydrology"
> & {
	/** Omitted when observed monthly temperature ranges are unavailable. */
	realDtrMonthly?: Float32Array
}

export type PastaDebug = {
	ar: Float32Array
	gdd: Float32Array
	gar: Float32Array
	grs: Float32Array
	gint: Float32Array
	gdd_monthly: Float32Array
	gint_monthly: Float32Array
	minT: Float32Array
	maxT: Float32Array
}

export type PastaClassificationBuffers = {
	temps: Float64Array
	insol: Float64Array
	mGDDz: Float64Array
	mGInt: Float64Array
	gddAccBuf: Float64Array
	giAccBuf: Float64Array
}

export type AssignPastaClimateParams = {
	mesh: SphereMesh
	isLand: Uint8Array
	climate: GenesisClimate
	rainfall: GenesisRainfall
	hydrology: GenesisHydrology
	params: GenesisParams
	/** Omitted when no ice model has been computed. */
	iceThickness?: Float32Array
}

export interface PastaZoneCellsParams extends CellRange {
	isLand: Uint8Array
	temperatureMonthly: Float32Array
	temperatureMax: Float32Array
	temperatureMin: Float32Array
	insolationMonthly: Float32Array
	rainfallMonthly: Float32Array
	petMonthly: Float32Array
	aetMonthly: Float32Array
	iceThickness: Float32Array | null
	seaIceMonths: Uint8Array
	dpm: number
	parFactor: number
	gintThreshold: GenesisParams["pastaGintThreshold"]
	thresholds: PastaThresholds
	zones: Uint8Array
	ar: Float32Array
	gdd: Float32Array
	gar: Float32Array
	grs: Float32Array
	gint: Float32Array
	gdd_monthly: Float32Array
	gint_monthly: Float32Array
	minT: Float32Array
	maxT: Float32Array
}
