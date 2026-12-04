import { LOCAL_WEATHER } from "@/model/climate/weather/local"
import { WEATHER_CLOCK } from "@/model/climate/weather/local/clock"
import type { WeatherInstant } from "@/model/climate/weather/local/clock/types"
import type { WeatherMapQuery } from "@/model/climate/weather/local/map/types"
import type {
	LocalWeatherRequest,
	LocalWeatherResponse,
} from "@/model/climate/weather/local/types"
import type {
	CreateWeatherClientParams,
	PendingWeatherRequest,
	WeatherClient,
	WeatherClientQuery,
} from "@/ui/genesis/view/local-weather-client/types"

export function createWeatherClient({
	world,
	revision,
	representatives,
}: CreateWeatherClientParams): WeatherClient {
	let worker: Worker | null = null
	let initialized: Promise<void> | null = null
	let disposed = false
	let nextId = 0
	const pending = new Map<number, PendingWeatherRequest>()
	function fail(error: Error) {
		for (const item of pending.values()) item.reject(error)
		pending.clear()
	}
	function send(request: LocalWeatherRequest): Promise<LocalWeatherResponse> {
		return new Promise((resolve, reject) => {
			if (disposed || !worker) {
				reject(
					new Error(
						disposed ? "Weather worker disposed" : "Weather worker unavailable",
					),
				)
				return
			}
			pending.set(request.requestId, { resolve, reject })
			worker.postMessage(request)
		})
	}
	async function initialize() {
		await new Promise((resolve) => window.setTimeout(resolve, 0))
		if (disposed) throw new Error("Weather worker disposed")
		const instant = WEATHER_CLOCK.resolve({
			params: world.params,
			elapsedYears: 0,
			manual: null,
		})
		const context = await LOCAL_WEATHER.createContext({
			world,
			revision,
			representatives,
			yearSeconds: instant.yearSeconds,
		})
		if (disposed) throw new Error("Weather worker disposed")
		worker = new Worker(
			new URL(
				"../../../../model/climate/weather/local/local-weather.worker.ts",
				import.meta.url,
			),
			{ type: "module" },
		)
		worker.onmessage = (event: MessageEvent<LocalWeatherResponse>) => {
			const result = event.data
			if (result.revision !== revision || disposed) return
			const item = pending.get(result.requestId)
			pending.delete(result.requestId)
			if (result.type === "error") item?.reject(new Error(result.message))
			else item?.resolve(result)
		}
		worker.onerror = (event) => {
			const detail =
				event.message ||
				event.error?.message ||
				"Worker startup or module loading failed"
			const source = event.filename
				? ` (${event.filename}:${event.lineno})`
				: ""
			fail(new Error(`Weather worker failed: ${detail}${source}`))
			worker?.terminate()
			worker = null
			initialized = null
		}
		await send({
			type: "init",
			context,
			revision,
			requestId: ++nextId,
			mapWorld: {
				mesh: {
					adjOffset: world.mesh.adjOffset,
					adjList: world.mesh.adjList,
				},
				isLand: world.isLand,
				regionProvince: world.provinces?.regionProvince ?? null,
			},
		})
	}
	async function request(
		query: WeatherClientQuery,
	): Promise<LocalWeatherResponse> {
		initialized ??= initialize()
		await initialized
		return send({
			type: "snapshot",
			revision,
			requestId: ++nextId,
			province: query.province,
			instant: query.instant,
		})
	}
	async function field(instant: WeatherInstant): Promise<LocalWeatherResponse> {
		initialized ??= initialize()
		await initialized
		return send({ type: "field", revision, requestId: ++nextId, instant })
	}
	function dispose() {
		disposed = true
		worker?.terminate()
		worker = null
		fail(new Error("Weather worker disposed"))
	}
	async function map(query: WeatherMapQuery): Promise<LocalWeatherResponse> {
		initialized ??= initialize()
		await initialized
		return send({ type: "map", revision, requestId: ++nextId, ...query })
	}
	return { request, field, map, dispose }
}
