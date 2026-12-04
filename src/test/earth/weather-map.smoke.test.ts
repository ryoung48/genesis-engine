import { expect, it } from "vitest"
import { LOCAL_WEATHER } from "@/model/climate/weather/local"
import { WEATHER_MAP } from "@/model/climate/weather/local/map"
import type { WeatherMapWorld } from "@/model/climate/weather/local/map/types"
import { WEATHER_FIXTURE } from "@/test/earth/fixtures/local-weather"

it("colors only ocean-facing coastal cells with the weather card's wave height", () => {
	const context = WEATHER_FIXTURE.context()
	const xyz = new Float32Array([
		1,
		0,
		0,
		Math.cos(0.01),
		Math.sin(0.01),
		0,
		0,
		1,
		0,
		0,
		0,
		1,
	])
	const mesh = {
		r_xyz: xyz,
		adjOffset: new Int32Array([0, 1, 2, 3, 4]),
		adjList: new Int32Array([1, 0, 3, 2]),
	}
	context.marine = {
		...mesh,
		neighborDist: new Float32Array(4).fill(0.01),
		openWater: new Uint8Array([0, 1, 0, 0]),
		radiusKm: 6371,
		gravityMs2: 9.81,
	}
	context.provinces[0].marine = {
		baseline: {
			...context.provinces[0].baselines[0],
			isLand: false,
			location: { region: 1, weight: 1, xyz: [xyz[3], xyz[4], 0] },
		},
		swell: null,
		shore: {
			region: 0,
			latitudeDeg: 0,
			xyz: [1, 0, 0],
			springRangeM: 1,
			lagDraw: 0,
		},
		ice: { perennial: false, seasonal: false },
	}
	const instant = WEATHER_FIXTURE.instant()
	const world: WeatherMapWorld = {
		mesh,
		isLand: new Uint8Array([1, 0, 1, 0]),
		regionProvince: new Int32Array([0, -1, 0, -1]),
	}
	const field = WEATHER_MAP.sample({ context, world, mode: "waves", instant })
	const card = LOCAL_WEATHER.sampleProvince({ context, province: 0, instant })
	expect(field.heightM[0]).toBeCloseTo(card.marine!.waves!.heightM, 5)
	expect(Number.isNaN(field.heightM[1])).toBe(true)
	expect(Number.isNaN(field.heightM[2])).toBe(true)
})
