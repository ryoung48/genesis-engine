import type { ClimateOrbit } from "@/model/climatev2/vendor/insolation.js"

export interface WeatherPlanet {
	gravityScale: number
	pressureScale: number
	lapseKPerKm: number
	liftFactor: number
	thunderstormDewPointC: number
	systemScale: number
}

export interface WeatherPlanetParams {
	orbit: Pick<
		ClimateOrbit,
		"rotationRateRadS" | "gravityScale" | "pressureScale"
	>
	radiusKm: number
	gravityMs2: number
}
