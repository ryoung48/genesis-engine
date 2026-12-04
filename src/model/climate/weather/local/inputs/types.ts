import type { LocalSolarState } from "@/model/climate/weather/local/clock/types"
export interface WeatherInputs {
	temperatureC: number
	temperatureNormalC: number
	monthlyTemperatureC: number
	dewPointC: number | null
	windU: number
	windV: number
	windSpeedMs: number
	gustMs: number
	cloudMean: number | null
	meanRateMmH: number
	monthlyRainMm: number
	dtrC: number | null
	solar: LocalSolarState
	convectiveBias: number
	surfaceC: number
	clearSurfaceC: number
	stormTrack: number
	pressureTendencyHpa: number
	upslopeRiseM: number
	cyclone: number
	katabaticMs: number
	branchDraw: number
	eventDraw: number
	precipitationDraw: number
	gustDraw: number
	layerDraw: number
}
export type WeatherSurface = "land" | "sea"

export interface WeatherCycloneCeilingParams {
	seaC: number
	pressureScale: number
}

export interface WeatherWindSpreadParams {
	eddyWindMs: number
	surface: WeatherSurface
	branch: number
}

export interface WeatherWindVectorParams {
	u: number
	v: number
	speedMs: number
}
