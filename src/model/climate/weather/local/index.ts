import { OCEAN_WAVES } from "@/model/climate/ocean/waves"
import { WEATHER_AGGREGATION } from "@/model/climate/weather/local/aggregation"
import { WEATHER_BASELINE } from "@/model/climate/weather/local/baseline"
import { WEATHER_CLOCK } from "@/model/climate/weather/local/clock"
import { WEATHER_FIELDS } from "@/model/climate/weather/local/fields"
import { WEATHER_MARINE } from "@/model/climate/weather/local/marine"
import { MARINE_SWELL } from "@/model/climate/weather/local/marine/swell"
import type { MarineSwell } from "@/model/climate/weather/local/marine/swell/types"
import type { MarineSnapshot } from "@/model/climate/weather/local/marine/types"
import { WEATHER_PLANET } from "@/model/climate/weather/local/planet"
import { WEATHER_REGION } from "@/model/climate/weather/local/region"
import { WEATHER_STORMS } from "@/model/climate/weather/local/storms"
import type {
	CreateLocalWeatherParams,
	LocalWeatherValues,
	MarineEvaluationParams,
	PrepareMarineParams,
	ProvinceWeatherEvaluationParams,
	ProvinceWeatherInspection,
	SampleProvinceWeatherParams,
	SampleWeatherFieldParams,
	WeatherContext,
	WeatherFieldCell,
	WeatherProvinceMarine,
	WeatherSnapshot,
} from "@/model/climate/weather/local/types"
import { LANDMARKS } from "@/model/geography/terrain/landmarks"
import { PROVINCE_LOCATIONS } from "@/model/geography/terrain/provinces/locations"
import { RNG } from "@/model/shared/random/rng"

const NO_SWELL: MarineSwell = { heightM: 0, fromDeg: null, periodS: null }

function prepareMarine({
	world,
	field,
	marine,
	tidalRange,
	yearSeconds,
	terrain,
	storms,
	systemKm,
}: PrepareMarineParams): WeatherProvinceMarine {
	const { shore, sea } = marine
	const xyz: [number, number, number] = [
		world.mesh.r_xyz[3 * shore],
		world.mesh.r_xyz[3 * shore + 1],
		world.mesh.r_xyz[3 * shore + 2],
	]
	return {
		baseline: WEATHER_BASELINE.build({
			world,
			location: sea,
			yearSeconds,
			terrain,
			storms,
		}),
		swell: field
			? MARINE_SWELL.sources({ field, sea: sea.region, systemKm })
			: null,
		shore: {
			region: shore,
			latitudeDeg:
				(Math.asin(Math.max(-1, Math.min(1, xyz[2]))) * 180) / Math.PI,
			xyz,
			springRangeM: tidalRange?.[shore] ?? 0,
			lagDraw: RNG.makeRng(world.params.seed ^ shore)(),
		},
		ice: {
			perennial: world.iceMinMonthly[sea.region] > 0,
			seasonal: world.iceMaxMonthly[sea.region] > 0,
		},
	}
}

async function createContext({
	world,
	revision,
	representatives,
	yearSeconds,
}: CreateLocalWeatherParams): Promise<WeatherContext> {
	const openWater = world.landmarks
		? LANDMARKS.openWaterMask({
				isLand: world.isLand,
				landmarks: world.landmarks,
			})
		: null
	const tidalRange = world.tidalRange ?? null
	const terrain = OCEAN_WAVES.field({
		mesh: world.mesh,
		openWater: new Uint8Array(world.mesh.numRegions).fill(1),
		planetRadiusKm: world.params.planetRadiusKm,
	})
	const orbit = WEATHER_CLOCK.orbit(world.params)
	const planet = WEATHER_PLANET.build({
		orbit,
		radiusKm: world.params.planetRadiusKm,
		gravityMs2: terrain.gravityMs2,
	})
	const storms = WEATHER_STORMS.table({
		mesh: world.mesh,
		temperatureC: world.climate.temperature_monthly,
		elevationKm: world.elevation_km,
		radiusKm: world.params.planetRadiusKm,
		gravityMs2: terrain.gravityMs2,
		lapseKPerKm: planet.lapseKPerKm,
		orbit,
	})
	const systemKm = WEATHER_FIELDS.systemKm({
		systemScale: planet.systemScale,
	})
	const locations = world.provinces
		? PROVINCE_LOCATIONS.build({
				mesh: world.mesh,
				provinces: world.provinces,
				isLand: world.isLand,
				representatives,
				openWater,
				tidalRange,
			})
		: []
	const context: WeatherContext = {
		revision,
		seed: world.params.seed,
		radiusKm: world.params.planetRadiusKm,
		provinces: [],
		marine: openWater
			? OCEAN_WAVES.field({
					mesh: world.mesh,
					openWater,
					planetRadiusKm: world.params.planetRadiusKm,
				})
			: null,
		swell: openWater
			? MARINE_SWELL.climate({
					world,
					storms,
					systemScale: planet.systemScale,
				})
			: null,
		planet,
	}
	for (let first = 0; first < locations.length; first += 256) {
		for (const location of locations.slice(first, first + 256)) {
			context.provinces.push({
				location,
				baselines: location.samples.map((point) =>
					WEATHER_BASELINE.build({
						world,
						location: point,
						yearSeconds,
						terrain,
						storms,
					}),
				),
				marine: location.marine
					? prepareMarine({
							world,
							field: context.marine,
							marine: location.marine,
							tidalRange,
							yearSeconds,
							terrain,
							storms,
							systemKm,
						})
					: null,
			})
		}
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
	return context
}

function evaluateMarine({
	context,
	marine,
	instant,
}: MarineEvaluationParams): MarineSnapshot {
	const values =
		context.marine && marine.baseline.valid
			? WEATHER_REGION.sample({ context, baseline: marine.baseline, instant })
			: null
	return {
		shore: marine.shore,
		waves:
			values && context.marine
				? WEATHER_MARINE.waves({
						field: context.marine,
						sea: marine.baseline.location.region,
						ice: marine.ice,
						swell:
							context.swell && marine.swell
								? MARINE_SWELL.sample({
										seed: context.seed,
										field: context.marine,
										climate: context.swell,
										sources: marine.swell,
										instant,
									})
								: NO_SWELL,
						values,
					})
				: null,
		phenomenon: values?.dominant ?? null,
	}
}

function evaluateProvince({
	weather: { context, province, instant },
	trace,
	includeMarine,
}: ProvinceWeatherEvaluationParams): WeatherSnapshot {
	const prepared = context.provinces[province]
	const samples =
		prepared?.baselines.map((baseline) => {
			const input = { context, baseline, instant }
			const result = trace ? WEATHER_REGION.inspect(input) : null
			if (trace && result)
				trace({
					region: baseline.location.region,
					weight: baseline.location.weight,
					triggers: result.triggers,
				})
			return {
				region: baseline.location.region,
				weight: baseline.location.weight,
				values: result ? result.values : WEATHER_REGION.sample(input),
			}
		}) ?? []

	const values = WEATHER_AGGREGATION.combine({ samples })
	return {
		revision: context.revision,
		province,
		instant,
		status: values ? "ready" : "unavailable",
		reason: values ? null : "No valid climate samples for this province",
		approximateLocation: prepared?.location.approximateLocation ?? true,
		values,
		samples,
		marine:
			includeMarine && prepared?.marine
				? evaluateMarine({ context, marine: prepared.marine, instant })
				: null,
	}
}

function sampleProvince(weather: SampleProvinceWeatherParams): WeatherSnapshot {
	return evaluateProvince({ weather, trace: null, includeMarine: true })
}

function sampleProvinceValues(
	weather: SampleProvinceWeatherParams,
): LocalWeatherValues | null {
	return evaluateProvince({ weather, trace: null, includeMarine: false }).values
}
function sampleField({
	context,
	instant,
}: SampleWeatherFieldParams): WeatherFieldCell[] {
	const cells: WeatherFieldCell[] = []
	for (const { location } of context.provinces) {
		const values = sampleProvinceValues({
			context,
			province: location.province,
			instant,
		})
		if (values)
			cells.push({
				province: location.province,
				latitude: location.latitude,
				longitude: location.longitude,
				values,
			})
	}
	return cells
}

function inspectProvince(
	weather: SampleProvinceWeatherParams,
): ProvinceWeatherInspection {
	const traces: ProvinceWeatherInspection["traces"] = []
	const snapshot = evaluateProvince({
		weather,
		trace: (sample) => traces.push(sample),
		includeMarine: true,
	})
	return { snapshot, traces }
}
export const LOCAL_WEATHER = {
	sampleMarine: evaluateMarine,
	createContext,
	sampleProvince,
	sampleProvinceValues,
	sampleField,
	inspectProvince,
}
