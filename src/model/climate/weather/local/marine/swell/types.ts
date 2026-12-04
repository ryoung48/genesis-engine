import type { OceanWaveField } from "@/model/climate/ocean/waves/types"
import type { WeatherInstant } from "@/model/climate/weather/local/clock/types"
import type { WeatherStormTable } from "@/model/climate/weather/local/storms/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface MarineSwellClimate {
	numRegions: number
	windU: Float32Array
	windV: Float32Array
	temperature: Float32Array
	iceMin: Float32Array
	iceMax: Float32Array
	storms: WeatherStormTable
	systemScale: number
}

export interface MarineSwellSources {
	region: Int32Array
	bearing: Uint8Array
	distanceKm: Float32Array
	fetchKm: Float32Array
	towardEast: Float32Array
	towardNorth: Float32Array
}

export interface MarineSwell {
	heightM: number
	fromDeg: number | null
	periodS: number | null
}

export interface MarineSwellClimateParams {
	world: Pick<
		SerializedGenesisWorld,
		"mesh" | "climate" | "windMonthly" | "iceMinMonthly" | "iceMaxMonthly"
	>
	storms: WeatherStormTable
	systemScale: number
}

export interface MarineSwellSourcesParams {
	field: OceanWaveField
	sea: number
	systemKm: number
}

export interface MarineSwellSampleParams {
	seed: number
	field: OceanWaveField
	climate: MarineSwellClimate
	sources: MarineSwellSources
	instant: WeatherInstant
}
