import type { OceanWaveField } from "@/model/climate/ocean/waves/types"
import type { WeatherStormTable } from "@/model/climate/weather/local/storms/types"
import type { ProvinceSampleLocation } from "@/model/geography/terrain/provinces/locations/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type WeatherParticleSource = "sand" | "dust"

export interface WeatherBaseline {
	particleSource: WeatherParticleSource | null
	location: ProvinceSampleLocation
	temperature: Float32Array
	daylightHours: Float32Array
	dtr: Float32Array | null
	dewPoint: Float32Array | null
	rain: Float32Array
	rainSlopes: Float64Array
	windU: Float32Array
	windV: Float32Array
	cloud: Float32Array | null
	isLand: boolean
	aridity: number
	cycloneRisk: number
	tornadoRisk: number
	bare: boolean
	upwindRiseM: Float32Array
	katabaticDrive: Float32Array
	katabaticTowardRad: Float32Array
	eddyWindMs: Float32Array
	valid: boolean
}

export interface BuildWeatherBaselineParams {
	world: Pick<
		SerializedGenesisWorld,
		| "params"
		| "mesh"
		| "climate"
		| "dtr_monthly"
		| "rainfall"
		| "windMonthly"
		| "wind"
		| "oceanDist"
		| "vegetation"
		| "topography"
		| "isLand"
		| "cycloneRisk"
		| "tornadoRisk"
		| "elevation_km"
		| "iceMinMonthly"
		| "iceMaxMonthly"
	>
	location: ProvinceSampleLocation
	yearSeconds: number
	terrain: OceanWaveField
	storms: WeatherStormTable
}

export interface WeatherTerrainProfileParams {
	terrain: OceanWaveField
	world: BuildWeatherBaselineParams["world"]
	region: number
}

export interface WeatherTerrainProfile {
	upwindRiseM: Float32Array
	katabaticDrive: Float32Array
	katabaticTowardRad: Float32Array
}

export interface WeatherKatabaticParams {
	baseline: WeatherBaseline
	phase: number
}

export interface WeatherKatabatic {
	drive: number
	towardRad: number
}

export interface WeatherUpslopeParams {
	baseline: WeatherBaseline
	windU: number
	windV: number
	windSpeedMs: number
}

export interface WeatherMonthWeightsParams {
	phase: number
}

export interface WeatherMonthWeights {
	lower: number
	upper: number
	weight: number
}

export interface SampleMonthlyWeatherParams {
	values: ArrayLike<number>
	phase: number
}

export interface WeatherRainRateParams {
	baseline: WeatherBaseline
	phase: number
	yearSeconds: number
}
