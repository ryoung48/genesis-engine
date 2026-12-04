import type {
	OceanSeaIce,
	OceanWaveField,
} from "@/model/climate/ocean/waves/types"
import type { MarineSwell } from "@/model/climate/weather/local/marine/swell/types"
import type { LocalWeatherValues } from "@/model/climate/weather/local/types"

export type MarineSeaState =
	| "calm"
	| "smooth"
	| "slight"
	| "moderate"
	| "rough"
	| "veryRough"
	| "high"
	| "veryHigh"
	| "phenomenal"
	| "iceCovered"

export interface MarineWaves {
	heightM: number
	swellM: number
	swellFromDeg: number | null
	swellPeriodS: number | null
	state: MarineSeaState
	fromDeg: number | null
	fetchKm: number
}

export interface MarineWavesParams {
	field: OceanWaveField
	sea: number
	ice: OceanSeaIce
	swell: MarineSwell
	values: Pick<
		LocalWeatherValues,
		| "windU"
		| "windV"
		| "windSpeedMs"
		| "windDirectionDeg"
		| "temperatureNormalC"
	>
}
