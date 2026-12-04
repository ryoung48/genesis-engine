import { OCEAN_WAVES } from "@/model/climate/ocean/waves"
import type { OceanTraceStep } from "@/model/climate/ocean/waves/types"
import { WEATHER_BASELINE } from "@/model/climate/weather/local/baseline"
import { WEATHER_FIELDS } from "@/model/climate/weather/local/fields"
import { WEATHER_INPUTS } from "@/model/climate/weather/local/inputs"
import type {
	MarineSwell,
	MarineSwellClimate,
	MarineSwellClimateParams,
	MarineSwellSampleParams,
	MarineSwellSources,
	MarineSwellSourcesParams,
} from "@/model/climate/weather/local/marine/swell/types"
import { WEATHER_STORMS } from "@/model/climate/weather/local/storms"

const BEARINGS = 16
const SWELL_MAX_KM = 8000
const SWELL_ENERGY_DECAY_KM = 3300
const SECTOR_SHARE = 4 / BEARINGS
const M_PER_KM = 1000

function climate({
	world,
	storms,
	systemScale,
}: MarineSwellClimateParams): MarineSwellClimate {
	return {
		numRegions: world.mesh.numRegions,
		windU: world.windMonthly.u,
		windV: world.windMonthly.v,
		temperature: world.climate.temperature_monthly,
		iceMin: world.iceMinMonthly,
		iceMax: world.iceMaxMonthly,
		storms,
		systemScale,
	}
}

function sources({
	field,
	sea,
	systemKm,
}: MarineSwellSourcesParams): MarineSwellSources {
	const region: number[] = []
	const bearing: number[] = []
	const distanceKm: number[] = []
	const fetchKm: number[] = []
	const towardEast: number[] = []
	const towardNorth: number[] = []
	const { r_xyz } = field
	for (let b = 0; b < BEARINGS; b++) {
		const angle = (2 * Math.PI * b) / BEARINGS
		const steps: OceanTraceStep[] = []
		const lengthKm = OCEAN_WAVES.trace({
			field,
			sea,
			windU: -Math.cos(angle),
			windV: -Math.sin(angle),
			maxKm: SWELL_MAX_KM,
			visit: (step) => steps.push(step),
		})
		let nextKm = systemKm
		for (const { region: r, distanceKm: x, tangent } of steps) {
			if (x < nextKm) continue
			nextKm = x + systemKm / 2
			const ox = r_xyz[3 * r]
			const oy = r_xyz[3 * r + 1]
			const oz = r_xyz[3 * r + 2]
			const eastLength = Math.hypot(ox, oy)
			const tangentLength = Math.hypot(...tangent)
			if (!(eastLength > 0 && tangentLength > 0)) continue
			const ex = -oy / eastLength
			const ey = ox / eastLength
			const nx = -oz * ey
			const ny = oz * ex
			const nz = ox * ey - oy * ex
			region.push(r)
			bearing.push(b)
			distanceKm.push(x)
			fetchKm.push(lengthKm - x)
			towardEast.push(-(tangent[0] * ex + tangent[1] * ey) / tangentLength)
			towardNorth.push(
				-(tangent[0] * nx + tangent[1] * ny + tangent[2] * nz) / tangentLength,
			)
		}
	}
	return {
		region: Int32Array.from(region),
		bearing: Uint8Array.from(bearing),
		distanceKm: Float32Array.from(distanceKm),
		fetchKm: Float32Array.from(fetchKm),
		towardEast: Float32Array.from(towardEast),
		towardNorth: Float32Array.from(towardNorth),
	}
}

function sample({
	seed,
	field,
	climate,
	sources,
	instant,
}: MarineSwellSampleParams): MarineSwell {
	const { lower, upper, weight } = WEATHER_BASELINE.monthWeights({
		phase: instant.phase,
	})
	const {
		numRegions,
		windU,
		windV,
		temperature,
		iceMin,
		iceMax,
		storms,
		systemScale,
	} = climate
	const systemKm = WEATHER_FIELDS.systemKm({ systemScale })
	const { r_xyz, radiusKm, gravityMs2 } = field
	const energy = new Float64Array(BEARINGS)
	const periods = new Float64Array(BEARINGS)
	for (let i = 0; i < sources.region.length; i++) {
		const r = sources.region[i]
		if (iceMin[r] > 0) continue
		const lo = lower * numRegions + r
		const hi = upper * numRegions + r
		if (
			iceMax[r] > 0 &&
			OCEAN_WAVES.iceCovered({
				ice: { perennial: false, seasonal: true },
				temperatureNormalC:
					temperature[lo] * (1 - weight) + temperature[hi] * weight,
			})
		)
			continue
		const meanU = windU[lo] * (1 - weight) + windU[hi] * weight
		const meanV = windV[lo] * (1 - weight) + windV[hi] * weight
		const xyz: [number, number, number] = [
			r_xyz[3 * r],
			r_xyz[3 * r + 1],
			r_xyz[3 * r + 2],
		]
		const eddyWindMs =
			WEATHER_STORMS.eddyWind({ table: storms, xyz, month: lower }) *
				(1 - weight) +
			WEATHER_STORMS.eddyWind({ table: storms, xyz, month: upper }) * weight
		const fetchKm = sources.fetchKm[i]
		const typicalSpreadMs = WEATHER_INPUTS.windSpread({
			eddyWindMs,
			surface: "sea",
			branch: 0,
		})
		const typicalPeriodS = OCEAN_WAVES.period({
			windSpeedMs: Math.sqrt(
				meanU * meanU + meanV * meanV + 2 * typicalSpreadMs * typicalSpreadMs,
			),
			fetchKm,
			gravityMs2,
		})
		if (!(typicalPeriodS > 0)) continue
		const groupSpeedMs = (gravityMs2 * typicalPeriodS) / (4 * Math.PI)
		const distanceKm = sources.distanceKm[i]
		const input = {
			seed,
			xyz,
			radiusKm,
			seconds: instant.seconds - (distanceKm * M_PER_KM) / groupSpeedMs,
			driftMs: [2 * meanU, 2 * meanV] as [number, number],
			systemScale,
		}
		const spreadMs = WEATHER_INPUTS.windSpread({
			eddyWindMs,
			surface: "sea",
			branch: WEATHER_FIELDS.sample({ ...input, channel: "weather-branch" }),
		})
		const u =
			meanU +
			spreadMs * WEATHER_FIELDS.sample({ ...input, channel: "wind-east" })
		const v =
			meanV +
			spreadMs * WEATHER_FIELDS.sample({ ...input, channel: "wind-north" })
		const speedMs = Math.hypot(u, v)
		const toward =
			(u * sources.towardEast[i] + v * sources.towardNorth[i]) / speedMs
		if (!(toward > 0)) continue
		const attenuation =
			Math.sqrt(systemKm / (systemKm + distanceKm)) *
			Math.exp(-distanceKm / (2 * SWELL_ENERGY_DECAY_KM))
		const heightM =
			OCEAN_WAVES.height({ windSpeedMs: speedMs, fetchKm, gravityMs2 }) *
			attenuation
		const sourceEnergy = heightM * heightM * toward * toward * SECTOR_SHARE
		const b = sources.bearing[i]
		if (sourceEnergy <= energy[b]) continue
		energy[b] = sourceEnergy
		periods[b] = OCEAN_WAVES.period({
			windSpeedMs: speedMs,
			fetchKm,
			gravityMs2,
		})
	}
	let total = 0
	let dominant = -1
	for (let b = 0; b < BEARINGS; b++) {
		total += energy[b]
		if (energy[b] > 0 && (dominant < 0 || energy[b] > energy[dominant]))
			dominant = b
	}
	if (dominant < 0) return { heightM: 0, fromDeg: null, periodS: null }
	return {
		heightM: Math.sqrt(total),
		fromDeg: (450 - (360 * dominant) / BEARINGS) % 360,
		periodS: periods[dominant],
	}
}

export const MARINE_SWELL = { climate, sources, sample }
