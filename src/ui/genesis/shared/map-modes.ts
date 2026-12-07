import type {
	DangerSubMode,
	LabelMode,
} from "@/ui/genesis/controls/OverlayControls"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import { getBaseMapMode } from "@/ui/genesis/shared/data-variant"

export type SocietyMapMode =
	| "markets"
	| "density"
	| "urban"
	| "development"
	| "knowledge"
	| "techLevel"
	| "culture"
	| "heritage"
	| "religion"
	| "migration"
	| "farming"
	| "wayOfLife"

export type PopulationSocietyMode =
	| "density"
	| "migration"
	| "farming"
	| "wayOfLife"
	| "development"
	| "knowledge"
	| "techLevel"

export type ReligionMapMode = "religions" | "types"

export type TitlesNationMode =
	| "titlesBarony"
	| "titlesCounty"
	| "titlesDuchy"
	| "titlesKingdom"
	| "titlesEmpire"
	| "titlesHegemony"
	| "titlesRanks"

export type TitleBorderTier =
	| "barony"
	| "county"
	| "duchy"
	| "kingdom"
	| "empire"
	| "hegemony"

export const TITLE_BORDER_TIERS: readonly TitleBorderTier[] = [
	"barony",
	"county",
	"duchy",
	"kingdom",
	"empire",
	"hegemony",
]

export type NationMapMode =
	| "borders"
	| "borderShadow"
	| "provinces"
	| "earthProvinces"
	| "dynasty"
	| "government"
	| "subjects"
	| "organizations"
	| TitlesNationMode

export type SocietyMapOption =
	| NationMapMode
	| SocietyMapMode
	| "economy"
	| "timezone"

export const DANGER_SUB_MODES: readonly DangerSubMode[] = [
	"earthquake",
	"volcanic",
	"cyclone",
	"tornado",
	"tidal",
	"flood",
]

export type MapModePrimary = "geography" | "society"

export type EconomyMapMode = "markets" | "rawMaterials"

export const ECONOMY_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [EconomyMapMode, string]
> = [
	["markets", "Markets"],
	["rawMaterials", "Raw Materials"],
]

export type ElevationSubMode =
	| "colored"
	| "grayscale"
	| "alt"
	| "red"
	| "features"
	| "basins"

export const ELEVATION_SUB_MODE_COLOR_MODE: Record<
	ElevationSubMode,
	ColorMode
> = {
	colored: "terrain",
	grayscale: "landHeightmap",
	alt: "terrainAlt",
	red: "terrainRed",
	features: "terrainFeatures",
	basins: "basins",
}

export function isElevationColorMode(colorMode: ColorMode): boolean {
	return Object.values(ELEVATION_SUB_MODE_COLOR_MODE).includes(colorMode)
}

export const DEFAULT_GEOGRAPHY_MODE: ColorMode = "terrain"

export const PRIMARY_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [MapModePrimary, string]
> = [
	["geography", "Geography"],
	["society", "Society"],
]

const DEFAULT_GEOGRAPHY_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["terrain", "Elevation"],
	["topography", "Topography"],
	["vegetation", "Vegetation"],
	["climate", "Climate"],
	["realTemperature", "Observed Temp"],
	["temperatureDiff", "EBM - Real"],
	["realDtr", "Observed DTR"],
	["dtrDiff", "DTR Diff"],
	["precipitation", "Weather"],
	["realPrecipitation", "Observed Rain"],
	["precipitationDiff", "Rain Diff"],
	["cloudCover", "Clouds"],
	["realCloudCover", "Observed Clouds"],
	["rock", "Geology"],
	["dangerZones", "Danger"],
]

export const RAIN_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["precipitation", "Rain"],
	["rainfallSeasonality", "Rain Δ"],
]

export const TEMPERATURE_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["temperature", "Temp"],
	["dtr", "DTR"],
	["misery", "MI"],
	["temperatureDelta", "Seasonality"],
]

export const WEATHER_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["temperature", "Temperature"],
	["precipitation", "Rain"],
	["humidity", "Humidity"],
	["cloudCover", "Clouds"],
	["wind", "Wind"],
	["waves", "Waves"],
	["oceanCurrents", "Currents"],
]

export function isRainColorMode(colorMode: ColorMode): boolean {
	const baseMode = getBaseMapMode(colorMode)
	return RAIN_MAP_MODE_OPTIONS.some(([mode]) => mode === baseMode)
}

export function isTemperatureColorMode(colorMode: ColorMode): boolean {
	const baseMode = getBaseMapMode(colorMode)
	return TEMPERATURE_MAP_MODE_OPTIONS.some(([mode]) => mode === baseMode)
}

export function isWeatherColorMode(colorMode: ColorMode): boolean {
	const baseMode = getBaseMapMode(colorMode)
	return (
		isRainColorMode(colorMode) ||
		isTemperatureColorMode(colorMode) ||
		WEATHER_MAP_MODE_OPTIONS.some(([mode]) => mode === baseMode)
	)
}

export function weatherGroupMode(colorMode: ColorMode): ColorMode {
	if (isRainColorMode(colorMode)) return "precipitation"
	if (isTemperatureColorMode(colorMode)) return "temperature"
	return getBaseMapMode(colorMode)
}

export const GEOLOGY_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["rock", "Rock"],
	["soil", "Soil"],
	["karst", "Karst"],
	["deposits", "Deposits"],
]

export function isGeologyColorMode(colorMode: ColorMode): boolean {
	return GEOLOGY_MAP_MODE_OPTIONS.some(([mode]) => mode === colorMode)
}

export function isShoreColorMode(colorMode: ColorMode): boolean {
	return colorMode === "shore"
}

export function isGroundwaterColorMode(colorMode: ColorMode): boolean {
	return colorMode === "waterTable" || colorMode === "wetlands"
}

const DEFAULT_DEMOGRAPHIC_MODE_OPTIONS: ReadonlyArray<
	readonly [SocietyMapMode, string]
> = [
	["density", "Population"],
	["culture", "Culture"],
	["religion", "Religion"],
]

const DEBUG_DEMOGRAPHIC_MODE_OPTIONS: ReadonlyArray<
	readonly [SocietyMapMode, string]
> = [
	["urban", "Urban"],
	["heritage", "Heritage"],
]

export const POPULATION_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [SocietyMapMode, string]
> = [
	["density", "Density"],
	["migration", "Migration"],
	["farming", "Farming"],
	["wayOfLife", "Way of life"],
	["development", "Development"],
	["knowledge", "Knowledge"],
	["techLevel", "Tech level"],
]

export function isPopulationSocietyMode(
	mode: SocietyMapOption,
): mode is PopulationSocietyMode {
	return POPULATION_MAP_MODE_OPTIONS.some(
		([populationMode]) => populationMode === mode,
	)
}

const DEFAULT_POLITICAL_MODE_OPTIONS: ReadonlyArray<
	readonly [SocietyMapOption, string]
> = [["borders", "Political"]]

const DEBUG_POLITICAL_MODE_OPTIONS: ReadonlyArray<
	readonly [NationMapMode, string]
> = [["provinces", "Provinces"]]

// Only meaningful for a real-Earth import (see world.isEarthImport). Province
// boundaries/names come from imported real-world data rather than the
// procedural BFS partition.
const EARTH_IMPORT_POLITICAL_MODE_OPTIONS: ReadonlyArray<
	readonly [NationMapMode, string]
> = [["earthProvinces", "Provinces (Real)"]]

export function getMapModePrimary(colorMode: ColorMode): MapModePrimary {
	return colorMode === "nations" ||
		colorMode === "timezone" ||
		colorMode === "population" ||
		colorMode === "realPopulation" ||
		colorMode === "populationDiff" ||
		colorMode === "rawMaterials"
		? "society"
		: "geography"
}

export function isEconomyMapMode({
	colorMode,
	societyMode,
}: {
	colorMode: ColorMode
	societyMode: SocietyMapMode
}): boolean {
	return (
		colorMode === "rawMaterials" ||
		(colorMode === "population" && societyMode === "markets")
	)
}

const TITLES_NATION_MODES: readonly TitlesNationMode[] = [
	"titlesBarony",
	"titlesCounty",
	"titlesDuchy",
	"titlesKingdom",
	"titlesEmpire",
	"titlesHegemony",
	"titlesRanks",
]

export const DEFAULT_TITLES_MODE: TitlesNationMode = "titlesDuchy"

export function isTitlesNationMode(
	nationMode: NationMapMode,
): nationMode is TitlesNationMode {
	return (TITLES_NATION_MODES as readonly string[]).includes(nationMode)
}

const POLITICAL_CHILD_NATION_MODES: ReadonlySet<NationMapMode> =
	new Set<NationMapMode>([
		"borders",
		"borderShadow",
		"government",
		"dynasty",
		"subjects",
	])

export function isPoliticalChildNationMode(nationMode: NationMapMode): boolean {
	return (
		POLITICAL_CHILD_NATION_MODES.has(nationMode) ||
		isTitlesNationMode(nationMode)
	)
}

export function isDebugNationMode(nationMode: NationMapMode): boolean {
	return (
		DEBUG_POLITICAL_MODE_OPTIONS.some(([mode]) => mode === nationMode) ||
		EARTH_IMPORT_POLITICAL_MODE_OPTIONS.some(([mode]) => mode === nationMode)
	)
}

const EARTH_IMPORT_ONLY_NATION_MODES: ReadonlySet<NationMapMode> =
	new Set<NationMapMode>(
		EARTH_IMPORT_POLITICAL_MODE_OPTIONS.map(([mode]) => mode),
	)

/**
 * Falls back to "borders" when a persisted nation mode has no data source on
 * the current world — e.g. a saved "earthProvinces" pref carried into a
 * procedural world.
 */
export function normalizeNationMapMode(
	nationMode: NationMapMode,
	isEarthImport: boolean,
): NationMapMode {
	if (!isEarthImport && EARTH_IMPORT_ONLY_NATION_MODES.has(nationMode)) {
		return "borders"
	}
	if (isEarthImport && isTitlesNationMode(nationMode)) return "borders"
	return nationMode
}

export function normalizeGeographyColorMode({
	colorMode,
	hasHazards,
	hasRock,
	hasGroundwater,
	hasShore,
	hasKarst,
	hasDeposits,
}: {
	colorMode: ColorMode
	hasHazards: boolean
	hasRock: boolean
	hasGroundwater: boolean
	hasShore: boolean
	hasKarst: boolean
	hasDeposits: boolean
}): ColorMode {
	if (!hasHazards && colorMode === "dangerZones") return "terrain"
	if (!hasRock && isGeologyColorMode(colorMode)) return "terrain"
	if (!hasKarst && colorMode === "karst") return "rock"
	if (!hasDeposits && colorMode === "deposits") return "rock"
	if (!hasGroundwater && isGroundwaterColorMode(colorMode)) return "topography"
	if (!hasShore && isShoreColorMode(colorMode)) return "topography"
	return colorMode
}

export function getVisibleGeographyModeOptions(
	debugEnabled: boolean,
): ReadonlyArray<readonly [ColorMode, string]> {
	return debugEnabled
		? [...DEFAULT_GEOGRAPHY_MODE_OPTIONS]
		: DEFAULT_GEOGRAPHY_MODE_OPTIONS
}

export function getVisibleSocietyModeOptions(
	debugEnabled: boolean,
	isEarthImport = false,
): ReadonlyArray<readonly [SocietyMapOption, string]> {
	const politicalOptions = debugEnabled
		? [...DEFAULT_POLITICAL_MODE_OPTIONS, ...DEBUG_POLITICAL_MODE_OPTIONS]
		: [...DEFAULT_POLITICAL_MODE_OPTIONS]
	if (debugEnabled && isEarthImport) {
		politicalOptions.push(...EARTH_IMPORT_POLITICAL_MODE_OPTIONS)
	}
	const demographicOptions = debugEnabled
		? [...DEFAULT_DEMOGRAPHIC_MODE_OPTIONS, ...DEBUG_DEMOGRAPHIC_MODE_OPTIONS]
		: [...DEFAULT_DEMOGRAPHIC_MODE_OPTIONS]
	const trailingSocietyModes = new Set<SocietyMapMode>([
		"density",
		"urban",
		"development",
	])
	const leadingDemographicOptions = demographicOptions.filter(
		([mode]) => !trailingSocietyModes.has(mode),
	)
	const trailingDemographicOptions = demographicOptions.filter(([mode]) =>
		trailingSocietyModes.has(mode),
	)
	return [
		...politicalOptions,
		...leadingDemographicOptions,
		...trailingDemographicOptions,
		["economy", "Economy"],
		["timezone", "Timezones"],
	]
}

export function syncLabelModeToMapMode(params: {
	labelMode: LabelMode
	colorMode: ColorMode
	nationMode: NationMapMode
	societyMode: SocietyMapMode
}): LabelMode {
	const { labelMode, colorMode, nationMode, societyMode } = params
	const anyActive =
		labelMode.nations ||
		labelMode.dynasty ||
		labelMode.culture ||
		labelMode.heritage ||
		labelMode.religion
	if (!anyActive) return labelMode

	const politicalFallback = {
		...labelMode,
		nations: nationMode !== "dynasty",
		dynasty: nationMode === "dynasty",
		culture: false,
		heritage: false,
		religion: false,
	}

	if (getBaseMapMode(colorMode) === "population") {
		if (societyMode === "culture") {
			return {
				...labelMode,
				nations: false,
				dynasty: false,
				culture: true,
				heritage: false,
				religion: false,
			}
		}
		if (societyMode === "religion") {
			return {
				...labelMode,
				nations: false,
				dynasty: false,
				culture: false,
				heritage: false,
				religion: true,
			}
		}
		if (societyMode === "heritage") {
			return {
				...labelMode,
				nations: false,
				dynasty: false,
				culture: false,
				heritage: true,
				religion: false,
			}
		}
		return politicalFallback
	}
	return politicalFallback
}
