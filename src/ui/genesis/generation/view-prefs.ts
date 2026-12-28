import type {
	DangerSubMode,
	LabelMode,
	MeasureMode,
	VegetationSubMode,
	ZoneSubMode,
} from "@/ui/genesis/controls/OverlayControls"
import type { GenesisViewMode } from "@/ui/genesis/renderer"
import { CLOCK_DIAL_HOURS } from "@/ui/genesis/shared/clock"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import { DEPOSITS_VIEW } from "@/ui/genesis/shared/deposits-view"
import type { DepositsView } from "@/ui/genesis/shared/deposits-view/types"
import {
	DEFAULT_MAP_MODE,
	type ElevationSubMode,
	type GeologySubMode,
	isClimateColorMode,
	type NationMapMode,
	type OceanSubMode,
	type ReligionMapMode,
	type SocietyMapMode,
	type TerrainView,
	TITLE_BORDER_TIERS,
	type TitleBorderTier,
} from "@/ui/genesis/shared/map-modes"
import {
	readBoolean,
	readNumber,
	readNumberInRange,
} from "@/ui/genesis/shared/stored-prefs"
import { TRADE_GOODS_VIEW } from "@/ui/genesis/shared/trade-goods-view"
import type { TradeGoodsView } from "@/ui/genesis/shared/trade-goods-view/types"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"

export interface StoredViewPrefs {
	colorMode: ColorMode
	lastClimateColorMode: ColorMode
	nationMode: NationMapMode
	societyMode: SocietyMapMode
	religionMode: ReligionMapMode
	viewMode: GenesisViewMode
	solarSystemViewActive: boolean
	solarSystemControlsExpanded: boolean
	showSolarSystemEllipticalOrbits: boolean
	showSolarSystemTrueScale: boolean
	showSolarSystemDaylight: boolean
	showSolarSystemInclination: boolean
	showSolarSystemAxialTilt: boolean
	showSolarSystemBodyNames: boolean
	showSolarSystemBodyMarkers: boolean
	solarSystemTrailDegrees: number
	showLegend: boolean
	showGrid: boolean
	showWeatherBadges: boolean
	showNationBorders: boolean
	showDistrictBorders: boolean
	titleBorderTiers: TitleBorderTier[]
	labelMode: LabelMode
	showElevation: boolean
	showClouds: boolean
	showContours: boolean
	showCoastlines: boolean
	showWindArrows: boolean
	showWaterSymbols: boolean
	showCaves: boolean
	showEruptions: boolean
	showQuakes: boolean
	showLandforms: boolean
	showTerrainIcons: boolean
	showParchment: boolean
	showHolySites: boolean
	depositsView: DepositsView
	tradeGoodsView: TradeGoodsView
	tradeFlowsView: TradeGoodsView
	showTradeFlows: boolean
	showOceanCurrents: boolean
	showRivers: boolean
	showRiverRegimes: boolean
	showInfrastructure: boolean
	showMigrationRoutes: boolean
	showDisease: boolean
	showArmies: boolean
	overlaysExpanded: boolean
	unitSystem: UnitSystem
	mapProjectionLatitude: number
	exportCenterLongitude: number
	measureMode: MeasureMode
	pathfindingLand: boolean
	pathfindingSea: boolean
	showDaylight: boolean
	clockCurrent: boolean
	clockDay: number
	clockHour: number
	clockUseMeridiem: boolean
	clockMonthMode: "annual" | "monthly"
	clockMonth: number
	vegetationSubMode: VegetationSubMode
	zoneSubMode: ZoneSubMode
	elevationSubMode: ElevationSubMode
	geologySubMode: GeologySubMode
	oceanSubMode: OceanSubMode
	terrainView: TerrainView
	dangerSubMode: DangerSubMode
}

const SOLAR_SYSTEM_OVERLAY_PREF_KEYS = [
	"showSolarSystemEllipticalOrbits",
	"showSolarSystemTrueScale",
	"showSolarSystemDaylight",
	"showSolarSystemInclination",
	"showSolarSystemAxialTilt",
	"showSolarSystemBodyNames",
	"showSolarSystemBodyMarkers",
	"solarSystemTrailDegrees",
] as const satisfies readonly (keyof StoredViewPrefs)[]

interface CopySolarSystemPrefsInput {
	from: StoredViewPrefs
	to: StoredViewPrefs
}

export function copySolarSystemOverlayPrefs({
	from,
	to,
}: CopySolarSystemPrefsInput): StoredViewPrefs {
	const merged = { ...to }
	for (const key of SOLAR_SYSTEM_OVERLAY_PREF_KEYS) {
		Object.assign(merged, { [key]: from[key] })
	}
	return merged
}

const COLOR_MODES = new Set<ColorMode>([
	"waves",
	"terrain",
	"terrainAtlas",
	"terrainRed",
	"landHeightmap",
	"waterTable",
	"wetlands",
	"shore",
	"rock",
	"soil",
	"karst",
	"deposits",
	"topography",
	"temperature",
	"realTemperature",
	"temperatureDiff",
	"realDtr",
	"dtrDiff",
	"temperatureDelta",
	"precipitation",
	"rainfallSeasonality",
	"realPrecipitation",
	"precipitationDiff",
	"vegetation",
	"vegetationMaps",
	"vegetationSatellite",
	"realVegetation",
	"realVegetationMaps",
	"realVegetationSatellite",
	"climate",
	"realClimate",
	"pastaClimate",
	"koppenClimate",
	"gdd",
	"gint",
	"pet",
	"aet",
	"ar",
	"gar",
	"grs",
	"oceanCurrents",
	"cloudCover",
	"realCloudCover",
	"waves",
	"realPastaClimate",
	"realKoppenClimate",
	"earthquake",
	"volcanic",
	"cyclone",
	"tornado",
	"tidalRange",
	"nations",
	"population",
	"realPopulation",
	"populationDiff",
	"basins",
	"terrainFeatures",
	"dtr",
	"humidity",
	"realHumidity",
	"humidityDiff",
	"tradeGoods",
	"timezone",
	"wind",
	"misery",
	"realMisery",
])

const NATION_MAP_MODES = new Set<NationMapMode>([
	"borders",
	"borderShadow",
	"dynasty",
	"government",
	"subjects",
	"titlesBarony",
	"titlesCounty",
	"titlesDuchy",
	"titlesKingdom",
	"titlesEmpire",
	"titlesHegemony",
	"titlesRanks",
])

const SOCIETY_MAP_MODES = new Set<SocietyMapMode>([
	"markets",
	"density",
	"provinceTotal",
	"nationTotal",
	"techLevel",
	"culture",
	"religion",
	"migration",
	"farming",
	"wayOfLife",
])

const VIEW_MODES = new Set<GenesisViewMode>(["globe", "map"])
const UNIT_SYSTEMS = new Set<UnitSystem>(["metric", "imperial"])
const MEASURE_MODES = new Set<MeasureMode>(["off", "ruler", "pathfinding"])
export const DEFAULT_VIEW_PREFS: StoredViewPrefs = {
	colorMode: DEFAULT_MAP_MODE,
	lastClimateColorMode: "temperature",
	nationMode: "borders",
	societyMode: "density",
	religionMode: "religions",
	viewMode: "globe",
	solarSystemViewActive: false,
	solarSystemControlsExpanded: false,
	showSolarSystemEllipticalOrbits: true,
	showSolarSystemTrueScale: false,
	showSolarSystemDaylight: true,
	showSolarSystemInclination: true,
	showSolarSystemAxialTilt: true,
	showSolarSystemBodyNames: true,
	showSolarSystemBodyMarkers: true,
	solarSystemTrailDegrees: 180,
	showLegend: false,
	showGrid: true,
	showWeatherBadges: false,
	showNationBorders: false,
	showDistrictBorders: false,
	titleBorderTiers: [],
	labelMode: {
		nations: false,
		dynasty: false,
		settlements: false,
		culture: false,
		heritage: false,
		religion: false,
		sigils: false,
		script: false,
		heraldry: false,
	},
	showElevation: true,
	showClouds: false,
	showContours: false,
	showCoastlines: false,
	showWindArrows: false,
	showWaterSymbols: false,
	showCaves: true,
	showEruptions: false,
	showQuakes: false,
	showLandforms: false,
	showTerrainIcons: false,
	showParchment: false,
	showHolySites: false,
	depositsView: DEPOSITS_VIEW.defaultView,
	tradeGoodsView: TRADE_GOODS_VIEW.defaultView,
	tradeFlowsView: TRADE_GOODS_VIEW.defaultView,
	showTradeFlows: false,
	showOceanCurrents: false,
	showRivers: false,
	showRiverRegimes: false,
	showInfrastructure: false,
	showMigrationRoutes: false,
	showDisease: false,
	showArmies: false,
	overlaysExpanded: false,
	unitSystem: "metric",
	mapProjectionLatitude: 0,
	exportCenterLongitude: 0,
	measureMode: "off",
	pathfindingLand: true,
	pathfindingSea: true,
	showDaylight: false,
	clockCurrent: true,
	clockDay: 0,
	clockHour: 12,
	clockUseMeridiem: false,
	clockMonthMode: "monthly",
	clockMonth: 0,
	vegetationSubMode: "natural",
	zoneSubMode: "pasta",
	elevationSubMode: "natural",
	geologySubMode: "rock",
	oceanSubMode: "oceanCurrents",
	terrainView: "elevation",
	dangerSubMode: "earthquake",
}

function isColorMode(value: unknown): value is ColorMode {
	return typeof value === "string" && COLOR_MODES.has(value as ColorMode)
}

function isNationMapMode(value: unknown): value is NationMapMode {
	return (
		typeof value === "string" && NATION_MAP_MODES.has(value as NationMapMode)
	)
}

function isSocietyMapMode(value: unknown): value is SocietyMapMode {
	return (
		typeof value === "string" && SOCIETY_MAP_MODES.has(value as SocietyMapMode)
	)
}

function isViewMode(value: unknown): value is GenesisViewMode {
	return typeof value === "string" && VIEW_MODES.has(value as GenesisViewMode)
}

function isUnitSystem(value: unknown): value is UnitSystem {
	return typeof value === "string" && UNIT_SYSTEMS.has(value as UnitSystem)
}

function isMeasureMode(value: unknown): value is MeasureMode {
	return typeof value === "string" && MEASURE_MODES.has(value as MeasureMode)
}

function parseTitleBorderTiers(value: unknown): TitleBorderTier[] {
	if (!Array.isArray(value)) return []
	return TITLE_BORDER_TIERS.filter((tier) => value.includes(tier))
}

function isLabelMode(value: unknown): value is LabelMode {
	return (
		typeof value === "object" &&
		value !== null &&
		"nations" in value &&
		"dynasty" in value &&
		"settlements" in value &&
		typeof (value as LabelMode).nations === "boolean" &&
		typeof (value as LabelMode).dynasty === "boolean" &&
		typeof (value as LabelMode).settlements === "boolean"
	)
}

function parseLabelMode(value: unknown): LabelMode {
	const base = isLabelMode(value) ? value : DEFAULT_VIEW_PREFS.labelMode
	const v = value as Record<string, unknown> | null | undefined
	return {
		...base,
		culture: typeof v?.culture === "boolean" ? v.culture : false,
		heritage: typeof v?.heritage === "boolean" ? v.heritage : false,
		religion: typeof v?.religion === "boolean" ? v.religion : false,
		sigils: typeof v?.sigils === "boolean" ? v.sigils : false,
		script: typeof v?.script === "boolean" ? v.script : false,
		heraldry: typeof v?.heraldry === "boolean" ? v.heraldry : false,
	}
}

export function parseStoredViewPrefs(
	stored: string | null,
): StoredViewPrefs | null {
	if (!stored) return null
	try {
		const parsed = JSON.parse(stored) as Record<string, unknown>
		// Trade flows used to be a map mode of its own.
		const savedTradeFlowsMode = parsed.societyMode === "tradeFlows"
		return {
			colorMode: isColorMode(parsed.colorMode)
				? parsed.colorMode
				: DEFAULT_VIEW_PREFS.colorMode,
			lastClimateColorMode:
				isColorMode(parsed.lastClimateColorMode) &&
				isClimateColorMode(parsed.lastClimateColorMode)
					? parsed.lastClimateColorMode
					: DEFAULT_VIEW_PREFS.lastClimateColorMode,
			nationMode: isNationMapMode(parsed.nationMode)
				? parsed.nationMode
				: DEFAULT_VIEW_PREFS.nationMode,
			societyMode: isSocietyMapMode(parsed.societyMode)
				? parsed.societyMode
				: savedTradeFlowsMode
					? "markets"
					: DEFAULT_VIEW_PREFS.societyMode,
			religionMode:
				parsed.religionMode === "religions" || parsed.religionMode === "types"
					? parsed.religionMode
					: DEFAULT_VIEW_PREFS.religionMode,
			viewMode: isViewMode(parsed.viewMode)
				? parsed.viewMode
				: DEFAULT_VIEW_PREFS.viewMode,
			solarSystemViewActive: readBoolean(
				parsed.solarSystemViewActive,
				DEFAULT_VIEW_PREFS.solarSystemViewActive,
			),
			solarSystemControlsExpanded: readBoolean(
				parsed.solarSystemControlsExpanded,
				DEFAULT_VIEW_PREFS.solarSystemControlsExpanded,
			),
			showSolarSystemEllipticalOrbits: readBoolean(
				parsed.showSolarSystemEllipticalOrbits,
				DEFAULT_VIEW_PREFS.showSolarSystemEllipticalOrbits,
			),
			showSolarSystemTrueScale: readBoolean(
				parsed.showSolarSystemTrueScale,
				DEFAULT_VIEW_PREFS.showSolarSystemTrueScale,
			),
			showSolarSystemDaylight: readBoolean(
				parsed.showSolarSystemDaylight,
				DEFAULT_VIEW_PREFS.showSolarSystemDaylight,
			),
			showSolarSystemInclination: readBoolean(
				parsed.showSolarSystemInclination,
				DEFAULT_VIEW_PREFS.showSolarSystemInclination,
			),
			showSolarSystemAxialTilt: readBoolean(
				parsed.showSolarSystemAxialTilt,
				DEFAULT_VIEW_PREFS.showSolarSystemAxialTilt,
			),
			showSolarSystemBodyNames: readBoolean(
				parsed.showSolarSystemBodyNames,
				DEFAULT_VIEW_PREFS.showSolarSystemBodyNames,
			),
			showSolarSystemBodyMarkers: readBoolean(
				parsed.showSolarSystemBodyMarkers,
				DEFAULT_VIEW_PREFS.showSolarSystemBodyMarkers,
			),
			solarSystemTrailDegrees: readNumberInRange(
				parsed.solarSystemTrailDegrees,
				DEFAULT_VIEW_PREFS.solarSystemTrailDegrees,
				0,
				360,
			),
			showLegend: readBoolean(parsed.showLegend, DEFAULT_VIEW_PREFS.showLegend),
			showGrid: readBoolean(parsed.showGrid, DEFAULT_VIEW_PREFS.showGrid),
			showWeatherBadges: readBoolean(
				parsed.showWeatherBadges,
				DEFAULT_VIEW_PREFS.showWeatherBadges,
			),
			showNationBorders: readBoolean(
				parsed.showNationBorders,
				DEFAULT_VIEW_PREFS.showNationBorders,
			),
			showDistrictBorders: readBoolean(
				parsed.showDistrictBorders,
				DEFAULT_VIEW_PREFS.showDistrictBorders,
			),
			titleBorderTiers: parseTitleBorderTiers(parsed.titleBorderTiers),
			labelMode: parseLabelMode(parsed.labelMode),
			showElevation: readBoolean(
				parsed.showElevation,
				DEFAULT_VIEW_PREFS.showElevation,
			),
			showClouds: readBoolean(parsed.showClouds, DEFAULT_VIEW_PREFS.showClouds),
			showContours: readBoolean(
				parsed.showContours,
				DEFAULT_VIEW_PREFS.showContours,
			),
			showCoastlines: readBoolean(
				parsed.showCoastlines,
				DEFAULT_VIEW_PREFS.showCoastlines,
			),
			showWindArrows: readBoolean(
				parsed.showWindArrows,
				DEFAULT_VIEW_PREFS.showWindArrows,
			),
			showWaterSymbols: readBoolean(
				parsed.showWaterSymbols,
				DEFAULT_VIEW_PREFS.showWaterSymbols,
			),
			showCaves: readBoolean(parsed.showCaves, DEFAULT_VIEW_PREFS.showCaves),
			showEruptions: readBoolean(
				parsed.showEruptions,
				DEFAULT_VIEW_PREFS.showEruptions,
			),
			showQuakes: readBoolean(parsed.showQuakes, DEFAULT_VIEW_PREFS.showQuakes),
			showLandforms: readBoolean(
				parsed.showLandforms,
				DEFAULT_VIEW_PREFS.showLandforms,
			),
			showTerrainIcons: readBoolean(
				parsed.showTerrainIcons,
				DEFAULT_VIEW_PREFS.showTerrainIcons,
			),
			showParchment: readBoolean(
				parsed.showParchment,
				DEFAULT_VIEW_PREFS.showParchment,
			),
			showHolySites: readBoolean(
				parsed.showHolySites,
				DEFAULT_VIEW_PREFS.showHolySites,
			),
			depositsView: DEPOSITS_VIEW.isView(parsed.depositsView)
				? parsed.depositsView
				: DEFAULT_VIEW_PREFS.depositsView,
			tradeGoodsView: TRADE_GOODS_VIEW.isView(parsed.tradeGoodsView)
				? parsed.tradeGoodsView
				: DEFAULT_VIEW_PREFS.tradeGoodsView,
			tradeFlowsView: TRADE_GOODS_VIEW.isView(parsed.tradeFlowsView)
				? parsed.tradeFlowsView
				: DEFAULT_VIEW_PREFS.tradeFlowsView,
			showTradeFlows: readBoolean(parsed.showTradeFlows, savedTradeFlowsMode),
			showOceanCurrents: readBoolean(
				parsed.showOceanCurrents,
				DEFAULT_VIEW_PREFS.showOceanCurrents,
			),
			showRivers: readBoolean(parsed.showRivers, DEFAULT_VIEW_PREFS.showRivers),
			showRiverRegimes: readBoolean(
				parsed.showRiverRegimes,
				DEFAULT_VIEW_PREFS.showRiverRegimes,
			),
			showInfrastructure: readBoolean(
				parsed.showInfrastructure,
				DEFAULT_VIEW_PREFS.showInfrastructure,
			),
			showMigrationRoutes: readBoolean(
				parsed.showMigrationRoutes,
				DEFAULT_VIEW_PREFS.showMigrationRoutes,
			),
			showDisease: readBoolean(
				parsed.showDisease,
				DEFAULT_VIEW_PREFS.showDisease,
			),
			showArmies: readBoolean(parsed.showArmies, DEFAULT_VIEW_PREFS.showArmies),
			overlaysExpanded: readBoolean(
				parsed.overlaysExpanded,
				DEFAULT_VIEW_PREFS.overlaysExpanded,
			),
			unitSystem: isUnitSystem(parsed.unitSystem)
				? parsed.unitSystem
				: DEFAULT_VIEW_PREFS.unitSystem,
			mapProjectionLatitude: readNumberInRange(
				parsed.mapProjectionLatitude,
				DEFAULT_VIEW_PREFS.mapProjectionLatitude,
				-90,
				90,
			),
			exportCenterLongitude: readNumberInRange(
				parsed.exportCenterLongitude,
				DEFAULT_VIEW_PREFS.exportCenterLongitude,
				-180,
				180,
			),
			measureMode: isMeasureMode(parsed.measureMode)
				? parsed.measureMode
				: DEFAULT_VIEW_PREFS.measureMode,
			pathfindingLand: readBoolean(
				parsed.pathfindingLand,
				DEFAULT_VIEW_PREFS.pathfindingLand,
			),
			pathfindingSea: readBoolean(
				parsed.pathfindingSea,
				DEFAULT_VIEW_PREFS.pathfindingSea,
			),
			showDaylight: readBoolean(
				parsed.showDaylight,
				DEFAULT_VIEW_PREFS.showDaylight,
			),
			clockCurrent: readBoolean(
				parsed.clockCurrent,
				DEFAULT_VIEW_PREFS.clockCurrent,
			),
			clockDay: readNumber(parsed.clockDay, DEFAULT_VIEW_PREFS.clockDay),
			clockHour: readNumberInRange(
				parsed.clockHour,
				DEFAULT_VIEW_PREFS.clockHour,
				0,
				CLOCK_DIAL_HOURS,
			),
			clockUseMeridiem: readBoolean(
				parsed.clockUseMeridiem,
				DEFAULT_VIEW_PREFS.clockUseMeridiem,
			),
			clockMonthMode:
				parsed.clockMonthMode === "annual" ||
				parsed.clockMonthMode === "monthly"
					? parsed.clockMonthMode
					: DEFAULT_VIEW_PREFS.clockMonthMode,
			clockMonth: readNumberInRange(
				parsed.clockMonth,
				DEFAULT_VIEW_PREFS.clockMonth,
				0,
				11,
			),
			vegetationSubMode:
				parsed.vegetationSubMode === "natural" ||
				parsed.vegetationSubMode === "maps" ||
				parsed.vegetationSubMode === "satellite"
					? parsed.vegetationSubMode
					: DEFAULT_VIEW_PREFS.vegetationSubMode,
			zoneSubMode:
				parsed.zoneSubMode === "basic" ||
				parsed.zoneSubMode === "pasta" ||
				parsed.zoneSubMode === "koppen"
					? parsed.zoneSubMode
					: DEFAULT_VIEW_PREFS.zoneSubMode,
			oceanSubMode:
				parsed.oceanSubMode === "oceanCurrents" ||
				parsed.oceanSubMode === "waves" ||
				parsed.oceanSubMode === "tidalRange"
					? parsed.oceanSubMode
					: DEFAULT_VIEW_PREFS.oceanSubMode,
			geologySubMode:
				parsed.geologySubMode === "rock" ||
				parsed.geologySubMode === "soil" ||
				parsed.geologySubMode === "karst" ||
				parsed.geologySubMode === "deposits"
					? parsed.geologySubMode
					: DEFAULT_VIEW_PREFS.geologySubMode,
			elevationSubMode:
				parsed.elevationSubMode === "natural" ||
				parsed.elevationSubMode === "grayscale" ||
				parsed.elevationSubMode === "atlas" ||
				parsed.elevationSubMode === "red"
					? parsed.elevationSubMode
					: DEFAULT_VIEW_PREFS.elevationSubMode,
			terrainView:
				parsed.terrainView === "elevation" ||
				parsed.terrainView === "landforms" ||
				parsed.terrainView === "features" ||
				parsed.terrainView === "basins" ||
				parsed.terrainView === "waterTable" ||
				parsed.terrainView === "wetlands" ||
				parsed.terrainView === "shore" ||
				parsed.terrainView === "vegetation"
					? parsed.terrainView
					: DEFAULT_VIEW_PREFS.terrainView,
			dangerSubMode:
				parsed.dangerSubMode === "earthquake" ||
				parsed.dangerSubMode === "volcanic"
					? parsed.dangerSubMode
					: DEFAULT_VIEW_PREFS.dangerSubMode,
		}
	} catch {
		return null
	}
}

export function serializeStoredViewPrefs(prefs: StoredViewPrefs): string {
	return JSON.stringify(prefs)
}
