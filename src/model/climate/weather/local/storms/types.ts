import type { ClimateOrbit } from "@/model/climatev2/vendor/insolation.js"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface WeatherStormTable {
	eddyWindMs: Float32Array
	substellar: Float32Array | null
}

export interface WeatherStormTableParams {
	mesh: Pick<SerializedGenesisWorld["mesh"], "numRegions" | "r_xyz">
	temperatureC: Float32Array
	elevationKm: Float32Array
	radiusKm: number
	gravityMs2: number
	lapseKPerKm: number
	orbit: Pick<ClimateOrbit, "rotationRateRadS" | "locked">
}

export interface WeatherStormLapseParams {
	lapseKPerKm: number
	gravityMs2: number
}

export interface WeatherStormStratificationParams {
	temperatureK: number
	lapseShare: number
}

export interface WeatherStormCoriolisParams {
	omega: number
	latitudeSine: number
	radiusM: number
	stratification: number
}

export interface WeatherStormSystemScaleParams {
	rotationRateRadS: number
	radiusKm: number
	lapseKPerKm: number
	gravityMs2: number
}

export interface WeatherStormEddyWindParams {
	table: WeatherStormTable
	xyz: [number, number, number]
	month: number
}

export interface WeatherStormProfileParams {
	profile: ArrayLike<number>
	angleDeg: number
}

export interface WeatherStormCoordinateParams {
	substellar: Float32Array | null
	xyz: ArrayLike<number>
	offset: number
	month: number
}
