import { HUMIDITY } from "@/model/climate/precipitation/humidity"
import type {
	WeatherPlanet,
	WeatherPlanetParams,
} from "@/model/climate/weather/local/planet/types"
import { WEATHER_STORMS } from "@/model/climate/weather/local/storms"

const EARTH_LAPSE_K_PER_KM = 6.5
const EARTH_THUNDERSTORM_DEW_POINT_C = ((55 - 32) * 5) / 9

function build({
	orbit,
	radiusKm,
	gravityMs2,
}: WeatherPlanetParams): WeatherPlanet {
	const { gravityScale, pressureScale } = orbit
	const lapseKPerKm = EARTH_LAPSE_K_PER_KM * gravityScale
	return {
		gravityScale,
		pressureScale,
		lapseKPerKm,
		liftFactor: Math.sqrt(gravityScale / pressureScale),
		thunderstormDewPointC: HUMIDITY.dewPointFromVaporPressureKpa(
			HUMIDITY.saturationVaporPressureKpa(EARTH_THUNDERSTORM_DEW_POINT_C) *
				pressureScale,
		),
		systemScale: WEATHER_STORMS.systemScale({
			rotationRateRadS: orbit.rotationRateRadS,
			radiusKm,
			lapseKPerKm,
			gravityMs2,
		}),
	}
}

export const WEATHER_PLANET = { build }
