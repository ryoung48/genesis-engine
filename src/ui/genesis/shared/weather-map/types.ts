import type { WeatherMapField } from "@/model/climate/weather/local/map/types"

export interface WeatherMapColorsParams {
	isLand: Uint8Array
	field: WeatherMapField | null
}
