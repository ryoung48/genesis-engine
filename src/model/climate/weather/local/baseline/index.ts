import { OCEAN_WAVES } from "@/model/climate/ocean/waves"
import { HUMIDITY } from "@/model/climate/precipitation/humidity"
import type {
	BuildWeatherBaselineParams,
	SampleMonthlyWeatherParams,
	WeatherBaseline,
	WeatherKatabatic,
	WeatherKatabaticParams,
	WeatherMonthWeights,
	WeatherMonthWeightsParams,
	WeatherRainRateParams,
	WeatherTerrainProfile,
	WeatherTerrainProfileParams,
	WeatherUpslopeParams,
} from "@/model/climate/weather/local/baseline/types"
import { WEATHER_STORMS } from "@/model/climate/weather/local/storms"

const UPWIND_BEARINGS = 16
const UPWIND_REACH_KM = 100
const UPSLOPE_MIN_WIND_MS = 2

function terrainProfile({
	terrain,
	world,
	region,
}: WeatherTerrainProfileParams): WeatherTerrainProfile {
	const N = world.mesh.numRegions
	const surfaceM = (cell: number) =>
		Math.max(0, world.elevation_km[cell]) * 1000
	const siteM = surfaceM(region)
	const upwindRiseM = new Float32Array(UPWIND_BEARINGS)
	const katabaticDrive = new Float32Array(12)
	const katabaticTowardRad = new Float32Array(12)
	const icedKm = new Float64Array(12)
	const iced = (cell: number, month: number) =>
		world.isLand[cell] !== 0 &&
		(world.iceMinMonthly[cell] > 0 ||
			(world.iceMaxMonthly[cell] > 0 &&
				world.climate.temperature_monthly[month * N + cell] <= 0))
	for (let k = 0; k < UPWIND_BEARINGS; k++) {
		const toward = (2 * Math.PI * k) / UPWIND_BEARINGS
		let footM = Infinity
		let crest = -1
		let crestM = siteM
		let crestKm = 0
		let lastKm = 0
		icedKm.fill(0)
		OCEAN_WAVES.trace({
			field: terrain,
			sea: region,
			windU: Math.sin(toward),
			windV: Math.cos(toward),
			maxKm: UPWIND_REACH_KM,
			visit: (step) => {
				const heightM = surfaceM(step.region)
				footM = Math.min(footM, heightM)
				for (let m = 0; m < 12; m++)
					if (iced(step.region, m)) icedKm[m] += step.distanceKm - lastKm
				lastKm = step.distanceKm
				if (heightM > crestM) {
					crest = step.region
					crestM = heightM
					crestKm = step.distanceKm
				}
			},
		})
		upwindRiseM[k] = Number.isFinite(footM) ? siteM - footM : 0
		if (crest < 0 || crestKm <= 0) continue
		const slope = (crestM - siteM) / (crestKm * 1000)
		for (let m = 0; m < 12; m++) {
			const drive = slope * Math.min(1, icedKm[m] / UPWIND_REACH_KM)
			if (drive > katabaticDrive[m]) {
				katabaticDrive[m] = drive
				katabaticTowardRad[m] = toward
			}
		}
	}
	return { upwindRiseM, katabaticDrive, katabaticTowardRad }
}

function katabatic({
	baseline,
	phase,
}: WeatherKatabaticParams): WeatherKatabatic {
	const { lower, upper, weight } = monthWeights({ phase })
	return {
		drive:
			baseline.katabaticDrive[lower] * (1 - weight) +
			baseline.katabaticDrive[upper] * weight,
		towardRad: baseline.katabaticTowardRad[weight < 0.5 ? lower : upper],
	}
}

function upslopeRise({
	baseline,
	windU,
	windV,
	windSpeedMs,
}: WeatherUpslopeParams): number {
	if (windSpeedMs < UPSLOPE_MIN_WIND_MS) return 0
	const toward = Math.atan2(windU, windV) / (2 * Math.PI)
	const position = (((toward % 1) + 1) % 1) * UPWIND_BEARINGS
	const lower = Math.floor(position) % UPWIND_BEARINGS
	const upper = (lower + 1) % UPWIND_BEARINGS
	const weight = position - Math.floor(position)
	return Math.max(
		0,
		baseline.upwindRiseM[lower] * (1 - weight) +
			baseline.upwindRiseM[upper] * weight,
	)
}

function monthWeights({
	phase,
}: WeatherMonthWeightsParams): WeatherMonthWeights {
	const position = phase * 12 - 0.5
	const month = Math.floor(position)
	const lower = ((month % 12) + 12) % 12
	return { lower, upper: (lower + 1) % 12, weight: position - month }
}

function monthly({ values, phase }: SampleMonthlyWeatherParams): number {
	const { lower, upper, weight } = monthWeights({ phase })
	return values[lower] * (1 - weight) + values[upper] * weight
}

function build({
	world,
	location,
	yearSeconds,
	terrain,
	storms,
}: BuildWeatherBaselineParams): WeatherBaseline {
	const profile = terrainProfile({ terrain, world, region: location.region })
	const N = world.mesh.numRegions
	const r = location.region
	const field = (values: ArrayLike<number>) =>
		Float32Array.from({ length: 12 }, (_, m) => values[m * N + r])
	const temperature = field(world.climate.temperature_monthly)
	const ranges = world.dtr_monthly ? field(world.dtr_monthly) : null
	const dtr = ranges?.every(Number.isFinite) ? ranges : null
	const rain = field(world.rainfall.monthly)
	const windU = field(world.windMonthly.u)
	const windV = field(world.windMonthly.v)
	const annualPet = world.climate.pet_monthly
		? field(world.climate.pet_monthly).reduce((a, b) => a + b, 0)
		: 0
	const annualRain = rain.reduce((a, b) => a + b, 0)
	const aridity = HUMIDITY.annualAridity({
		annualRainMm: annualRain,
		annualPetMm: annualPet,
	})
	const humidity = dtr
		? HUMIDITY.monthlyRelativeHumidity({
				temperatureC: temperature,
				dtrC: dtr,
				annualAridity: aridity,
				annualRainMm: annualRain,
				distFromOceanKm: world.oceanDist?.[r] ?? 0,
			})
		: null
	const dewPoint = humidity
		? Float32Array.from(temperature, (temp, m) =>
				humidity[m] > 0
					? HUMIDITY.dewPointFromVaporPressureKpa(
							(HUMIDITY.saturationVaporPressureKpa(temp) * humidity[m]) / 100,
						)
					: -Infinity,
			)
		: null
	const cloud = world.climate.cloud_cover_monthly
		? field(world.climate.cloud_cover_monthly)
		: null
	const slopes = new Float64Array(12)
	for (let i = 0; i < 12; i++) {
		const before = (rain[(i + 11) % 12] * 12) / yearSeconds
		const after = (rain[i] * 12) / yearSeconds
		slopes[i] = before > 0 && after > 0 ? 2 / (1 / before + 1 / after) : 0
	}
	const bare =
		(world.vegetation[r] === 1 || world.vegetation[r] === 2) &&
		world.isLand[r] !== 0 &&
		world.topography?.[r] !== 6
	return {
		location,
		temperature,
		daylightHours: field(world.climate.daylight_hours_monthly),
		dtr,
		dewPoint,
		rain,
		rainSlopes: slopes,
		windU,
		windV,
		cloud: cloud && cloud.every(Number.isFinite) ? cloud : null,
		isLand: world.isLand[r] !== 0,
		aridity,
		cycloneRisk: world.cycloneRisk?.[r] ?? 0,
		tornadoRisk: world.tornadoRisk?.[r] ?? 0,
		bare,
		upwindRiseM: profile.upwindRiseM,
		katabaticDrive: profile.katabaticDrive,
		katabaticTowardRad: profile.katabaticTowardRad,
		particleSource: bare ? (world.vegetation[r] === 1 ? "sand" : "dust") : null,
		eddyWindMs: Float32Array.from({ length: 12 }, (_, month) =>
			WEATHER_STORMS.eddyWind({ table: storms, xyz: location.xyz, month }),
		),
		valid:
			(world.params.pressure ?? 1) > 0 &&
			temperature.every(Number.isFinite) &&
			rain.every((value) => Number.isFinite(value) && value >= 0) &&
			windU.every(Number.isFinite) &&
			windV.every(Number.isFinite),
	}
}

function rainRate({
	baseline,
	phase,
	yearSeconds,
}: WeatherRainRateParams): number {
	const position = (((phase % 1) + 1) % 1) * 12
	const month = Math.min(11, Math.floor(position))
	const f = position - month
	const duration = yearSeconds / 12
	const total = baseline.rain[month]
	const left = baseline.rainSlopes[month]
	const right = baseline.rainSlopes[(month + 1) % 12]
	return (
		Math.max(
			0,
			((6 * f - 6 * f * f) * total) / duration +
				(3 * f * f - 4 * f + 1) * left +
				(3 * f * f - 2 * f) * right,
		) * 3600
	)
}

export const WEATHER_BASELINE = {
	build,
	monthly,
	monthWeights,
	katabatic,
	rainRate,
	upslopeRise,
}
