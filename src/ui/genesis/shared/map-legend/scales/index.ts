import { VEGETATION } from "@/model/climate/classification/vegetation"
import { MARINE_WAVES } from "@/model/climate/weather/local/marine/waves"
import { DEPOSIT_CONFIG } from "@/model/geography/terrain/deposit-config"
import { GROUNDWATER_CONFIG } from "@/model/geography/terrain/groundwater-config"
import { DATE } from "@/model/history/earth/date"
import { MIGRATION } from "@/model/society/migration"
import { TECH_LEVEL } from "@/model/society/tech-level"
import { uiWindMap } from "@/ui/components/tokens"
import {
	CLIMATE_LAYER_MAX,
	type ClimateLayerMode,
	climateLayerColor,
	cloudCoverColor,
	cycloneLandColor,
	dtrColor,
	dtrDifferenceColor,
	earthquakeLandColor,
	getColor,
	humidityColor,
	humidityDifferenceColor,
	isClimateLayerMode,
	migrationColor,
	miseryColor,
	populationColor,
	populationDifferenceColor,
	TIDAL_RANGE_STOPS,
	tidalTierColor,
	tornadoLandColor,
	volcanicLandColor,
	windSpeedColor,
} from "@/ui/genesis/shared/colors"
import { oceanCurrentColor } from "@/ui/genesis/shared/colors/misc"
import { populationDensityColor } from "@/ui/genesis/shared/colors/population-density"
import {
	precipitationAnnualColor,
	precipitationColor,
	precipitationDifferenceColor,
	rainfallSeasonalityColor,
} from "@/ui/genesis/shared/colors/precipitation"
import { techLevelColor } from "@/ui/genesis/shared/colors/tech-level"
import {
	climateTempColor,
	temperatureColor,
	temperatureDeltaColor,
	temperatureDifferenceColor,
} from "@/ui/genesis/shared/colors/temperature"
import {
	getBaseMapMode,
	getDataVariant,
} from "@/ui/genesis/shared/data-variant"
import { DEPOSITS_VIEW } from "@/ui/genesis/shared/deposits-view"
import { getFarming } from "@/ui/genesis/shared/farming-display"
import type {
	ElevationScaleParams,
	ScaleParams,
	TitledScale,
} from "@/ui/genesis/shared/map-legend/scales/types"
import type {
	LegendScale,
	MapLegendInput,
	Rgb,
} from "@/ui/genesis/shared/map-legend/types"
import { isHeadcountMode } from "@/ui/genesis/shared/map-modes"
import {
	getArrivalRampYears,
	getArrivalScale,
	getArrivalYears,
} from "@/ui/genesis/shared/migration-arrival"
import { getHeadcounts } from "@/ui/genesis/shared/region-colors"
import {
	soilColor,
	UNOWNED_GRAY,
	waterTableClass,
	waterTableColor,
} from "@/ui/genesis/shared/region-colors/palette"
import {
	formatCompactNumber,
	formatDensity,
	formatElevation,
	formatHeight,
	formatPrecipitation,
	formatTemperature,
	formatTemperatureDelta,
	formatWindSpeed,
} from "@/ui/genesis/shared/ui-format"
import { WEATHER_MAP_DISPLAY } from "@/ui/genesis/shared/weather-map"

const SLICES_PER_TICK = 8
const QUARTERS = [0, 0.25, 0.5, 0.75, 1]
const MONTHLY_RAIN_MM = [0, 40, 83, 125, 165, 250, 400]
const ANNUAL_RAIN_MM = [0, 500, 1000, 1500, 2000, 3000, 4800]
const SEASONAL_RAIN_MM = [0, 40, 83, 125, 165, 250, 400]
const RAIN_DIFFERENCE_MM = [-200, -100, -25, 0, 25, 100, 200]
const TEMPERATURE_C = [-60, -40, -20, 0, 10, 20, 30, 40, 50]
const TEMPERATURE_DIFFERENCE_C = [-15, -8, -3, 0, 3, 8, 15]
const SEASONALITY_C = [0, 15, 30, 45, 60]
const DAILY_RANGE_C = [0, 10, 20, 30, 40]
const FELT_TEMPERATURE_C = [-40, -30, -18, -4, 9, 26, 32, 40, 55]
const HUMIDITY_PERCENT = [10, 35, 60, 80, 95]
const HUMIDITY_DIFFERENCE_PERCENT = [-40, -20, 0, 20, 40]
const DENSITY_PER_KM2 = [0, 1, 6, 11, 31, 51, 101, 500, 1000]
const HEADCOUNT_SHARES = [0, 0.02, 0.1, 0.25, 0.5, 1]
const HEADCOUNT_DIFFERENCE_SHARES = [-1, -0.5, -0.1, 0, 0.1, 0.5, 1]
const TECH_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 7.8]
const ELEVATION_KM = {
	terrain: [-5, -2.5, 0, 1, 2, 3, 4, 6],
	landHeightmap: [0, 1.5, 3, 4.5, 6],
	terrainAtlas: [-5, -2.5, 0, 0.1, 0.2, 0.5, 1, 1.5, 2, 3, 6],
	terrainRed: [-5, -2.5, 0, 0.1, 0.3, 0.5, 1, 2, 3, 5, 5.5, 6],
} as const

const CLIMATE_LAYERS: Record<
	ClimateLayerMode,
	{ title: string; digits: number; rain: boolean }
> = {
	gdd: { title: "Growing degree days", digits: 0, rain: false },
	gint: { title: "Growth interruption (°C·d)", digits: 0, rain: false },
	pet: { title: "Potential evapotranspiration", digits: 0, rain: true },
	aet: { title: "Actual evapotranspiration", digits: 0, rain: true },
	ar: { title: "Aridity ratio", digits: 2, rain: false },
	gar: { title: "Growth aridity ratio", digits: 2, rain: false },
	grs: { title: "Growth supply", digits: 2, rain: false },
}

const RISKS = {
	earthquake: { title: "Earthquake risk", color: earthquakeLandColor },
	volcanic: { title: "Volcanic risk", color: volcanicLandColor },
	cyclone: { title: "Cyclone risk", color: cycloneLandColor },
	tornado: { title: "Tornado risk", color: tornadoLandColor },
} as const

function build({ ticks, label, color }: ScaleParams): LegendScale {
	const colors: Rgb[] = []
	for (let i = 1; i < ticks.length; i++) {
		const from = ticks[i - 1]
		const step = (ticks[i] - from) / SLICES_PER_TICK
		for (let slice = 0; slice < SLICES_PER_TICK; slice++)
			colors.push(color(from + (slice + 0.5) * step))
	}
	return { ticks: ticks.map(label), colors }
}

const words = (labels: Record<number, string>) => (value: number) =>
	labels[value] ?? ""

const signed = (text: (value: number) => string) => (value: number) =>
	value > 0 ? `+${text(value)}` : text(value)

function elevation({ mode, unitSystem }: ElevationScaleParams): TitledScale {
	return {
		title: "Elevation",
		scale: build({
			ticks: ELEVATION_KM[mode],
			label: (value) => formatElevation(value, unitSystem, 1),
			color: (value) => getColor(value, mode),
		}),
	}
}

function environment(input: MapLegendInput): TitledScale | null {
	const { world, colorMode, month, unitSystem, maxWindMs, depositsView } = input
	const difference = getDataVariant(colorMode) === "diff"
	const degrees = (value: number) => formatTemperature(value, unitSystem, 0)
	const degreeSpan = (value: number) =>
		formatTemperatureDelta(value, unitSystem, 0)
	const rain = (value: number) => formatPrecipitation(value, unitSystem)
	const height = (value: number) => formatHeight({ value, unitSystem })
	const percent = (value: number) => `${Math.round(value)}%`
	if (isClimateLayerMode(colorMode)) {
		const { title, digits, rain: isRain } = CLIMATE_LAYERS[colorMode]
		return {
			title,
			scale: build({
				ticks: QUARTERS.map((share) => share * CLIMATE_LAYER_MAX[colorMode]),
				label: isRain ? rain : (value) => value.toFixed(digits),
				color: (value) => climateLayerColor({ layer: colorMode, value }),
			}),
		}
	}
	switch (getBaseMapMode(colorMode)) {
		case "terrain":
		case "terrainAtlas":
		case "terrainRed":
		case "landHeightmap":
			return elevation({
				mode: colorMode as keyof typeof ELEVATION_KM,
				unitSystem,
			})
		case "terrainFeatures":
			return world.terrainFeatures
				? null
				: elevation({ mode: "terrain", unitSystem })
		case "basins":
			return world.rivers?.basinId
				? null
				: elevation({ mode: "terrain", unitSystem })
		case "temperature":
			return difference
				? {
						title: "Temperature, model minus observed",
						scale: build({
							ticks: TEMPERATURE_DIFFERENCE_C,
							label: signed(degreeSpan),
							color: temperatureDifferenceColor,
						}),
					}
				: {
						title: "Temperature",
						scale: build({
							ticks: TEMPERATURE_C,
							label: degrees,
							color: temperatureColor,
						}),
					}
		case "temperatureDelta":
			return {
				title: "Warmest minus coldest month",
				scale: build({
					ticks: SEASONALITY_C,
					label: degreeSpan,
					color: temperatureDeltaColor,
				}),
			}
		case "dtr":
			return difference
				? {
						title: "Daily range, model minus observed",
						scale: build({
							ticks: TEMPERATURE_DIFFERENCE_C,
							label: signed(degreeSpan),
							color: dtrDifferenceColor,
						}),
					}
				: {
						title: "Daily temperature range",
						scale: build({
							ticks: DAILY_RANGE_C,
							label: degreeSpan,
							color: dtrColor,
						}),
					}
		case "misery":
			return {
				title: "Feels like",
				scale: build({
					ticks: FELT_TEMPERATURE_C,
					label: degrees,
					color: miseryColor,
				}),
			}
		case "climate":
			return {
				title: "Average temperature",
				scale: build({
					ticks: [
						VEGETATION.temperatureBoundarySubarctic,
						VEGETATION.temperatureBoundaryBoreal,
						VEGETATION.temperatureBoundaryTemperate,
						VEGETATION.temperatureBoundarySubtropical,
						VEGETATION.temperatureBoundaryTropical,
						VEGETATION.chaoticMax,
					],
					label: degrees,
					color: climateTempColor,
				}),
			}
		case "precipitation":
			return difference
				? {
						title: "Rain, model minus observed",
						scale: build({
							ticks: RAIN_DIFFERENCE_MM,
							label: signed(rain),
							color: precipitationDifferenceColor,
						}),
					}
				: {
						title: month === 0 ? "Rain per year" : "Rain in the month",
						scale: build({
							ticks: month === 0 ? ANNUAL_RAIN_MM : MONTHLY_RAIN_MM,
							label: rain,
							color:
								month === 0 ? precipitationAnnualColor : precipitationColor,
						}),
					}
		case "rainfallSeasonality":
			return {
				title: "Wettest minus driest month",
				scale: build({
					ticks: SEASONAL_RAIN_MM,
					label: rain,
					color: rainfallSeasonalityColor,
				}),
			}
		case "cloudCover":
			return {
				title: "Cloud cover",
				scale: build({
					ticks: QUARTERS,
					label: (value) => percent(value * 100),
					color: cloudCoverColor,
				}),
			}
		case "humidity":
			return difference
				? {
						title: "Humidity, model minus observed",
						scale: build({
							ticks: HUMIDITY_DIFFERENCE_PERCENT,
							label: signed(percent),
							color: humidityDifferenceColor,
						}),
					}
				: {
						title: "Relative humidity",
						scale: build({
							ticks: HUMIDITY_PERCENT,
							label: percent,
							color: humidityColor,
						}),
					}
		case "wind":
			return maxWindMs === null
				? null
				: {
						title: "Wind speed",
						scale: build({
							ticks: QUARTERS.map((share) => share * maxWindMs),
							label: (value) => formatWindSpeed({ value, unitSystem }),
							color: (value) =>
								windSpeedColor(
									maxWindMs > 0
										? (value / maxWindMs) * uiWindMap.maxSpeedMs
										: 0,
								),
						}),
					}
		case "waves":
			return {
				title: "Wave height",
				scale: build({
					ticks: MARINE_WAVES.seaStateBoundsM,
					label: height,
					color: WEATHER_MAP_DISPLAY.waveColor,
				}),
			}
		case "oceanCurrents":
			return {
				title: "Sea warmth for its latitude",
				scale: build({
					ticks: [-1, -0.5, 0, 0.5, 1],
					label: words({ [-1]: "Colder", 0: "Average", 1: "Warmer" }),
					color: oceanCurrentColor,
				}),
			}
		case "tidalRange":
			return {
				title: "Tidal range",
				scale: build({
					ticks: TIDAL_RANGE_STOPS.map(([value]) => value),
					label: height,
					color: tidalTierColor,
				}),
			}
		case "earthquake":
		case "volcanic":
		case "cyclone":
		case "tornado": {
			const { title, color } = RISKS[colorMode as keyof typeof RISKS]
			return {
				title,
				scale: build({
					ticks: QUARTERS,
					label: words({ 0: "None", 0.5: "Medium", 1: "High" }),
					color,
				}),
			}
		}
		case "soil":
			return {
				title: "Soil fertility",
				scale: build({
					ticks: QUARTERS,
					label: (value) => percent(value * 100),
					color: soilColor,
				}),
			}
		case "waterTable":
			return {
				title: "Depth to groundwater",
				scale: build({
					ticks: [
						0,
						...GROUNDWATER_CONFIG.depthColourBoundsM,
						Number.MAX_SAFE_INTEGER,
					],
					label: (value) =>
						value === Number.MAX_SAFE_INTEGER ? "Deeper" : height(value),
					color: (value) => waterTableColor(waterTableClass(value)),
				}),
			}
		case "deposits": {
			if (DEPOSITS_VIEW.kind(depositsView) !== "commodity") return null
			const { name, rgb } = DEPOSITS_VIEW.commodityInfo(depositsView)
			const [poor, moderate, rich] = DEPOSIT_CONFIG.grades
			return {
				title: name,
				scale: build({
					ticks: [poor, moderate, rich],
					label: words({
						[poor]: "Poor",
						[moderate]: "Moderate",
						[rich]: "Rich",
					}),
					color: (richness) =>
						DEPOSITS_VIEW.tint({ base: UNOWNED_GRAY, rgb, richness }),
				}),
			}
		}
		default:
			return null
	}
}

function headcount(input: MapLegendInput): TitledScale | null {
	const { world, frame, colorMode, societyMode, unitSystem } = input
	const variant = getDataVariant(colorMode)
	const difference = variant === "diff"
	const isDensity = societyMode === "density"
	const density = (value: number) => formatDensity(value, unitSystem, 0)
	if (isDensity && !difference)
		return {
			title: "People per area",
			scale: build({
				ticks: DENSITY_PER_KM2,
				label: (value) =>
					value === DENSITY_PER_KM2[DENSITY_PER_KM2.length - 1]
						? "More"
						: density(value),
				color: populationDensityColor,
			}),
		}
	const counts = getHeadcounts({
		world,
		populationMode: societyMode,
		variant,
		provinceNation: frame?.provinceNation ?? world.nations?.assignment ?? null,
	})
	if (!counts || counts.scale === 0) return null
	const { scale } = counts
	const amount = (value: number) =>
		isDensity
			? density(value)
			: `${value < 0 ? "-" : ""}${formatCompactNumber(Math.abs(value))}`
	const place = isDensity
		? "People per area"
		: societyMode === "nationTotal"
			? "People per nation"
			: "People per province"
	return {
		title: difference ? `${place}, model minus observed` : place,
		scale: build({
			ticks: (difference ? HEADCOUNT_DIFFERENCE_SHARES : HEADCOUNT_SHARES).map(
				(share) => share / scale,
			),
			label: difference ? signed(amount) : amount,
			color: (value) =>
				difference
					? populationDifferenceColor(value * scale)
					: populationColor(value * scale),
		}),
	}
}

function migration({ world }: MapLegendInput): TitledScale | null {
	const ramp = getArrivalRampYears(world)
	const arrival = getArrivalYears(world)
	if (!ramp || !arrival) return null
	const { desolate } = world.provinces
	const { min, span } = getArrivalScale({ years: ramp, desolate })
	const reached = Array.from(ramp.keys())
		.filter((p) => !desolate[p] && ramp[p] !== MIGRATION.sentinel)
		.sort((a, b) => ramp[a] - ramp[b])
	if (reached.length === 0) return null
	const arrivalAt = (share: number) => {
		const province =
			reached.find((p) => ramp[p] >= min + share * span) ??
			reached[reached.length - 1]
		return DATE.formatEu4Year(arrival[province])
	}
	return {
		title: "First people arrived",
		scale: build({ ticks: QUARTERS, label: arrivalAt, color: migrationColor }),
	}
}

function farming({ world }: MapLegendInput): TitledScale | null {
	const result = getFarming(world)
	if (!result) return null
	const { min, span } = getArrivalScale({
		years: result.farmingYear,
		desolate: world.provinces.desolate,
	})
	return {
		title: "Farming began",
		scale: build({
			ticks: QUARTERS,
			label: (share) => DATE.formatEu4Year(Math.round(min + share * span)),
			color: migrationColor,
		}),
	}
}

function society(input: MapLegendInput): TitledScale | null {
	const { societyMode } = input
	if (isHeadcountMode(societyMode)) return headcount(input)
	if (societyMode === "migration") return migration(input)
	if (societyMode === "farming") return farming(input)
	if (societyMode === "techLevel")
		return {
			title: "Tech level",
			scale: build({
				ticks: TECH_LEVELS,
				label: (techLevel) =>
					`${techLevel} · ${TECH_LEVEL.describe({ techLevel })}`,
				color: techLevelColor,
			}),
		}
	return null
}

export const LEGEND_SCALES = { environment, society }
