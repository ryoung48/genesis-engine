import type { WeatherMapMode } from "@/model/climate/weather/local/map/types"
import { MARINE_WAVES } from "@/model/climate/weather/local/marine/waves"
import { COLOR_INTERPOLATION } from "@/model/shared/color/color-interpolation"
import { COLOR_PALETTES } from "@/model/shared/color/color-palettes"
import { uiWeatherMap } from "@/ui/components/tokens"
import type { WeatherMapColorsParams } from "@/ui/genesis/shared/weather-map/types"

function mode(value: string): WeatherMapMode | null {
	return value === "waves" ? value : null
}

function waveColor(height: number): [number, number, number] {
	const bounds = MARINE_WAVES.seaStateBoundsM
	const last = bounds.length - 1
	let band = 1
	while (band < last && height >= bounds[band]) band++
	const lower = bounds[band - 1]
	const within = (height - lower) / (bounds[band] - lower)
	return COLOR_INTERPOLATION.sampleColorStops({
		stops: COLOR_PALETTES.waveHeightStops,
		t: (band - 1 + Math.max(0, Math.min(1, within))) / last,
	})
}

function colors({ isLand, field }: WeatherMapColorsParams): Float32Array {
	const rgb = new Float32Array(isLand.length * 3)
	for (let r = 0; r < isLand.length; r++) {
		const color =
			field && Number.isFinite(field.heightM[r])
				? waveColor(field.heightM[r])
				: isLand[r]
					? uiWeatherMap.land
					: uiWeatherMap.ocean
		for (let channel = 0; channel < 3; channel++)
			rgb[3 * r + channel] = color[channel]
	}
	return rgb
}

export const WEATHER_MAP_DISPLAY = { mode, waveColor, colors }
