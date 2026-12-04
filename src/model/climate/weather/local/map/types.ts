import type { WeatherInstant } from "@/model/climate/weather/local/clock/types"
import type { WeatherContext } from "@/model/climate/weather/local/types"
import type { SphereMesh } from "@/model/mesh/types"

export type WeatherMapMode = "waves"

export interface WeatherMapWorld {
	mesh: Pick<SphereMesh, "adjOffset" | "adjList">
	isLand: Uint8Array
	regionProvince: Int32Array | null
}

export interface WeatherMapQuery {
	mode: WeatherMapMode
	instant: WeatherInstant
}

export interface SampleWeatherMapParams extends WeatherMapQuery {
	context: WeatherContext
	world: WeatherMapWorld
}

export interface WeatherMapField {
	mode: WeatherMapMode
	seconds: number
	heightM: Float32Array
	status: "ready" | "unavailable"
}
