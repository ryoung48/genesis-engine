import { LOCAL_WEATHER } from "@/model/climate/weather/local"
import type { WeatherMapWorld } from "@/model/climate/weather/local/map/types"
import { WEATHER_OUTLOOK } from "@/model/climate/weather/local/outlook"
import type {
	WeatherHour,
	WeatherMonth,
} from "@/model/climate/weather/local/outlook/types"
import type {
	LocalWeatherWorkerScope,
	WeatherContext,
	WeatherFieldCell,
	WeatherSnapshot,
} from "@/model/climate/weather/local/types"

let context: WeatherContext | null = null
let mapWorld: WeatherMapWorld | null = null
const cache = new Map<string, WeatherSnapshot>()
const hours = new Map<string, WeatherHour[]>()
const months = new Map<number, WeatherMonth[]>()
let field: { seconds: number; cells: WeatherFieldCell[] } | null = null
const scope = self as unknown as LocalWeatherWorkerScope

scope.onmessage = async (event) => {
	const request = event.data
	const { revision, requestId } = request
	try {
		if (request.type === "dispose") {
			context = null
			mapWorld = null
			cache.clear()
			hours.clear()
			months.clear()
			field = null
			return
		}
		if (request.type === "init") {
			context = request.context
			mapWorld = request.mapWorld
			cache.clear()
			hours.clear()
			months.clear()
			field = null
			scope.postMessage({ type: "initialized", revision, requestId })
			return
		}
		if (!context || context.revision !== revision) return
		if (request.type === "map") {
			if (!mapWorld) throw new Error("Weather map geometry unavailable")
			const activeContext = context
			const activeWorld = mapWorld
			const { WEATHER_MAP } = await import("@/model/climate/weather/local/map")
			scope.postMessage({
				type: "map",
				revision,
				requestId,
				field: WEATHER_MAP.sample({
					context: activeContext,
					world: activeWorld,
					mode: request.mode,
					instant: request.instant,
				}),
			})
			return
		}
		if (request.type === "field") {
			const seconds = request.instant.seconds
			if (field?.seconds !== seconds)
				field = {
					seconds,
					cells: LOCAL_WEATHER.sampleField({
						context,
						instant: request.instant,
					}),
				}
			scope.postMessage({
				type: "field",
				revision,
				requestId,
				cells: field.cells,
			})
			return
		}
		if (request.type === "snapshot") {
			const key = `${request.province}:${request.instant.seconds}`
			const snapshot =
				cache.get(key) ??
				LOCAL_WEATHER.sampleProvince({
					context,
					province: request.province,
					instant: request.instant,
				})
			const query = {
				context,
				province: request.province,
				instant: request.instant,
			}
			const hourly = hours.get(key) ?? WEATHER_OUTLOOK.hourly(query)
			const monthly =
				months.get(request.province) ?? WEATHER_OUTLOOK.monthly(query)
			cache.delete(key)
			cache.set(key, snapshot)
			hours.delete(key)
			hours.set(key, hourly)
			months.set(request.province, monthly)
			if (cache.size > 256) {
				const oldest = cache.keys().next().value as string
				cache.delete(oldest)
				hours.delete(oldest)
			}
			if (months.size > 256) months.delete(months.keys().next().value as number)
			scope.postMessage({
				type: "snapshot",
				revision,
				requestId,
				snapshot,
				outlook: { hourly, monthly },
			})
		}
	} catch (error) {
		scope.postMessage({
			type: "error",
			revision,
			requestId,
			message: error instanceof Error ? error.message : String(error),
		})
	}
}
