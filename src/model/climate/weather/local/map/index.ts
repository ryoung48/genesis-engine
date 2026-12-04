import { LOCAL_WEATHER } from "@/model/climate/weather/local"
import type {
	SampleWeatherMapParams,
	WeatherMapField,
} from "@/model/climate/weather/local/map/types"

function sample({
	context,
	world,
	mode,
	instant,
}: SampleWeatherMapParams): WeatherMapField {
	const count = world.isLand.length
	const field: WeatherMapField = {
		mode,
		seconds: instant.seconds,
		heightM: new Float32Array(count).fill(NaN),
		status: "ready",
	}
	const heights = new Map<number, number>()
	for (const province of context.provinces) {
		if (!province.marine) continue
		const marine = LOCAL_WEATHER.sampleMarine({
			context,
			marine: province.marine,
			instant,
		})
		if (marine.waves)
			heights.set(province.location.province, marine.waves.heightM)
	}
	for (let r = 0; r < count; r++) {
		if (!world.isLand[r]) continue
		const height = heights.get(world.regionProvince?.[r] ?? -1)
		if (height === undefined) continue
		for (
			let j = world.mesh.adjOffset[r];
			j < world.mesh.adjOffset[r + 1];
			j++
		) {
			if (context.marine?.openWater[world.mesh.adjList[j]]) {
				field.heightM[r] = height
				break
			}
		}
	}
	if (!heights.size) field.status = "unavailable"
	return field
}

export const WEATHER_MAP = { sample }
