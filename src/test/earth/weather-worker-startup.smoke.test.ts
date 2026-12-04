import { expect, it, vi } from "vitest"
import type {
	LocalWeatherResponse,
	LocalWeatherWorkerScope,
} from "@/model/climate/weather/local/types"

it("boots the weather worker before application modules are initialized", async () => {
	vi.resetModules()
	const messages: LocalWeatherResponse[] = []
	const scope: LocalWeatherWorkerScope = {
		onmessage: null,
		postMessage: (message) => messages.push(message),
	}
	vi.stubGlobal("self", scope)
	try {
		await import("@/model/climate/weather/local/local-weather.worker")
		expect(scope.onmessage).toBeTypeOf("function")
		const { WEATHER_FIXTURE } = await import(
			"@/test/earth/fixtures/local-weather"
		)
		await scope.onmessage!({
			data: {
				type: "init",
				revision: 1,
				requestId: 1,
				context: WEATHER_FIXTURE.context(),
				mapWorld: {
					mesh: {
						adjOffset: new Int32Array(2),
						adjList: new Int32Array(),
					},
					isLand: new Uint8Array([1]),
					regionProvince: new Int32Array([0]),
				},
			},
		})
		await scope.onmessage!({
			data: {
				type: "map",
				revision: 1,
				requestId: 2,
				mode: "waves",
				instant: WEATHER_FIXTURE.instant(),
			},
		})
		expect(messages.map((message) => message.type)).toEqual([
			"initialized",
			"map",
		])
	} finally {
		vi.unstubAllGlobals()
	}
})
