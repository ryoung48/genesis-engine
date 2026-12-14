import type { LabelMode } from "@/ui/genesis/controls/OverlayControls"
import type {
	DangerSubMode,
	VegetationSubMode,
	ZoneSubMode,
} from "@/ui/genesis/controls/OverlayControls/types"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import { getBaseMapMode } from "@/ui/genesis/shared/data-variant"

export type SocietyMapMode =
	| "markets"
	| "tradeFlows"
	| "density"
	| "provinceTotal"
	| "nationTotal"
	| "techLevel"
	| "culture"
	| "religion"
	| "migration"
	| "farming"
	| "wayOfLife"

export type PopulationSocietyMode =
	| "density"
	| "provinceTotal"
	| "nationTotal"
	| "culture"
	| "religion"
	| "migration"
	| "farming"
	| "wayOfLife"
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

export type MapModePrimary = "geography" | "society"

export type MapModeOption = ColorMode | SocietyMapOption

export type EconomyMapMode =
	| "markets"
	| "tradeFlows"
	| "rawMaterials"
	| "manufactures"

export const ECONOMY_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [EconomyMapMode, string]
> = [
	["markets", "Markets"],
	["tradeFlows", "Trade flows"],
	["rawMaterials", "Raw Materials"],
	["manufactures", "Crafts"],
]

export type ElevationSubMode = "natural" | "grayscale" | "atlas" | "red"

export type GeologySubMode = "rock" | "soil" | "karst" | "deposits"

export type OceanSubMode = "oceanCurrents" | "waves" | "tidalRange"

export type TerrainView =
	| "elevation"
	| "landforms"
	| "features"
	| "basins"
	| "waterTable"
	| "wetlands"
	| "shore"
	| "vegetation"
	| "geology"
	| "ocean"
	| "danger"

export const ELEVATION_SUB_MODE_COLOR_MODE: Record<
	ElevationSubMode,
	ColorMode
> = {
	natural: "terrain",
	grayscale: "landHeightmap",
	atlas: "terrainAtlas",
	red: "terrainRed",
}

export const TERRAIN_VIEW_COLOR_MODE: Record<
	Exclude<
		TerrainView,
		"elevation" | "vegetation" | "geology" | "ocean" | "danger"
	>,
	ColorMode
> = {
	landforms: "topography",
	features: "terrainFeatures",
	basins: "basins",
	waterTable: "waterTable",
	wetlands: "wetlands",
	shore: "shore",
}

export const VEGETATION_SUB_MODE_COLOR_MODE: Record<
	VegetationSubMode,
	ColorMode
> = {
	natural: "vegetation",
	maps: "vegetationMaps",
	satellite: "vegetationSatellite",
}

export function terrainViewOf(colorMode: ColorMode): TerrainView | null {
	if (Object.values(ELEVATION_SUB_MODE_COLOR_MODE).includes(colorMode)) {
		return "elevation"
	}
	const base = getBaseMapMode(colorMode)
	if (Object.values(VEGETATION_SUB_MODE_COLOR_MODE).includes(base)) {
		return "vegetation"
	}
	if (isGeologyColorMode(colorMode)) return "geology"
	if (isOceanColorMode(colorMode)) return "ocean"
	if (isDangerColorMode(colorMode)) return "danger"
	const match = Object.entries(TERRAIN_VIEW_COLOR_MODE).find(
		([, mode]) => mode === colorMode,
	)
	return match ? (match[0] as TerrainView) : null
}

export function terrainColorMode({
	terrainView,
	elevationSubMode,
	vegetationSubMode,
	geologySubMode,
	oceanSubMode,
	dangerSubMode,
}: {
	terrainView: TerrainView
	elevationSubMode: ElevationSubMode
	vegetationSubMode: VegetationSubMode
	geologySubMode: GeologySubMode
	oceanSubMode: OceanSubMode
	dangerSubMode: DangerSubMode
}): ColorMode {
	if (terrainView === "geology") return geologySubMode
	if (terrainView === "ocean") return oceanSubMode
	if (terrainView === "danger") return dangerSubMode
	if (terrainView === "elevation") {
		return ELEVATION_SUB_MODE_COLOR_MODE[elevationSubMode]
	}
	if (terrainView === "vegetation") {
		return VEGETATION_SUB_MODE_COLOR_MODE[vegetationSubMode]
	}
	return TERRAIN_VIEW_COLOR_MODE[terrainView]
}

export function isElevationColorMode(colorMode: ColorMode): boolean {
	const view = terrainViewOf(colorMode)
	return view === "elevation" || view === "features" || view === "basins"
}

export const DEFAULT_MAP_MODE: ColorMode = "terrain"

export const RAIN_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["precipitation", "Precipitation"],
	["rainfallSeasonality", "Seasonality"],
	["humidity", "Humidity"],
	["cloudCover", "Clouds"],
]

export function stormModeOptions({
	hasCycloneRisk,
	hasTornadoRisk,
}: {
	hasCycloneRisk: boolean
	hasTornadoRisk: boolean
}): ReadonlyArray<readonly [ColorMode, string]> {
	return STORM_MAP_MODE_OPTIONS.filter(([mode]) =>
		mode === "cyclone" ? hasCycloneRisk : hasTornadoRisk,
	)
}

export const POLITICAL_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [NationMapMode, string]
> = [
	["borders", "Nations"],
	["government", "Government"],
	["subjects", "Subjects"],
	["dynasty", "Dynasty"],
	["titlesDuchy", "Titles"],
]

export const TEMPERATURE_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["temperature", "Temp"],
	["dtr", "DTR"],
	["misery", "MI"],
	["temperatureDelta", "Seasonality"],
]

export const ZONE_SUB_MODE_COLOR_MODE: Record<ZoneSubMode, ColorMode> = {
	basic: "climate",
	pasta: "pastaClimate",
	koppen: "koppenClimate",
}

export function zoneColorMode(zone: ZoneSubMode): ColorMode {
	return ZONE_SUB_MODE_COLOR_MODE[zone]
}

export const ZONE_SUB_MODE_OPTIONS: ReadonlyArray<
	readonly [ZoneSubMode, string]
> = [
	["basic", "Basic"],
	["pasta", "Pasta"],
	["koppen", "Köppen"],
]

export const GROWING_SEASON_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["gdd", "GDD"],
	["gint", "GInt"],
	["grs", "GrS"],
]

export const WATER_BALANCE_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["pet", "PET"],
	["aet", "AET"],
	["ar", "AR"],
	["gar", "GAR"],
]

export const OCEAN_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [OceanSubMode, string]
> = [
	["oceanCurrents", "Currents"],
	["waves", "Waves"],
	["tidalRange", "Tidal range"],
]

export const DANGER_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [DangerSubMode, string]
> = [
	["earthquake", "Earthquakes"],
	["volcanic", "Volcanic"],
]

export const STORM_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["cyclone", "Cyclones"],
	["tornado", "Tornadoes"],
]

export const CLIMATE_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [ColorMode, string]
> = [
	["pastaClimate", "Zones"],
	["temperature", "Temperature"],
	["precipitation", "Rain"],
	["wind", "Wind"],
	["cyclone", "Storms"],
	["gdd", "Growing season"],
	["pet", "Water balance"],
]

export function isRainColorMode(colorMode: ColorMode): boolean {
	const baseMode = getBaseMapMode(colorMode)
	return RAIN_MAP_MODE_OPTIONS.some(([mode]) => mode === baseMode)
}

export function isTemperatureColorMode(colorMode: ColorMode): boolean {
	const baseMode = getBaseMapMode(colorMode)
	return TEMPERATURE_MAP_MODE_OPTIONS.some(([mode]) => mode === baseMode)
}

export function zoneSubModeOf(colorMode: ColorMode): ZoneSubMode | null {
	const baseMode = getBaseMapMode(colorMode)
	const match = ZONE_SUB_MODE_OPTIONS.find(
		([zone]) => ZONE_SUB_MODE_COLOR_MODE[zone] === baseMode,
	)
	return match ? match[0] : null
}

export function isGrowingSeasonColorMode(colorMode: ColorMode): boolean {
	return GROWING_SEASON_MAP_MODE_OPTIONS.some(([mode]) => mode === colorMode)
}

export function isWaterBalanceColorMode(colorMode: ColorMode): boolean {
	return WATER_BALANCE_MAP_MODE_OPTIONS.some(([mode]) => mode === colorMode)
}

export function isOceanColorMode(colorMode: ColorMode): boolean {
	return OCEAN_MAP_MODE_OPTIONS.some(([mode]) => mode === colorMode)
}

export function isDangerColorMode(colorMode: ColorMode): boolean {
	return DANGER_MAP_MODE_OPTIONS.some(([mode]) => mode === colorMode)
}

export function isStormColorMode(colorMode: ColorMode): boolean {
	return STORM_MAP_MODE_OPTIONS.some(([mode]) => mode === colorMode)
}

export function isHazardColorMode(colorMode: ColorMode): boolean {
	return (
		isDangerColorMode(colorMode) ||
		isStormColorMode(colorMode) ||
		colorMode === "tidalRange"
	)
}

export function climateGroupMode(colorMode: ColorMode): ColorMode {
	if (isRainColorMode(colorMode)) return "precipitation"
	if (isTemperatureColorMode(colorMode)) return "temperature"
	if (zoneSubModeOf(colorMode)) return "pastaClimate"
	if (isGrowingSeasonColorMode(colorMode)) return "gdd"
	if (isWaterBalanceColorMode(colorMode)) return "pet"
	if (isStormColorMode(colorMode)) return "cyclone"
	return getBaseMapMode(colorMode)
}

export function isClimateColorMode(colorMode: ColorMode): boolean {
	const groupMode = climateGroupMode(colorMode)
	return CLIMATE_MAP_MODE_OPTIONS.some(([mode]) => mode === groupMode)
}

export const GEOLOGY_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [GeologySubMode, string]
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

export const POPULATION_MAP_MODE_OPTIONS: ReadonlyArray<
	readonly [SocietyMapMode, string]
> = [
	["density", "Population"],
	["culture", "Culture"],
	["religion", "Religion"],
	["migration", "Migration"],
	["farming", "Farming"],
	["wayOfLife", "Way of life"],
	["techLevel", "Tech level"],
]

export const HEADCOUNT_MODE_OPTIONS: ReadonlyArray<
	readonly [SocietyMapMode, string]
> = [
	["density", "Density"],
	["provinceTotal", "Province total"],
	["nationTotal", "Nation total"],
]

export function isHeadcountMode(mode: SocietyMapMode): boolean {
	return HEADCOUNT_MODE_OPTIONS.some(([headcount]) => headcount === mode)
}

export function isPopulationSocietyMode(
	mode: MapModeOption,
): mode is PopulationSocietyMode {
	return [...HEADCOUNT_MODE_OPTIONS, ...POPULATION_MAP_MODE_OPTIONS].some(
		([populationMode]) => populationMode === mode,
	)
}

export function getMapModePrimary(colorMode: ColorMode): MapModePrimary {
	return colorMode === "nations" ||
		colorMode === "timezone" ||
		colorMode === "population" ||
		colorMode === "realPopulation" ||
		colorMode === "populationDiff" ||
		colorMode === "rawMaterials" ||
		colorMode === "manufactures"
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
		colorMode === "manufactures" ||
		(colorMode === "population" &&
			(societyMode === "markets" || societyMode === "tradeFlows"))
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

export function normalizeNationMapMode(
	nationMode: NationMapMode,
	isEarthImport: boolean,
): NationMapMode {
	if (isEarthImport && isTitlesNationMode(nationMode)) return "borders"
	return nationMode
}

export function normalizeGeographyColorMode({
	colorMode,
	hasHazards,
	hasCycloneRisk,
	hasTornadoRisk,
	hasTidalRange,
	hasRock,
	hasGroundwater,
	hasShore,
	hasKarst,
	hasDeposits,
}: {
	colorMode: ColorMode
	hasHazards: boolean
	hasCycloneRisk: boolean
	hasTornadoRisk: boolean
	hasTidalRange: boolean
	hasRock: boolean
	hasGroundwater: boolean
	hasShore: boolean
	hasKarst: boolean
	hasDeposits: boolean
}): ColorMode {
	if (!hasHazards && isDangerColorMode(colorMode)) return "terrain"
	if (!hasCycloneRisk && colorMode === "cyclone") return "terrain"
	if (!hasTornadoRisk && colorMode === "tornado") return "terrain"
	if (!hasTidalRange && colorMode === "tidalRange") return "oceanCurrents"
	if (!hasRock && isGeologyColorMode(colorMode)) return "terrain"
	if (!hasKarst && colorMode === "karst") return "rock"
	if (!hasDeposits && colorMode === "deposits") return "rock"
	if (!hasGroundwater && isGroundwaterColorMode(colorMode)) return "topography"
	if (!hasShore && isShoreColorMode(colorMode)) return "topography"
	return colorMode
}

export function getVisibleMapModeOptions(): ReadonlyArray<
	readonly [MapModeOption, string]
> {
	return [
		["terrain", "Terrain"],
		["temperature", "Climate"],
		["density", "Demographics"],
		["borders", "Political"],
		["economy", "Economy"],
		["timezone", "Timezones"],
	]
}

export function visibleLabelMode({
	labelMode,
	colorMode,
	nationMode,
	societyMode,
}: {
	labelMode: LabelMode
	colorMode: ColorMode
	nationMode: NationMapMode
	societyMode: SocietyMapMode
}): LabelMode {
	const populationView =
		getBaseMapMode(colorMode) === "population" ? societyMode : null
	const culture = populationView === "culture"
	const religion = populationView === "religion"
	const dynasty = colorMode === "nations" && nationMode === "dynasty"
	return {
		...labelMode,
		nations: labelMode.nations && !culture && !religion && !dynasty,
		dynasty: labelMode.dynasty && dynasty,
		culture: labelMode.culture && culture,
		religion: labelMode.religion && religion,
		heritage: false,
	}
}
