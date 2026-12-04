import { SOL_SYSTEM } from "@/model/celestial/system/sol-system"
import type {
	WeatherStormCoordinateParams,
	WeatherStormCoriolisParams,
	WeatherStormEddyWindParams,
	WeatherStormLapseParams,
	WeatherStormProfileParams,
	WeatherStormStratificationParams,
	WeatherStormSystemScaleParams,
	WeatherStormTable,
	WeatherStormTableParams,
} from "@/model/climate/weather/local/storms/types"
import { CLIMATEV2_LOCKED_ORBIT } from "@/model/climatev2/orbit/locked"
import { EARTH_ROTATION } from "@/model/climatev2/vendor/insolation.js"

const BINS = 90
const BIN_DEG = 180 / BINS
const MONTHS = 12
const R_D = 287
const C_P = 1004
const C_E = 0.215
const KELVIN = 273.15
const SYSTEM_REFERENCE_K = 288
const SYSTEM_REFERENCE_LATITUDE_DEG = 45
const M_PER_KM = 1000
const DEG = Math.PI / 180

function lapseShare({ lapseKPerKm, gravityMs2 }: WeatherStormLapseParams) {
	return (lapseKPerKm / M_PER_KM) * (C_P / gravityMs2)
}

function stratification({
	temperatureK,
	lapseShare: share,
}: WeatherStormStratificationParams): number {
	return R_D * Math.sqrt((temperatureK * Math.max(0, 1 - share)) / C_P)
}

function coriolis({
	omega,
	latitudeSine,
	radiusM,
	stratification: nh,
}: WeatherStormCoriolisParams): number {
	return Math.max(
		2 * omega * latitudeSine,
		Math.sqrt(((2 * omega) / radiusM) * nh),
		nh / radiusM,
	)
}

function systemScale({
	rotationRateRadS,
	radiusKm,
	lapseKPerKm,
	gravityMs2,
}: WeatherStormSystemScaleParams): number {
	const nh = stratification({
		temperatureK: SYSTEM_REFERENCE_K,
		lapseShare: lapseShare({ lapseKPerKm, gravityMs2 }),
	})
	const latitudeSine = Math.sin(SYSTEM_REFERENCE_LATITUDE_DEG * DEG)
	const radiusOf = (km: number) => km * M_PER_KM
	const deformation = (omega: number, km: number) =>
		nh /
		coriolis({
			omega,
			latitudeSine,
			radiusM: radiusOf(km),
			stratification: nh,
		})
	return (
		deformation(Math.abs(rotationRateRadS), radiusKm) /
		deformation(EARTH_ROTATION, SOL_SYSTEM.solMainWorldDefaults.planetRadiusKm)
	)
}

function angleDeg(cosine: number): number {
	return Math.acos(Math.max(-1, Math.min(1, cosine))) / DEG
}

function profileAt({ profile, angleDeg }: WeatherStormProfileParams): number {
	const position = Math.max(0, Math.min(BINS - 1, angleDeg / BIN_DEG - 0.5))
	const lower = Math.floor(position)
	const upper = Math.min(BINS - 1, lower + 1)
	const weight = position - lower
	return profile[lower] * (1 - weight) + profile[upper] * weight
}

function substellarDirections(
	locked: WeatherStormTableParams["orbit"]["locked"],
): Float32Array | null {
	if (!locked) return null
	const directions = new Float32Array(3 * MONTHS)
	for (let month = 0; month < MONTHS; month++)
		directions.set(
			CLIMATEV2_LOCKED_ORBIT.getSubstellarDirWithOffsetAndDeclination({
				substellarLon: locked.substellarLon,
				lonOffsetRad: locked.libration[month],
				declinationRad: locked.declination[month],
			}),
			3 * month,
		)
	return directions
}

function coordinate({
	substellar,
	xyz,
	offset,
	month,
}: WeatherStormCoordinateParams): number {
	return angleDeg(
		substellar
			? xyz[offset] * substellar[3 * month] +
					xyz[offset + 1] * substellar[3 * month + 1] +
					xyz[offset + 2] * substellar[3 * month + 2]
			: xyz[offset + 2],
	)
}

function table({
	mesh,
	temperatureC,
	elevationKm,
	radiusKm,
	gravityMs2,
	lapseKPerKm,
	orbit,
}: WeatherStormTableParams): WeatherStormTable {
	const N = mesh.numRegions
	const radiusM = radiusKm * M_PER_KM
	const omega = Math.abs(orbit.rotationRateRadS)
	const share = lapseShare({ lapseKPerKm, gravityMs2 })
	const substellar = substellarDirections(orbit.locked)
	const eddyWindMs = new Float32Array(MONTHS * BINS)
	const sums = new Float64Array(BINS)
	const counts = new Float64Array(BINS)
	const profile = new Float64Array(BINS)
	for (let month = 0; month < MONTHS; month++) {
		sums.fill(0)
		counts.fill(0)
		for (let r = 0; r < N; r++) {
			const temperature = temperatureC[month * N + r]
			if (!Number.isFinite(temperature)) continue
			const bin = Math.min(
				BINS - 1,
				Math.floor(
					coordinate({ substellar, xyz: mesh.r_xyz, offset: 3 * r, month }) /
						BIN_DEG,
				),
			)
			sums[bin] +=
				temperature + KELVIN + lapseKPerKm * Math.max(0, elevationKm[r])
			counts[bin]++
		}
		let filled = -1
		for (let b = 0; b < BINS; b++) {
			if (counts[b] > 0) {
				profile[b] = sums[b] / counts[b]
				for (let gap = filled + 1; gap < b; gap++)
					profile[gap] =
						filled < 0
							? profile[b]
							: profile[filled] +
								((profile[b] - profile[filled]) * (gap - filled)) / (b - filled)
				filled = b
			}
		}
		if (filled < 0) continue
		for (let gap = filled + 1; gap < BINS; gap++) profile[gap] = profile[filled]
		for (let b = 0; b < BINS; b++) {
			const centerDeg = (b + 0.5) * BIN_DEG
			const temperatureK = profile[b]
			const nh = stratification({ temperatureK, lapseShare: share })
			const latitudeSine = substellar ? 1 : Math.abs(Math.cos(centerDeg * DEG))
			const f = coriolis({ omega, latitudeSine, radiusM, stratification: nh })
			const spanDeg = nh / f / radiusM / DEG
			const fromDeg = Math.max(0, centerDeg - spanDeg)
			const toDeg = Math.min(180, centerDeg + spanDeg)
			const gradientKPerM =
				Math.abs(
					profileAt({ profile, angleDeg: toDeg }) -
						profileAt({ profile, angleDeg: fromDeg }),
				) /
				((toDeg - fromDeg) * DEG * radiusM)
			const criticality = substellar
				? 1
				: Math.min(
						1,
						(R_D * gradientKPerM * radiusM * latitudeSine) /
							(Math.sin(centerDeg * DEG) * nh * nh),
					)
			eddyWindMs[month * BINS + b] =
				(C_E * R_D * gradientKPerM * criticality) / f
		}
	}
	return { eddyWindMs, substellar }
}

function eddyWind({ table, xyz, month }: WeatherStormEddyWindParams): number {
	return profileAt({
		profile: table.eddyWindMs.subarray(month * BINS, (month + 1) * BINS),
		angleDeg: coordinate({
			substellar: table.substellar,
			xyz,
			offset: 0,
			month,
		}),
	})
}

export const WEATHER_STORMS = { table, eddyWind, systemScale }
