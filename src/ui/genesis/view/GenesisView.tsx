import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { GalaxySystem } from "@/model/celestial/galaxy/systems/types"
import { SOL_DATA } from "@/model/celestial/system/sol-system/data"
import { OCEAN_CURRENTS } from "@/model/climate/ocean/currents"
import { TIDAL_CONTRIBUTORS } from "@/model/climate/ocean/tides/tidal-schedule/contributors"
import { WEATHER_CLOCK } from "@/model/climate/weather/local/clock"
import type { WeatherClockSelection } from "@/model/climate/weather/local/clock/types"
import { WIND } from "@/model/climate/weather/wind"
import { CLIMATEV2_LOCKED_ORBIT } from "@/model/climatev2/orbit/locked"
import { DATA_SOURCE } from "@/model/history/earth/data-source"
import type { Eu4ProvinceFillGeometry } from "@/model/history/earth/data-source/types"
import { DATE } from "@/model/history/earth/date"
import { CAMPAIGN } from "@/model/history/record/campaign"
import { WAR_DAMAGE } from "@/model/history/record/war-damage"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { FRAME } from "@/model/history/world-frame"
import type { StageTiming } from "@/model/shared/timing/types"
import { TIMEZONE } from "@/model/society/timezone"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { FloatingPanel } from "@/ui/components/composites/FloatingPanel"
import { Button } from "@/ui/components/primitives/Button"
import { uiArmyMarkers } from "@/ui/components/tokens"
import { ChildModeBar } from "@/ui/genesis/controls/ChildModeBar"
import { HISTORY_SCALE } from "@/ui/genesis/controls/history-scale"
import { MapLegendPanel } from "@/ui/genesis/controls/MapLegendPanel"
import { ModeBar } from "@/ui/genesis/controls/ModeBar"
import {
	type MeasureMode,
	OverlayControls,
} from "@/ui/genesis/controls/OverlayControls"
import { SimulationControls } from "@/ui/genesis/controls/SimulationControls"
import {
	DEFAULT_WORLD_PARAMS,
	VIEW_PREFS_STORAGE_KEY,
} from "@/ui/genesis/generation/defaults"
import { EarthHistoryBookmarks } from "@/ui/genesis/generation/EarthHistoryBookmarks"
import {
	attachEarthProvinceAreas,
	buildGhslSettlementPopulationSlice,
	buildRealPopulationSlice,
	buildRealUrbanPopulationSlice,
	Eu4GhslSettlementAsset,
	Eu4PopulationTimelineAsset,
	Eu4ProvinceSettlementAsset,
	loadEarthRealPopulationEu4,
	loadEarthRealUrbanPopulationEu4,
	loadEu4GhslSettlements,
	loadEu4ProvinceSettlements,
	resolveEu4ProvinceSettlementCarrier,
	resolveEu4ProvinceSettlementIsCity,
	resolveEu4ProvinceSettlementName,
	resolveEu4ProvinceSettlementPopulationCarrier,
} from "@/ui/genesis/generation/earth-assets"
import { terminateGenerationWorker } from "@/ui/genesis/generation/generation"
import {
	historyTimeToMonth,
	historyYearToTime,
} from "@/ui/genesis/generation/history-time"
import { loadGenerationSessionSnapshotSync } from "@/ui/genesis/generation/session-persistence"
import {
	buildPlanetSliders,
	buildTerrainSliders,
} from "@/ui/genesis/generation/sliders"
import { useHistoryTimeline } from "@/ui/genesis/generation/useHistoryTimeline"
import { useProceduralHistory } from "@/ui/genesis/generation/useProceduralHistory"
import { useWorldDistributions } from "@/ui/genesis/generation/useWorldDistributions"
import { useWorldGeneration } from "@/ui/genesis/generation/useWorldGeneration"
import {
	copySolarSystemOverlayPrefs,
	DEFAULT_VIEW_PREFS,
	parseStoredViewPrefs,
} from "@/ui/genesis/generation/view-prefs"
import { type HoverInfo } from "@/ui/genesis/hover/hover"
import { InfoPanel } from "@/ui/genesis/hover/InfoPanel"
import type { TerrainPlace } from "@/ui/genesis/local-terrain/view/types"
import { OceanCurrentParticleCanvas } from "@/ui/genesis/particles/OceanCurrentParticleCanvas"
import { WindParticleCanvas } from "@/ui/genesis/particles/WindParticleCanvas"
import { PlayPanel } from "@/ui/genesis/play/PlayPanel"
import { usePlay } from "@/ui/genesis/play/usePlay"
import { createGenesisScene, type GenesisScene } from "@/ui/genesis/renderer"
import type { ContourDisplay } from "@/ui/genesis/renderer/contours/types"
import { SINGLE_PROVINCE_FOCUS_DISTANCE_SCALE } from "@/ui/genesis/renderer/focus"
import { projectMapMeasurementLabel } from "@/ui/genesis/renderer/measurement-overlay"
import { buildCaveSymbolData } from "@/ui/genesis/renderer/overlay-builders/cave-symbols"
import { buildLandformBadges } from "@/ui/genesis/renderer/overlay-builders/landform-symbols"
import { buildQuakeBadges } from "@/ui/genesis/renderer/overlay-builders/quake-symbols"
import { strandsOf } from "@/ui/genesis/renderer/overlay-builders/rivers"
import { buildVolcanoBadges } from "@/ui/genesis/renderer/overlay-builders/volcano-symbols"
import { buildWaterSymbolData } from "@/ui/genesis/renderer/overlay-builders/water-symbols"
import { buildWindArrowData } from "@/ui/genesis/renderer/overlay-builders/wind-arrows"
import { scaleClockDialHourToDayLength } from "@/ui/genesis/shared/clock"
import {
	getAvailableVariants,
	getBaseMapMode,
} from "@/ui/genesis/shared/data-variant"
import { HOLY_SITE_DISPLAY } from "@/ui/genesis/shared/holy-site-display"
import {
	DEFAULT_MAP_MODE,
	isEconomyMapMode,
	isElevationColorMode,
	isPopulationSocietyMode,
	isTitlesNationMode,
	normalizeGeographyColorMode,
	normalizeNationMapMode,
	type TitleBorderTier,
	terrainViewOf,
	visibleLabelMode,
} from "@/ui/genesis/shared/map-modes"
import { canHandlePlanetClick } from "@/ui/genesis/shared/measurement-click"
import { computePlanetStats } from "@/ui/genesis/shared/planet-stats"
import {
	getAvailablePopulationModes,
	hasMarketData,
} from "@/ui/genesis/shared/population-mode-availability"
import { PROVINCE_SELECTION } from "@/ui/genesis/shared/province-selection"
import { SETTLEMENT_SITES } from "@/ui/genesis/shared/settlement-sites"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import { TRADE_FLOWS } from "@/ui/genesis/shared/trade-flows"
import { TRADE_GOODS_VIEW } from "@/ui/genesis/shared/trade-goods-view"
import { formatDistance } from "@/ui/genesis/shared/ui-format"
import {
	SCENE_REBUILD_THROTTLE_MS,
	useThrottledValue,
} from "@/ui/genesis/shared/useThrottledValue"
import { WEATHER_DISPLAY } from "@/ui/genesis/shared/weather-display"
import { ECLIPSE_DISPLAY } from "@/ui/genesis/shared/weather-display/eclipses"
import type { WeatherSummaryProps } from "@/ui/genesis/shared/weather-display/types"
import { WEATHER_MAP_DISPLAY } from "@/ui/genesis/shared/weather-map"
import type { OrbitAddress } from "@/ui/genesis/solar-system/overlay/types"
import { SolarSystemControls } from "@/ui/genesis/solar-system/SolarSystemControls"
import { useSolarSystemBodies } from "@/ui/genesis/solar-system/useSolarSystemBodies"
import { useSolarSystemView } from "@/ui/genesis/solar-system/useSolarSystemView"
import { ROAD_DISPLAY } from "@/ui/genesis/view/road-display"
import type { WorldWindStatsCache } from "@/ui/genesis/view/types"
import { useGenesisSceneSync } from "@/ui/genesis/view/useGenesisSceneSync"
import { useLocalWeather } from "@/ui/genesis/view/useLocalWeather"
import { useMapColoring } from "@/ui/genesis/view/useMapColoring"
import { useMapExport } from "@/ui/genesis/view/useMapExport"
import { useMapLegend } from "@/ui/genesis/view/useMapLegend"
import { useOverlayState } from "@/ui/genesis/view/useOverlayState"
import { useWorldDisplayData } from "@/ui/genesis/view/useWorldDisplayData"
import { PROVINCE_WIKI } from "@/ui/genesis/wiki-bridge/province"
import { useCultureWikiData } from "@/ui/genesis/wiki-bridge/useCultureWikiData"
import { useNationWikiData } from "@/ui/genesis/wiki-bridge/useNationWikiData"
import { useOrganizationWikiData } from "@/ui/genesis/wiki-bridge/useOrganizationWikiData"
import { usePersonWikiData } from "@/ui/genesis/wiki-bridge/usePersonWikiData"
import { useReligionWikiData } from "@/ui/genesis/wiki-bridge/useReligionWikiData"
import { useWarWikiData } from "@/ui/genesis/wiki-bridge/useWarWikiData"
import { useWikiSelection } from "@/ui/genesis/wiki-bridge/useWikiSelection"
import { GenerationPanel } from "@/ui/wiki/GenerationPanel"

const NO_TITLE_BORDER_TIERS: readonly TitleBorderTier[] = []

const PortedGalaxyView = React.lazy(() =>
	import("@/ui/genesis/galaxy/view/PortedGalaxyView").then((module) => ({
		default: module.PortedGalaxyView,
	})),
)
const LocalTerrainView = React.lazy(
	() => import("@/ui/genesis/local-terrain/view/LocalTerrainView"),
)

export const GenesisView: React.FC<{
	// [JUSTIFICATION] The default route uses the shared session without a namespace.
	sessionNamespace?: string
	// [JUSTIFICATION] Only the galaxy route needs to override the default planet view.
	initialGalaxyModeActive?: boolean
}> = ({ sessionNamespace, initialGalaxyModeActive = false }) => {
	// Refs
	const canvasRef = useRef<HTMLCanvasElement>(null)
	const viewportRef = useRef<HTMLDivElement>(null)
	const sceneRef = useRef<GenesisScene | null>(null)
	const workerRef = useRef<Worker | null>(null)
	const lastWorldRef = useRef<SerializedGenesisWorld | null>(null)
	const windStatsCacheRef = useRef<WorldWindStatsCache>({
		world: null,
		values: new Map(),
	})
	const hoverCardRef = useRef<HTMLDivElement>(null)
	const viewPrefsStorageKey = sessionNamespace
		? `${VIEW_PREFS_STORAGE_KEY}:${sessionNamespace}`
		: VIEW_PREFS_STORAGE_KEY
	// The solar-system overlay settings are shared by every instance (the
	// unnamespaced Earth page owns them), so a procedural system opens with the
	// same toggles and trail length.
	const initialViewPrefs = (() => {
		if (typeof window === "undefined") return DEFAULT_VIEW_PREFS
		const shared = parseStoredViewPrefs(
			window.localStorage.getItem(VIEW_PREFS_STORAGE_KEY),
		)
		const own = sessionNamespace
			? parseStoredViewPrefs(window.localStorage.getItem(viewPrefsStorageKey))
			: shared
		const base = own ?? DEFAULT_VIEW_PREFS
		return shared
			? copySolarSystemOverlayPrefs({ from: shared, to: base })
			: base
	})()
	const initialGenerationSession =
		typeof window === "undefined"
			? null
			: loadGenerationSessionSnapshotSync(sessionNamespace)

	// Core state
	const [world, setWorld] = useState<SerializedGenesisWorld | null>(null)

	const [generationTimings, setGenerationTimings] = useState<
		StageTiming[] | null
	>(null)
	const {
		zoneSubMode,
		clockCurrent,
		clockDay,
		clockHour,
		clockMonth,
		clockMonthMode,
		clockUseMeridiem,
		colorMode,
		dangerSubMode,
		dataVariant,
		draftMapProjectionLatitude,
		elevationSubMode,
		geologySubMode,
		oceanSubMode,
		exportCenterLongitude,
		lastClimateColorMode,
		lastEconomyMode,
		handleSetDataVariant,
		labelMode,
		mapProjectionLatitude,
		measureMode,
		nationMode,
		overlaysExpanded,
		pathfindingLand,
		pathfindingSea,
		societyMode,
		religionMode,
		setZoneSubMode,
		setClockCurrent,
		setClockDay,
		setClockHour,
		setClockMonth,
		setClockMonthMode,
		setClockUseMeridiem,
		setColorMode,
		setDangerSubMode,
		setDraftMapProjectionLatitude,
		setElevationSubMode,
		setGeologySubMode,
		setOceanSubMode,
		setExportCenterLongitude,
		setGeographyColorMode,
		setLabelMode,
		setMapProjectionLatitude,
		setMeasureModeState,
		setNationMode,
		setOverlaysExpanded,
		setPathfindingLand,
		setPathfindingSea,
		setSocietyMode,
		setReligionMode,
		setShowContours,
		setShowCoastlines,
		setShowDaylight,
		setShowElevation,
		setShowLegend,
		setShowGrid,
		setShowWeatherBadges,
		setShowInfrastructure,
		setShowMigrationRoutes,
		setShowDisease,
		setShowArmies,
		setShowNationBorders,
		setShowDistrictBorders,
		setTitleBorderTiers,
		setShowOceanCurrents,
		setShowRivers,
		setShowRiverRegimes,
		setShowSolarSystemAxialTilt,
		setShowSolarSystemBodyNames,
		setShowSolarSystemBodyMarkers,
		setSolarSystemTrailDegrees,
		setShowSolarSystemDaylight,
		setShowSolarSystemEllipticalOrbits,
		setShowSolarSystemTrueScale,
		setShowSolarSystemInclination,
		setShowWindArrows,
		setShowWaterSymbols,
		setShowCaves,
		setDepositsView,
		setShowEruptions,
		setShowHolySites,
		setShowQuakes,
		setShowLandforms,
		setShowTerrainIcons,
		setShowParchment,
		setTradeGoodsView,
		setTradeFlowsView,
		setShowTradeFlows,
		setSolarSystemControlsExpanded,
		setSolarSystemViewActive,
		setTerrainView,
		setUnitSystem,
		setVegetationSubMode,
		setViewMode,
		showContours,
		showCoastlines,
		showDaylight,
		showElevation,
		showLegend,
		showGrid,
		showWeatherBadges,
		showInfrastructure,
		showMigrationRoutes,
		showDisease,
		showArmies,
		showNationBorders,
		showDistrictBorders,
		titleBorderTiers,
		showOceanCurrents,
		showRivers,
		showRiverRegimes,
		showSolarSystemAxialTilt,
		showSolarSystemBodyNames,
		showSolarSystemBodyMarkers,
		solarSystemTrailDegrees,
		showSolarSystemDaylight,
		showSolarSystemEllipticalOrbits,
		showSolarSystemTrueScale,
		showSolarSystemInclination,
		showClouds,
		setShowClouds,
		showWindArrows,
		showWaterSymbols,
		showCaves,
		depositsView,
		showEruptions,
		showHolySites,
		showQuakes,
		showLandforms,
		showTerrainIcons,
		showParchment,
		tradeGoodsView,
		tradeFlowsView,
		showTradeFlows,
		solarSystemControlsExpanded,
		solarSystemViewActive,
		terrainView,
		unitSystem,
		vegetationSubMode,
		viewMode,
	} = useOverlayState({
		initialViewPrefs,
		initialGenerationSession,
		sessionNamespace,
	})
	const populationMode = societyMode
	const [worldTab, setWorldTab] = useState<"planet" | "society">("planet")
	// Full-screen galaxy-scale overlay -- see PortedGalaxyView's own doc.
	// Entered via the primary star's "view galaxy" dice icon or the solar-
	// system view's "back to galaxy" control, exited by opening a system or
	// the galaxy panel's "view Sol system" Earth icon.
	const [galaxyModeActive, setGalaxyModeActive] = useState(
		initialGalaxyModeActive,
	)
	// Once PortedGalaxyView has been mounted, keep it mounted (just hidden)
	// for the rest of this GenesisView's lifetime instead of unmounting it --
	// it owns its own generated galaxy/scene/worker as local state, and
	// unmounting would destroy all of that, forcing a full regeneration the
	// next time galaxy mode is re-entered.
	const [galaxyModeEverActive, setGalaxyModeEverActive] = useState(
		initialGalaxyModeActive,
	)
	useEffect(() => {
		if (galaxyModeActive) setGalaxyModeEverActive(true)
	}, [galaxyModeActive])
	const [generationPanelOpen, setGenerationPanelOpen] = useState(
		initialGenerationSession?.generationPanelOpen ?? true,
	)
	const {
		selectedWikiNationId,
		selectedWikiOrganizationId,
		selectedWikiWarId,
		selectedWikiPerson,
		selectedWikiReligionId,
		selectedWikiCultureId,
		selectedWikiProvince,
		setSelectedWikiNationId,
		setSelectedWikiOrganizationId,
		setSelectedWikiWarId,
		setSelectedWikiPerson,
		setSelectedWikiReligionId,
		setSelectedWikiCultureId,
		setSelectedWikiProvince,
		provinceBack,
		clearWiki,
	} = useWikiSelection()
	const openProvince = useCallback(
		(province: number | null) => {
			setSelectedWikiProvince(province)
			if (province !== null) setGenerationPanelOpen(true)
		},
		[setSelectedWikiProvince],
	)
	const [terrainPlace, setTerrainPlace] = useState<TerrainPlace | null>(null)
	const wikiWorld = useRef(world)
	useEffect(() => {
		if (wikiWorld.current !== world) {
			clearWiki()
			setTerrainPlace(null)
			setHoverInfo(null)
			wikiWorld.current = world
		}
	}, [world, clearWiki])
	const [generationSessionRestored, setGenerationSessionRestored] = useState(
		initialGenerationSession !== null,
	)
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	const handleSetElevation = useCallback(
		(next: boolean) => {
			setShowElevation(next)
			sceneRef.current?.setElevationVisible(next)
			if (!next && isElevationColorMode(colorMode)) {
				setColorMode(DEFAULT_MAP_MODE)
			}
		},
		[colorMode],
	)

	const {
		handleToggleProceduralHistoryPlayback,
		proceduralHistoryPlaying,
		startProceduralJournal,
		recordProceduralJournal,
		stopProceduralHistory,
		journalTransactionsRef,
		journalVersion,
		setProceduralHistoryPlaying,
	} = useProceduralHistory({ workerRef })
	const [earthHistoryPlaying, setEarthHistoryPlaying] = useState(false)
	const play = usePlay({
		workerRef,
		world,
		playing: proceduralHistoryPlaying,
		setPlaying: setProceduralHistoryPlaying,
	})
	// The map click handler outlives renders, so it reads the reign through a ref.
	const playRef = useRef(play)
	playRef.current = play
	const simStartTimeMs = historyYearToTime(world?.population?.startYear ?? 0)
	const [selectedTimeMs, setSelectedTimeMs] = useState(simStartTimeMs)
	useEffect(() => {
		setSelectedTimeMs(simStartTimeMs)
	}, [simStartTimeMs])
	// Earth-imported worlds scrub real Gregorian dates via history's own
	// slider. selectedTimeMs tracks it so Social's population/culture/heritage/
	// religion counts follow the scrubber. historyDaysToYear/historyYearToTime share
	// the same linear year axis, so this is a direct year-for-year mapping, not
	// a rescale.
	const history = useHistoryTimeline({
		world,
		religionMode,
		journalTransactionsRef,
		journalVersion,
	})
	useEffect(() => {
		if (!world?.isEarthImport) return
		setSelectedTimeMs(
			historyYearToTime(DATE.historyTimeMsToYear(history.selectedTimeMs)),
		)
	}, [world?.isEarthImport, history.selectedTimeMs])
	const [earthRealPopulation, setEarthRealPopulation] =
		useState<Eu4PopulationTimelineAsset | null>(null)
	const [earthRealUrbanPopulation, setEarthRealUrbanPopulation] =
		useState<Eu4PopulationTimelineAsset | null>(null)
	const [eu4GhslSettlements, setEu4GhslSettlements] =
		useState<Eu4GhslSettlementAsset | null>(null)
	const [eu4ProvinceSettlements, setEu4ProvinceSettlements] =
		useState<Eu4ProvinceSettlementAsset | null>(null)
	useEffect(() => {
		if (!world?.isEarthImport) {
			setEarthHistoryPlaying(false)
			setEarthRealPopulation(null)
			setEarthRealUrbanPopulation(null)
			setEu4GhslSettlements(null)
			setEu4ProvinceSettlements(null)
			return
		}
		let cancelled = false
		loadEarthRealPopulationEu4()
			.then((asset) => {
				if (!cancelled) setEarthRealPopulation(asset)
			})
			.catch((error) => {
				console.error("Failed to load Earth population asset", error)
				if (!cancelled) setEarthRealPopulation(null)
			})
		loadEarthRealUrbanPopulationEu4()
			.then((asset) => {
				if (!cancelled) setEarthRealUrbanPopulation(asset)
			})
			.catch((error) => {
				console.error("Failed to load Earth urban population asset", error)
				if (!cancelled) setEarthRealUrbanPopulation(null)
			})
		loadEu4GhslSettlements()
			.then((asset) => {
				if (!cancelled) setEu4GhslSettlements(asset)
			})
			.catch((error) => {
				console.error("Failed to load GHSL settlements asset", error)
				if (!cancelled) setEu4GhslSettlements(null)
			})
		loadEu4ProvinceSettlements()
			.then((asset) => {
				if (!cancelled) setEu4ProvinceSettlements(asset)
			})
			.catch((error) => {
				console.error("Failed to load EU4 province settlements asset", error)
				if (!cancelled) setEu4ProvinceSettlements(null)
			})
		return () => {
			cancelled = true
		}
	}, [world?.isEarthImport])
	const displayMonth = historyTimeToMonth(selectedTimeMs)
	const resolvedClimateMonth =
		clockMonthMode === "annual"
			? 0
			: clockCurrent
				? displayMonth
				: clockMonth + 1
	const temperatureMonth = resolvedClimateMonth
	const rainfallMonth = resolvedClimateMonth
	const dtrMonth = resolvedClimateMonth
	const currentMonth = resolvedClimateMonth
	useEffect(() => {
		if (!world?.isEarthImport || history.loading || !earthHistoryPlaying) return
		const timer = window.setInterval(() => {
			history.setSelectedTimeMs((prev) => {
				if (prev >= history.maxTimeMs) {
					setEarthHistoryPlaying(false)
					return prev
				}
				const next = Math.min(prev + 365 * 86_400_000, history.maxTimeMs)
				if (next >= history.maxTimeMs) setEarthHistoryPlaying(false)
				return next
			})
		}, 1000)
		return () => window.clearInterval(timer)
	}, [
		history.loading,
		history.maxTimeMs,
		history.setSelectedTimeMs,
		earthHistoryPlaying,
		world?.isEarthImport,
	])
	useEffect(() => {
		if (history.selectedTimeMs >= history.maxTimeMs) {
			setEarthHistoryPlaying(false)
		}
	}, [history.maxTimeMs, history.selectedTimeMs])

	const historyFrame = history.query?.frame ?? null
	const historyCultureColorById = history.cultureColorById
	const historyReligionColorById = history.religionColorById

	// Hover & measurement
	const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null)
	const [eu4HoverFillGeometry, setEu4HoverFillGeometry] =
		useState<Eu4ProvinceFillGeometry | null>(null)
	const [measureStart, setMeasureStart] = useState<number | null>(null)
	const [measureEnd, setMeasureEnd] = useState<number | null>(null)
	const [measureLabelPos, setMeasureLabelPos] = useState<
		[number, number] | null
	>(null)
	const measureRef = useRef<{ start: number | null; end: number | null }>({
		start: null,
		end: null,
	})

	// Measure state
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	const setMeasureMode = useCallback((mode: MeasureMode) => {
		measureRef.current = { start: null, end: null }
		setMeasureStart(null)
		setMeasureEnd(null)
		setMeasureLabelPos(null)
		sceneRef.current?.setMeasureLine(null, null)
		pathfindingRef.current = { start: null, end: null }
		setPathfindingResult(null)
		sceneRef.current?.setPathfindingOverlay(null, null, null)
		setMeasureModeState(mode)
	}, [])
	const [pathfindingResult, setPathfindingResult] = useState<{
		distanceKm: number
		landKm: number
		seaKm: number
		travelDays: number
	} | null>(null)
	const pathfindingRef = useRef<{ start: number | null; end: number | null }>({
		start: null,
		end: null,
	})

	// Planet params
	const [numPoints, setNumPoints] = useState<number>(
		DEFAULT_WORLD_PARAMS.numPoints,
	)
	const jitter = DEFAULT_WORLD_PARAMS.jitter
	const numPlates = DEFAULT_WORLD_PARAMS.numPlates
	const roughness = DEFAULT_WORLD_PARAMS.roughness
	const {
		continentSizeVariety,
		daysPerYear,
		displayMoons,
		eccentricity,
		effectiveDaysPerYear,
		mainWorldMode,
		galaxyOrigin,
		glacialErosion,
		hoursPerDay,
		hydraulicErosion,
		landCoverage,
		landDistribution,
		mainWorldSystemBody,
		maxElevation,
		namesEnabled,
		obliquity,
		orbitalDistanceAU,
		perihelion,
		planetRadiusKm,
		pressure,
		seed,
		ridgeSharpening,
		seaLevel,
		setAxialTiltDirection,
		setContinentSizeVariety,
		setEccentricity,
		setMainWorldMode,
		setHoursPerDay,
		setLandCoverage,
		setLandDistribution,
		setObliquity,
		setOrbitalDistanceAU,
		setPerihelion,
		setPlanetRadiusKm,
		setPressure,
		setSeed,
		resetMainWorldToEarth,
		setSeaLevel,
		setSolarSystem,
		setSpectralClass,
		setTectonicType,
		setStarSubtype,
		setStarAgeGyr,
		starAgeGyr,
		setSubstellarLon,
		setTideLock,
		setTargetTechLevel,
		targetTechLevel,
		setters,
		skipNextGeneratedSystemBodiesSyncRef,
		smoothing,
		solarSystem,
		spectralClass,
		starName,
		starSubtype,
		substellarLon,
		systemBodies,
		systemBodiesRef,
		terrainWarp,
		thermalErosion,
		tidallyLocked,
		tideLock,
		hostStar,
		updateMainWorldBody,
	} = useSolarSystemBodies({ initialGenerationSession, sessionNamespace })
	const scaledClockHour = scaleClockDialHourToDayLength(clockHour, hoursPerDay)

	// --- Three.js scene lifecycle ---
	useEffect(() => {
		const canvas = canvasRef.current
		if (!canvas) return
		const genesisScene = createGenesisScene(canvas)
		sceneRef.current = genesisScene
		genesisScene.setHoverHandler((info) => {
			setHoverInfo(
				info
					? {
							region: info.region,
							longitude: info.longitude,
							latitude: info.latitude,
							x: info.clientX,
							y: info.clientY,
						}
					: null,
			)
		})
		const onResize = () => genesisScene.resize()
		window.addEventListener("resize", onResize)
		const ro = new ResizeObserver(() => genesisScene.resize())
		ro.observe(canvas)
		return () => {
			window.removeEventListener("resize", onResize)
			ro.disconnect()
			terminateGenerationWorker(workerRef.current)
			workerRef.current = null
			genesisScene.setHoverHandler(null)
			genesisScene.dispose()
			sceneRef.current = null
		}
	}, [])

	// --- Scene sync effects ---
	useEffect(() => {
		sceneRef.current?.setAtmospherePressure(world?.params.pressure ?? pressure)
	}, [world, pressure])
	useEffect(() => {
		sceneRef.current?.setClouds({
			world,
			month: currentMonth,
			visible: showClouds,
		})
	}, [world, currentMonth, showClouds])
	useEffect(() => {
		if (!world) {
			setHoverInfo(null)
			return
		}
		setGenerationTimings(world.timings ?? null)
	}, [world])
	// --- Color mode guard ---
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		if (!world) return
		const normalizedColorMode = normalizeGeographyColorMode({
			colorMode,
			hasHazards: !!world?.hazards,
			hasCycloneRisk: !!world?.cycloneRisk,
			hasTornadoRisk: !!world?.tornadoRisk,
			hasTidalRange: !!world?.tidalRange,
			hasRock: !!world?.rock,
			hasGroundwater: !!world?.groundwater,
			hasShore: !!world?.shore,
			hasKarst: !!world?.karst,
			hasDeposits: !!world?.deposits,
		})
		if (normalizedColorMode !== colorMode) {
			setColorMode(normalizedColorMode)
		}
	}, [
		colorMode,
		world?.hazards,
		world?.rock,
		world?.groundwater,
		world?.volcanism,
		world?.isEarthImport,
		world,
	])

	// --- Nation mode guard ---
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters and the scene/worker refs arrive as hook parameters here, so Biome cannot see their useState/useRef origin; adding them would change effect timing.
	useEffect(() => {
		if (!world) return
		const normalizedNationMode = normalizeNationMapMode(
			nationMode,
			!!world.isEarthImport,
		)
		if (normalizedNationMode !== nationMode) setNationMode(normalizedNationMode)
	}, [nationMode, world?.isEarthImport, world])

	const displayFrame =
		world && !world.isEarthImport && world.population ? historyFrame : null
	const displayRoutes = displayFrame?.routes
	const displayRural = displayFrame?.provincePopulation
	const displayUrban = displayFrame?.provincePopulationUrban
	const displayMarkets = displayFrame?.markets
	const displayDevelopment = displayFrame?.provinceDevelopment
	const displayTechLevel = displayFrame?.provinceTechLevel
	const proceduralDisplayWorld = useMemo(() => {
		if (
			!world?.population ||
			!displayRoutes ||
			!displayRural ||
			!displayUrban ||
			!displayDevelopment ||
			!displayTechLevel
		)
			return null
		const population = new Float32Array(displayRural.length)
		let totalPopulation = 0
		for (let province = 0; province < population.length; province++) {
			population[province] = displayRural[province] + displayUrban[province]
			totalPopulation += population[province]
		}
		return {
			...world,
			population: { ...world.population, population, totalPopulation },
			...ROAD_DISPLAY.of({
				world,
				routes: displayRoutes,
				urbanPopulation: displayUrban,
				visible: showInfrastructure,
			}),
			urbanPopulation: displayUrban,
			...(displayMarkets ? { markets: displayMarkets } : {}),
			development: displayDevelopment,
			techLevel: displayTechLevel,
		}
	}, [
		world,
		displayRoutes,
		displayRural,
		displayUrban,
		displayMarkets,
		displayDevelopment,
		displayTechLevel,
		showInfrastructure,
	])
	const worldForDisplay = useMemo(() => {
		const displayWorld = world
		if (!displayWorld) return null
		if (proceduralDisplayWorld) return proceduralDisplayWorld
		const displayProvinces = attachEarthProvinceAreas({
			provinces: displayWorld.provinces,
			asset: earthRealPopulation,
		})
		const realPopulationSlice =
			displayWorld.isEarthImport && earthRealPopulation
				? buildRealPopulationSlice({
						asset: earthRealPopulation,
						provinces: displayProvinces,
						syntheticPopulation: displayWorld.population?.population,
						selectedDays: DATE.timeMsToDays(history.selectedTimeMs),
					})
				: null
		const realUrbanPopulationSlice =
			displayWorld.isEarthImport && earthRealUrbanPopulation
				? buildRealUrbanPopulationSlice({
						asset: earthRealUrbanPopulation,
						provinces: displayProvinces,
						selectedDays: DATE.timeMsToDays(history.selectedTimeMs),
					})
				: null
		const realSettlementSlice =
			displayWorld.isEarthImport &&
			eu4GhslSettlements &&
			eu4ProvinceSettlements &&
			displayProvinces.realIds
				? (() => {
						const nationCapitalProvinceIndices = new Set(
							history.query?.renderInputs.seeds ?? [],
						)
						const population = buildGhslSettlementPopulationSlice(
							eu4GhslSettlements,
							DATE.timeMsToDays(history.selectedTimeMs),
						)
						if (!population) return null
						const provinceCount = displayProvinces.count
						const names = new Array<string | null>(provinceCount).fill(null)
						const pops = new Float32Array(provinceCount)
						const lons = new Float32Array(provinceCount)
						const lats = new Float32Array(provinceCount)
						const sourceIndex = new Int32Array(provinceCount).fill(-1)
						const realIds = displayProvinces.realIds!
						for (let compactIdx = 0; compactIdx < provinceCount; compactIdx++) {
							const settlement =
								eu4ProvinceSettlements.settlements[String(realIds[compactIdx])]
							if (!settlement) continue
							const name = resolveEu4ProvinceSettlementName({
								settlement,
								selectedDays: DATE.timeMsToDays(history.selectedTimeMs),
							})
							const anchorIndex = resolveEu4ProvinceSettlementCarrier({
								settlement,
								selectedDays: DATE.timeMsToDays(history.selectedTimeMs),
							})
							const populationIndex =
								resolveEu4ProvinceSettlementPopulationCarrier({
									settlement,
									selectedDays: DATE.timeMsToDays(history.selectedTimeMs),
									population,
								})
							const hasPopulation =
								populationIndex !== null && population[populationIndex] > 0
							const isCity = resolveEu4ProvinceSettlementIsCity({
								settlement,
								selectedDays: DATE.timeMsToDays(history.selectedTimeMs),
							})
							const isNationCapital =
								nationCapitalProvinceIndices.has(compactIdx)
							if (!name || (!hasPopulation && !(isNationCapital && isCity)))
								continue
							names[compactIdx] = name
							if (anchorIndex === null) {
								lons[compactIdx] = settlement.longitude
								lats[compactIdx] = settlement.latitude
							} else {
								lons[compactIdx] = eu4GhslSettlements.lons[anchorIndex]
								lats[compactIdx] = eu4GhslSettlements.lats[anchorIndex]
							}
							if (populationIndex !== null)
								pops[compactIdx] = population[populationIndex]
							sourceIndex[compactIdx] = compactIdx
						}
						return { names, population: pops, lons, lats, sourceIndex }
					})()
				: null
		return realPopulationSlice ||
			realUrbanPopulationSlice ||
			realSettlementSlice ||
			displayProvinces !== displayWorld.provinces
			? {
					...displayWorld,
					provinces: displayProvinces,
					...(realPopulationSlice
						? { realPopulation: realPopulationSlice }
						: {}),
					...(realUrbanPopulationSlice
						? { realUrbanPopulation: realUrbanPopulationSlice }
						: {}),
					...(realSettlementSlice
						? { realSettlement: realSettlementSlice }
						: {}),
				}
			: displayWorld
	}, [
		world,
		earthRealPopulation,
		earthRealUrbanPopulation,
		eu4GhslSettlements,
		eu4ProvinceSettlements,
		history.selectedTimeMs,
		history.query,
		proceduralDisplayWorld,
	])
	useEffect(() => {
		let cancelled = false
		if (!worldForDisplay?.isEarthImport) {
			setEu4HoverFillGeometry(null)
			return () => {
				cancelled = true
			}
		}
		DATA_SOURCE.loadEu4ProvinceFillGeometry()
			.then((geometry) => {
				if (!cancelled) setEu4HoverFillGeometry(geometry)
			})
			.catch((err) => {
				console.error("Failed to load EU4 province fill geometry:", err)
			})
		return () => {
			cancelled = true
		}
	}, [worldForDisplay?.isEarthImport])
	const availablePopulationModes = useMemo(
		() => getAvailablePopulationModes(worldForDisplay),
		[worldForDisplay],
	)
	const timezoneAvailable = TIMEZONE.isAvailable(worldForDisplay)
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters arrive as hook parameters here, so Biome cannot see their useState origin.
	useEffect(() => {
		if (!worldForDisplay || history.loading) return
		if (colorMode === "timezone" && !timezoneAvailable) setColorMode("nations")
	}, [worldForDisplay, history.loading, colorMode, timezoneAvailable])
	// biome-ignore lint/correctness/useExhaustiveDependencies: state setters arrive as hook parameters here, so Biome cannot see their useState origin.
	useEffect(() => {
		if (!worldForDisplay || history.loading) return
		if (
			isPopulationSocietyMode(societyMode) &&
			!availablePopulationModes.includes(societyMode)
		)
			setSocietyMode("density")
	}, [worldForDisplay, history.loading, societyMode, availablePopulationModes])
	const historyFormatLabel = useCallback(
		(timeValue: number) => history.formatLabel(timeValue),
		[history.formatLabel],
	)
	const drawerWorldPopulation = useMemo(() => {
		if (
			getBaseMapMode(colorMode) === "population" &&
			dataVariant === "observed" &&
			worldForDisplay?.realPopulation
		) {
			return worldForDisplay.realPopulation.totalPopulation
		}
		// worldForDisplay.realPopulation is real, per-real-date data (built from
		// earthRealPopulation/earthRealUrbanPopulation via
		// history.selectedDays), so prefer it outright for Earth import
		// rather than only when the map's own colorMode happens to be on the
		// population overlay -- otherwise this pins to the static
		// generation-time total regardless of the real-history slider.
		if (worldForDisplay?.isEarthImport && worldForDisplay?.realPopulation) {
			return worldForDisplay.realPopulation.totalPopulation
		}
		return worldForDisplay?.population?.totalPopulation ?? null
	}, [
		colorMode,
		dataVariant,
		worldForDisplay?.isEarthImport,
		worldForDisplay?.realPopulation,
		worldForDisplay?.population?.totalPopulation,
	])

	const historySocialCounts = useMemo(() => {
		if (!history.query) return null
		const frame = history.query.frame
		return {
			cultureCount: frame.cultures.length,
			religionCount: frame.religions.length,
			activeWarCount: frame.wars.length,
			marketCount: FRAME.marketCount(frame),
		}
	}, [history.query])

	// --- Hover computations ---
	const {
		getCultureName,
		getHeritageName,
		getDynastyName,
		getGlobeCameraDir,
		getReligionName,
		getLandmarkName,
		getLeaderName,
		getOrganizationName,
		getProvinceColor,
		getProvinceName,
		getRiverName,
		hoverBiome,
		hoverClimateDisplay,
		hoverCloudCover,
		hoverCoordinates,
		hoverDtr,
		hoverDtrDiff,
		hoverElevationKm,
		hoverHazards,
		hoverHotspot,
		hoverHumidity,
		hoverHumidityDiff,
		hoverIceSummary,
		hoverLandmark,
		hoverMisery,
		hoverOccupation,
		hoverOceanCurrents,
		hoverRainfall,
		hoverRainfallDiff,
		hoverRealDtr,
		hoverRealCloudCover,
		hoverRealHumidity,
		hoverRealRainfall,
		hoverRealTemperature,
		hoverRiver,
		hoverTemperatureDelta,
		hoverTemperatureDiff,
		hoverTerrainFeature,
		hoverTimezone,
		hoverTopography,
		hoverWindDir,
		hoverWindMonthly,
		hoverWindSpeed,
		projectToScreen,
		sampledCultureLabelsArray,
		sampledDynastyLabelsArray,
		sampledHeritageLabelsArray,
		sampledReligionLabelsArray,
		sampledNationLabelsArray,
		sampledSettlementLabelsArray,
		windVectors,
		hoverProvince,
	} = useWorldDisplayData({
		sceneRef,
		world,
		worldForDisplay,
		hoverInfo,
		eu4HoverFillGeometry,
		colorMode,
		dataVariant,
		showWindArrows,
		resolvedClimateMonth,
		temperatureMonth,
		rainfallMonth,
		dtrMonth,
	})

	// A single Model/Observed/Diff radio drives every observed-vs-model
	// overlay (color mode variants, wind, ocean currents) instead of each
	// having its own toggle.
	const showRealWind = dataVariant === "observed"
	const showRealOceanCurrents = dataVariant === "observed"

	const windStats = useMemo(() => {
		if (!world?.climate) return null
		if (windStatsCacheRef.current.world !== world) {
			windStatsCacheRef.current = { world, values: new Map() }
		}
		const source = showRealWind ? "observed" : "generated"
		const cached = windStatsCacheRef.current.values.get(source)
		if (cached) return cached
		const vectors = showRealWind
			? WIND.observedWindVectorsForMonth({
					observedWind: world.observedWind,
					numRegions: world.mesh.numRegions,
				})
			: world.wind
		const speeds = vectors.windSpeed
		let sum = 0
		let max = 0
		for (let i = 0; i < speeds.length; i++) {
			const s = speeds[i]
			sum += s
			if (s > max) max = s
		}
		const stats = { avg: speeds.length > 0 ? sum / speeds.length : 0, max }
		windStatsCacheRef.current.values.set(source, stats)
		return stats
	}, [world, showRealWind])

	const weatherSelection = useRef<WeatherClockSelection | null>(null)
	const weatherClock = useMemo(() => {
		if (!world) {
			weatherSelection.current = null
			return null
		}
		const selection = WEATHER_CLOCK.select({
			params: world.params,
			elapsedYears: history.selectedTimeMs / STATE_CLOCK.yearMs,
			current: clockCurrent,
			manual: {
				year: Math.floor(history.selectedTimeMs / STATE_CLOCK.yearMs),
				month: clockMonth,
				day: clockDay,
				dialHour: clockHour,
			},
			previous: weatherSelection.current,
		})
		weatherSelection.current = selection
		return selection.instant
	}, [
		world,
		history.selectedTimeMs,
		clockCurrent,
		clockMonth,
		clockDay,
		clockHour,
	])

	useEffect(() => {
		if (!clockCurrent || !weatherClock) return
		const month = Math.floor(weatherClock.phase * 12)
		const rotations =
			(weatherClock.seconds -
				weatherClock.year * weatherClock.yearSeconds -
				(month * weatherClock.yearSeconds) / 12) /
			weatherClock.rotationSeconds
		setClockMonth(month)
		setClockDay(Math.floor(rotations))
		setClockHour((rotations % 1) * 24)
	}, [clockCurrent, weatherClock, setClockMonth, setClockDay, setClockHour])

	const weatherInstant =
		clockMonthMode === "annual" && !clockCurrent ? null : weatherClock
	const weatherRepresentatives = useMemo(
		() =>
			PROVINCE_SELECTION.representatives({
				world,
				geometry: eu4HoverFillGeometry,
			}),
		[world, eu4HoverFillGeometry],
	)

	const weatherFieldInstant = useMemo(() => {
		if (!showWeatherBadges || !world || !weatherClock) return null
		if (weatherInstant) return weatherInstant
		return WEATHER_CLOCK.resolve({
			params: world.params,
			elapsedYears: 0,
			manual: {
				year: weatherClock.year,
				month: 0,
				day: 0,
				dialHour: clockHour,
			},
		})
	}, [showWeatherBadges, world, weatherClock, weatherInstant, clockHour])
	const weatherMapMode = WEATHER_MAP_DISPLAY.mode(colorMode)
	useEffect(() => {
		if (weatherMapMode && !clockCurrent && clockMonthMode === "annual")
			setClockMonthMode("monthly")
	}, [weatherMapMode, clockCurrent, clockMonthMode, setClockMonthMode])
	const weatherMapQuery = useMemo(
		() =>
			weatherMapMode && weatherClock
				? { mode: weatherMapMode, instant: weatherClock }
				: null,
		[weatherMapMode, weatherClock],
	)
	const localWeather = useLocalWeather({
		mapQuery: weatherMapQuery,
		world,
		instant: weatherInstant,
		selectedProvince: selectedWikiProvince,
		fieldInstant: weatherFieldInstant,
		representatives: weatherRepresentatives,
	})
	const weatherField = localWeather.field
	const hoveredWaveHeightM =
		hoverInfo && localWeather.map
			? localWeather.map.heightM[hoverInfo.region]
			: Number.NaN
	const hoverWaveHeightM = Number.isFinite(hoveredWaveHeightM)
		? hoveredWaveHeightM
		: null
	const weatherBadges = useMemo(
		() =>
			weatherField
				? WEATHER_DISPLAY.badges({ cells: weatherField, unitSystem })
				: null,
		[weatherField, unitSystem],
	)
	const selectWeatherDate = useCallback(() => {
		setClockMonthMode("monthly")
	}, [setClockMonthMode])

	const weatherDateLabel = weatherClock
		? clockCurrent
			? historyFormatLabel(history.selectedTimeMs)
			: `${DATE.formatEu4Year(weatherClock.year + DATE.earthHistoryStartYear)} · Month ${Math.floor(weatherClock.phase * 12) + 1} · Day ${Math.floor((((weatherClock.phase * 12) % 1) * weatherClock.yearSeconds) / 12 / weatherClock.rotationSeconds) + 1}`
		: ""
	const worldParams = world?.params ?? null
	const weatherMoons = useMemo(
		() =>
			worldParams
				? TIDAL_CONTRIBUTORS.prepare({
						moons: worldParams.moons,
						params: worldParams,
					}).moons
				: [],
		[worldParams],
	)
	const weatherProps: WeatherSummaryProps = {
		xyz: localWeather.xyz,
		snapshot: localWeather.selected,
		outlook: localWeather.outlook,
		moons: weatherMoons,
		params: worldParams,
		unitSystem,
		dateLabel: weatherDateLabel,
		loading: localWeather.loading,
		error: localWeather.error,
		annual: weatherInstant === null,
		onSelectDate: selectWeatherDate,
	}

	// The scene rebuilds borders and labels whenever its world object changes, and
	// worldForDisplay gets a new identity for every history frame, so the scene
	// sees it throttled. A new generated world commits immediately.
	const sceneWorld = useThrottledValue({
		value: worldForDisplay,
		intervalMs: SCENE_REBUILD_THROTTLE_MS,
		resetKey: world,
	})

	// Resolves the per-org category schema (organization-categories.ts) into
	// a ready-to-use categorizer + color lookup for one folded state --
	// shared by resolveOrgProvinceColor below (the base region-color fill)
	// and the occupationOverlay memo's stripe pass (computeOrgStripeOverlay),
	// so both always agree on which province belongs to which category. Only
	// built once per (state, org) rather than once per region/call site --
	// see OrgCategorySchema's doc comment for why that matters. Returns null
	// for an org with no registered schema (organization-categories.ts's
	// ORG_CATEGORY_SCHEMAS) -- callers fall back to plain solid-member-color/
	// white-elsewhere coloring with no stripe in that case.
	const tradeFlowsShown =
		showTradeFlows &&
		isEconomyMapMode({ colorMode, societyMode }) &&
		hasMarketData(worldForDisplay)
	const {
		buildOrgCategorizer,
		cultureBlendOverlay,
		historyHoverOverride,
		historySceneLabelPartitions,
		historySceneNationOverride,
		lakeSeasonOverlay,
		nationFillColorForRawId,
		occupationOverlay,
		occupationStripeColorForRawId,
		organizationHighlightSpec,
		regionColors,
	} = useMapColoring({
		weatherMap: localWeather.map,
		tradeFlowsShown,
		hoverProvince,
		worldForDisplay,
		history,
		historyFrame,
		historyCultureColorById,
		historyReligionColorById,
		colorMode,
		nationMode,
		societyMode,
		religionMode,
		depositsView,
		tradeGoodsView,
		viewMode,
		showElevation,
		selectedWikiOrganizationId,
		windVectors,
		temperatureMonth,
		rainfallMonth,
		dtrMonth,
		currentMonth,
	})
	const mapLegend = useMapLegend({
		visible: showLegend && !solarSystemViewActive,
		world: worldForDisplay,
		frame: historyFrame,
		colorMode,
		nationMode,
		societyMode,
		religionMode,
		depositsView,
		tradeGoodsView,
		tradeFlowsShown,
		cultureColors: historyCultureColorById,
		religionColors: historyReligionColorById,
		selectedOrganization: selectedWikiOrganizationId
			? (history.organizationReference?.get(selectedWikiOrganizationId) ?? null)
			: null,
		windVectors,
		parchment: showParchment,
		month: currentMonth,
		unitSystem,
		provinceName: getProvinceName,
	})

	useEffect(() => {
		const scene = sceneRef.current
		if (!scene) return
		if (!sceneWorld) {
			scene.updateWorld(null)
			scene.setOccupationOverlay(null)
			lastWorldRef.current = null
			return
		}
		scene.setDisplayColors(colorMode, regionColors)
		scene.setNationFillColorForRawId(nationFillColorForRawId)
		scene.setNationOccupationStripeColorForRawId(occupationStripeColorForRawId)
		if (lastWorldRef.current !== sceneWorld) {
			scene.updateWorld(sceneWorld)
			lastWorldRef.current = sceneWorld
		}
		scene.setOccupationOverlay(
			selectedWikiOrganizationId === "HRE" ||
				(colorMode === "nations" &&
					(nationMode === "borders" ||
						nationMode === "borderShadow" ||
						isTitlesNationMode(nationMode)))
				? occupationOverlay
				: getBaseMapMode(colorMode) === "population" &&
						["culture", "religion"].includes(populationMode)
					? cultureBlendOverlay
					: colorMode === "topography"
						? lakeSeasonOverlay
						: null,
		)
		// Border LINES and nation LABELS are traced/placed from
		// world.nations.assignment/seeds independently of the fill colors
		// above -- swap them the same way for Earth-imported worlds so
		// "Nations > Borders" and nation labels actually follow the scrubbed
		// date and show real EU4 names instead of the static generation-time
		// assignment and procedural names.
		scene.setEarthHistoryNationOverride(historySceneNationOverride)
		scene.setOrganizationHighlight(organizationHighlightSpec)
		// Culture/religion LABELS are also placed from a different id space
		// than the procedural world.cultures/world.heritages -- see
		// earthHistoryLabelPartitions's doc comment in
		// create-genesis-scene.ts.
		scene.setEarthHistoryLabelPartitions(historySceneLabelPartitions)
	}, [
		colorMode,
		nationMode,
		populationMode,
		occupationOverlay,
		lakeSeasonOverlay,
		regionColors,
		nationFillColorForRawId,
		occupationStripeColorForRawId,
		sceneWorld,
		historySceneNationOverride,
		historySceneLabelPartitions,
		organizationHighlightSpec,
		selectedWikiOrganizationId,
		cultureBlendOverlay,
	])

	const windGrid = useMemo(() => {
		if (!windVectors || !world) return null
		return WIND.computeWindGrid({
			mesh: world.mesh,
			windU: windVectors.windU,
			windV: windVectors.windV,
			windSpeed: windVectors.windSpeed,
		})
	}, [windVectors, world])

	const oceanCurrentGrid = useMemo(() => {
		if (!world || !showOceanCurrents) return null
		if (showRealOceanCurrents) {
			return OCEAN_CURRENTS.observedOceanCurrentGridForMonth({
				mesh: world.mesh,
				isLand: world.isLand,
				observedCurrent: world.observedCurrent,
				month: currentMonth > 0 ? currentMonth - 1 : undefined,
			})
		}
		if (!world.oceanCurrents) return null
		return OCEAN_CURRENTS.buildOceanCurrentGrid({
			mesh: world.mesh,
			isLand: world.isLand,
			oceanCurrents: world.oceanCurrents,
			month: currentMonth,
		})
	}, [world, showOceanCurrents, showRealOceanCurrents, currentMonth])

	const windMapArrows = useMemo(
		() =>
			colorMode === "wind" && windGrid ? buildWindArrowData(windGrid) : null,
		[colorMode, windGrid],
	)

	useEffect(() => {
		sceneRef.current?.setWindArrows(windMapArrows)
	}, [windMapArrows])

	const waterSymbolData = useMemo(
		() =>
			showWaterSymbols &&
			(colorMode === "waterTable" || colorMode === "wetlands") &&
			world?.groundwater &&
			world.isLand
				? buildWaterSymbolData({
						r_xyz: world.mesh.r_xyz,
						spring: world.groundwater.spring,
						oasis: world.groundwater.oasis,
						isLand: world.isLand,
					})
				: null,
		[showWaterSymbols, colorMode, world],
	)

	useEffect(() => {
		sceneRef.current?.setWaterSymbols(waterSymbolData)
	}, [waterSymbolData])

	const siteSymbolData = useMemo(() => {
		if (showCaves && colorMode === "karst" && world?.caveSites)
			return buildCaveSymbolData(world.caveSites)
		return null
	}, [showCaves, colorMode, world])

	useEffect(() => {
		sceneRef.current?.setSiteSymbols(siteSymbolData)
	}, [siteSymbolData])

	const observedTerrain =
		dataVariant === "observed" ||
		!getAvailableVariants(colorMode).includes("observed")
	const terrainIconSource = useMemo(
		() =>
			world
				? TERRAIN_ICONS.source({
						world,
						observed: observedTerrain,
						riverStrands: world.landformSites
							? strandsOf({
									rivers: { ...world.rivers, byRegime: false },
									world,
								})
							: [],
					})
				: null,
		[world, observedTerrain],
	)

	useEffect(() => {
		sceneRef.current?.setTerrainIcons({
			source: terrainIconSource,
			visible: showTerrainIcons,
		})
	}, [terrainIconSource, showTerrainIcons])

	useEffect(() => {
		sceneRef.current?.setParchmentVisible(showParchment)
	}, [showParchment])

	const armiesShown = showArmies && !!world && !world.isEarthImport
	const campaignGeometry = useMemo(
		() =>
			armiesShown && world
				? CAMPAIGN.geometry({
						world,
						planetRadiusKm: world.params.planetRadiusKm,
					})
				: null,
		[armiesShown, world],
	)
	const armyOverlayData = useMemo(() => {
		if (!campaignGeometry || !history.state || !history.query) return null
		const frame = history.query.frame
		return {
			...CAMPAIGN.at({
				wars: history.state.record.events.wars,
				raids: history.state.record.events.raids,
				frame,
				timeMs: history.selectedTimeMs,
				geometry: campaignGeometry,
			}),
			colors: new Map(
				[...frame.nations].map(([id, nation]) => [id, nation.color]),
			),
		}
	}, [campaignGeometry, history.state, history.query, history.selectedTimeMs])

	useEffect(() => {
		sceneRef.current?.setArmies(armyOverlayData)
	}, [armyOverlayData])
	// Towns are drawn only on parchment, and Earth's real ones take no history.
	const warDamage = useMemo(() => {
		if (!showParchment || world?.isEarthImport || !history.state)
			return new Map()
		const { wars, raids } = history.state.record.events
		return WAR_DAMAGE.at({ wars, raids, timeMs: history.selectedTimeMs })
	}, [
		showParchment,
		world?.isEarthImport,
		history.state,
		history.selectedTimeMs,
	])

	useEffect(() => {
		sceneRef.current?.setWarDamage(warDamage)
	}, [warDamage])
	const historyStepMs = armiesShown
		? uiArmyMarkers.stepDays * STATE_CLOCK.dayMs
		: STATE_CLOCK.yearMs

	const pointBadges = useMemo(() => {
		if (!world) return null
		const hazardBadges =
			colorMode === "volcanic" && showEruptions
				? buildVolcanoBadges({
						eruptions: world.volcanism.eruptions,
						r_xyz: world.mesh.r_xyz,
						startYear: world.population?.startYear,
					})
				: colorMode === "earthquake" && showQuakes
					? buildQuakeBadges({
							quakes: world.seismicity.quakes,
							r_xyz: world.mesh.r_xyz,
							startYear: world.population?.startYear,
						})
					: null
		const landformBadges =
			showLandforms && world.landformSites && terrainViewOf(colorMode)
				? buildLandformBadges({
						sites: world.landformSites,
						r_xyz: world.mesh.r_xyz,
					})
				: null
		if (!showHolySites && !landformBadges) return hazardBadges
		return [
			...(hazardBadges ?? []),
			...(landformBadges ?? []),
			...(showHolySites
				? HOLY_SITE_DISPLAY.badges({ world, getReligionName })
				: []),
		]
	}, [
		colorMode,
		world,
		showEruptions,
		showQuakes,
		showLandforms,
		showHolySites,
		getReligionName,
	])

	useEffect(() => {
		sceneRef.current?.setRivers(
			showRivers && world?.rivers
				? { ...world.rivers, byRegime: showRiverRegimes }
				: null,
		)
	}, [world, showRivers, showRiverRegimes])
	useEffect(() => {
		sceneRef.current?.setRiversVisible(showRivers)
	}, [showRivers])

	// --- Sun & lighting ---
	useEffect(() => {
		const scene = sceneRef.current
		if (!scene) return
		scene.setFullAmbient(!showDaylight)
		scene.setSolarTerminatorUseMeridiem(clockUseMeridiem)
		scene.setSolarTerminatorVisible(showDaylight)
		if (weatherClock && (clockCurrent || clockMonthMode !== "annual")) {
			scene.setSunDirection(
				...weatherClock.sun,
				(weatherClock.solarDaySeconds ?? weatherClock.rotationSeconds) / 3600,
			)
		} else if (tidallyLocked) {
			const selectedMonth = clockMonthMode === "annual" ? 5 : clockMonth
			const monthlyLibration = CLIMATEV2_LOCKED_ORBIT.computeMonthlyLibration({
				eccentricity,
				perihelion,
			})
			const monthlyDeclination =
				CLIMATEV2_LOCKED_ORBIT.computeMonthlyLockedDeclination({
					obliquity,
					eccentricity,
					perihelion,
				})
			const [sx, sy, sz] =
				CLIMATEV2_LOCKED_ORBIT.getSubstellarDirWithOffsetAndDeclination({
					substellarLon,
					lonOffsetRad: monthlyLibration[selectedMonth] ?? 0,
					declinationRad: monthlyDeclination[selectedMonth] ?? 0,
				})
			scene.setSunDirection(sx, sy, sz, hoursPerDay)
		} else {
			const lightingMonth =
				clockMonthMode === "annual"
					? 0
					: clockMonth + 1 + clockDay / (effectiveDaysPerYear / 12)
			scene.setSunPosition(
				lightingMonth,
				obliquity,
				scaledClockHour,
				hoursPerDay,
			)
		}
	}, [
		weatherClock,
		clockCurrent,
		showDaylight,
		clockUseMeridiem,
		clockMonthMode,
		clockMonth,
		clockDay,
		effectiveDaysPerYear,
		scaledClockHour,
		obliquity,
		eccentricity,
		perihelion,
		hoursPerDay,
		tidallyLocked,
		substellarLon,
	])

	// --- Measure click handler ---
	useEffect(() => {
		if (!sceneRef.current) return
		sceneRef.current.setClickHandler((info) => {
			if (
				!canHandlePlanetClick(measureMode, {
					hasWorld: !!worldForDisplay,
					hasProvinces: !!worldForDisplay?.provinces,
				})
			) {
				return
			}

			// Pathfinding mode
			if (measureMode === "pathfinding") {
				const p = pathfindingRef.current
				if (p.start === null || p.end !== null) {
					p.start = info.region
					p.end = null
					setPathfindingResult(null)
					const r_xyz = worldForDisplay?.mesh?.r_xyz
					const startXYZ: [number, number, number] | null = r_xyz
						? [
								r_xyz[info.region * 3],
								r_xyz[info.region * 3 + 1],
								r_xyz[info.region * 3 + 2],
							]
						: null
					sceneRef.current?.setPathfindingOverlay(null, startXYZ, null)
				} else {
					p.end = info.region
					// Send pathfinding request to worker
					if (workerRef.current) {
						workerRef.current.postMessage({
							type: "pathfind",
							startRegion: p.start,
							endRegion: info.region,
							allowLand: pathfindingLand,
							allowSea: pathfindingSea,
							network: worldForDisplay?.network ?? null,
						})
					}
				}
				return
			}

			if (measureMode === "off") {
				const province = PROVINCE_SELECTION.resolve({
					world: worldForDisplay,
					geometry: eu4HoverFillGeometry,
					region: info.region,
					longitude: info.longitude,
					latitude: info.latitude,
				})
				const compact =
					province === null
						? null
						: PROVINCE_WIKI.frameIndex({
								world: worldForDisplay,
								history,
								province,
							})
				const owner =
					compact === null
						? null
						: (history.query?.frame.provinceNation[compact] ?? null)
				const religion =
					compact === null || !worldForDisplay?.religionTypes
						? null
						: (history.query?.frame.provinceReligion[compact] ?? null)
				const culture =
					compact === null || !worldForDisplay?.cultureTraditions
						? null
						: (history.query?.frame.provinceCulture[compact] ?? null)
				if (playRef.current.open) {
					if (province !== null) playRef.current.select(province)
					return
				}
				const target = PROVINCE_SELECTION.clickTarget({
					province,
					owner,
					religion,
					culture,
					colorMode,
					societyMode: populationMode,
					toolActive: false,
				})
				if (target.kind === "province") openProvince(target.id)
				if (target.kind === "nation") {
					setSelectedWikiNationId(target.id)
					setGenerationPanelOpen(true)
				}
				if (target.kind === "religion") {
					setSelectedWikiReligionId(target.id)
					setGenerationPanelOpen(true)
				}
				if (target.kind === "culture") {
					setSelectedWikiCultureId(target.id)
					setGenerationPanelOpen(true)
				}
				return
			}

			const m = measureRef.current
			if (m.start === null || m.end !== null) {
				m.start = info.region
				m.end = null
				setMeasureStart(info.region)
				setMeasureEnd(null)
			} else {
				m.end = info.region
				setMeasureEnd(info.region)
			}
		})
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				if (measureRef.current.start !== null) {
					measureRef.current = { start: null, end: null }
					setMeasureStart(null)
					setMeasureEnd(null)
					setMeasureLabelPos(null)
					sceneRef.current?.setMeasureLine(null, null)
				} else if (pathfindingRef.current.start !== null) {
					pathfindingRef.current = { start: null, end: null }
					setPathfindingResult(null)
					sceneRef.current?.setPathfindingOverlay(null, null, null)
				} else {
					setMeasureMode("off")
				}
			}
		}
		window.addEventListener("keydown", handleKeyDown)
		return () => window.removeEventListener("keydown", handleKeyDown)
	}, [
		measureMode,
		pathfindingLand,
		pathfindingSea,
		worldForDisplay,
		setMeasureMode,
		history.state,
		history.query,
		eu4HoverFillGeometry,
		setSelectedWikiNationId,
		setSelectedWikiReligionId,
		setSelectedWikiCultureId,
		colorMode,
		populationMode,
		openProvince,
		history,
	])

	const {
		climateDistribution,
		conflictDistribution,
		governmentDistribution,
		techLevelDistribution,
		nationSizeDistribution,
		relationDistribution,
		religionTypeDistribution,
		showObservedDistributions,
		topographyDistribution,
		wetlandDistribution,
		shoreDistribution,
		seabedDistribution,
		springDistribution,
		oasisDistribution,
		rockDistribution,
		tradeGoodsDistribution,
		vegetationDistribution,
	} = useWorldDistributions({
		world,
		worldForDisplay,
		history,
		dataVariant,
		zoneSubMode,
	})

	const measureDistanceKm = useMemo(() => {
		if (measureStart === null || measureEnd === null || !world) return null
		const r = world.mesh.r_xyz
		const s = [
			r[measureStart * 3],
			r[measureStart * 3 + 1],
			r[measureStart * 3 + 2],
		] as [number, number, number]
		const e = [
			r[measureEnd * 3],
			r[measureEnd * 3 + 1],
			r[measureEnd * 3 + 2],
		] as [number, number, number]
		const dot = s[0] * e[0] + s[1] * e[1] + s[2] * e[2]
		return (
			Math.acos(Math.max(-1, Math.min(1, dot))) * world.params.planetRadiusKm
		)
	}, [measureStart, measureEnd, world])

	useEffect(() => {
		if (!sceneRef.current || !world) return
		if (measureStart === null) {
			sceneRef.current.setMeasureLine(null, null)
			setMeasureLabelPos(null)
			return
		}
		const r = world.mesh.r_xyz
		const s = [
			r[measureStart * 3],
			r[measureStart * 3 + 1],
			r[measureStart * 3 + 2],
		] as [number, number, number]
		const e =
			measureEnd === null
				? null
				: ([
						r[measureEnd * 3],
						r[measureEnd * 3 + 1],
						r[measureEnd * 3 + 2],
					] as [number, number, number])
		sceneRef.current.setMeasureLine(s, e)
	}, [measureStart, measureEnd, world])

	useEffect(() => {
		if (
			measureStart === null ||
			measureEnd === null ||
			!world ||
			!sceneRef.current
		) {
			setMeasureLabelPos(null)
			return
		}
		const r = world.mesh.r_xyz
		const s = [
			r[measureStart * 3],
			r[measureStart * 3 + 1],
			r[measureStart * 3 + 2],
		] as [number, number, number]
		const e = [
			r[measureEnd * 3],
			r[measureEnd * 3 + 1],
			r[measureEnd * 3 + 2],
		] as [number, number, number]
		const mid: [number, number, number] = [
			(s[0] + e[0]) / 2,
			(s[1] + e[1]) / 2,
			(s[2] + e[2]) / 2,
		]
		const anchors = [mid, e, s]
		let rafId = 0
		function tick() {
			const scene = sceneRef.current
			const canvas = canvasRef.current
			setMeasureLabelPos(
				viewMode === "map" && scene && canvas
					? projectMapMeasurementLabel({
							anchors,
							project: scene.projectToScreen,
							width: canvas.clientWidth,
							height: canvas.clientHeight,
						})
					: (scene?.projectToScreen(mid) ?? null),
			)
			rafId = requestAnimationFrame(tick)
		}
		rafId = requestAnimationFrame(tick)
		return () => cancelAnimationFrame(rafId)
	}, [measureStart, measureEnd, viewMode, world])

	const sceneFrame = useThrottledValue({
		value: history.query?.frame ?? null,
		intervalMs: SCENE_REBUILD_THROTTLE_MS,
		resetKey: world,
	})
	const activeTitleBorderTiers = useMemo(
		() =>
			colorMode === "nations" && isTitlesNationMode(nationMode)
				? titleBorderTiers
				: NO_TITLE_BORDER_TIERS,
		[colorMode, nationMode, titleBorderTiers],
	)

	const tidalContours = colorMode === "tidalRange" && !!sceneWorld?.tidalRange
	const contours = useMemo<ContourDisplay>(
		() =>
			tidalContours
				? { visible: true, field: "tidal" }
				: { visible: showContours, field: "elevation" },
		[tidalContours, showContours],
	)

	const shownLabelMode = useMemo(
		() => visibleLabelMode({ labelMode, colorMode, nationMode, societyMode }),
		[labelMode, colorMode, nationMode, societyMode],
	)

	const tradeMap = useMemo(
		() =>
			tradeFlowsShown && sceneWorld ? TRADE_FLOWS.build(sceneWorld) : null,
		[tradeFlowsShown, sceneWorld],
	)
	const tradeFlowsGood = TRADE_GOODS_VIEW.filterIndex(tradeFlowsView)
	const tradeFlows = useMemo(
		() =>
			tradeMap && sceneWorld
				? TRADE_FLOWS.layer({
						trade: tradeMap,
						good: tradeFlowsGood,
						r_xyz: SETTLEMENT_SITES.place(sceneWorld).mesh.r_xyz,
					})
				: null,
		[tradeMap, tradeFlowsGood, sceneWorld],
	)

	useGenesisSceneSync({
		getProvinceName,
		showMarkets:
			getBaseMapMode(colorMode) === "population" && societyMode === "markets",
		tradeFlows,
		sceneRef,
		worldForDisplay: sceneWorld,
		history,
		hoverInfo,
		viewMode,
		solarSystemViewActive,
		mapProjectionLatitude,
		setDraftMapProjectionLatitude,
		exportCenterLongitude,
		showNationBorders,
		showDistrictBorders,
		showDisease,
		titleBorderTiers: activeTitleBorderTiers,
		sceneFrame,
		contours,
		showCoastlines,
		showGrid,
		weatherBadges,
		pointBadges,
		showInfrastructure,
		showMigrationRoutes,
		showElevation,
		eu4GhslSettlements,
		labelMode: shownLabelMode,
		sampledNationLabelsArray,
		sampledDynastyLabelsArray,
		sampledSettlementLabelsArray,
		sampledCultureLabelsArray,
		sampledHeritageLabelsArray,
		sampledReligionLabelsArray,
	})

	// --- Generation callbacks ---
	const {
		generating,
		generationProgress,
		generationLabel,
		handleGenerate,
		handleResetDefaults,
		handleReturnToPlanetView,
	} = useWorldGeneration({
		starDiameterSol: solarSystem.star.hostStar?.diameterSol ?? null,
		sceneRef,
		workerRef,
		lastWorldRef,
		setWorld,
		setSelectedTimeMs,
		simStartTimeMs,
		setShowCoastlines,
		setSolarSystemViewActive,
		setPathfindingResult,
		setProceduralHistoryPlaying,
		startProceduralJournal,
		recordProceduralJournal,
		stopProceduralHistory,
		seed,
		setSeed,
		setDataVariant: handleSetDataVariant,
		setters,
		targetTechLevel,
		numPoints,
		numPlates,
		jitter,
		roughness,
		terrainWarp,
		smoothing,
		hydraulicErosion,
		thermalErosion,
		ridgeSharpening,
		glacialErosion,
		maxElevation,
		landDistribution,
		continentSizeVariety,
		landCoverage,
		planetRadiusKm,
		obliquity,
		eccentricity,
		perihelion,
		spectralClass,
		starSubtype,
		orbitalDistanceAU,
		daysPerYear: effectiveDaysPerYear,
		hoursPerDay,
		tideLock,
		substellarLon,
		seaLevel,
		pressure,
		mainWorldSystemBody,
		displayMoons,
	})

	const {
		exportWidthPreset,
		setExportWidthPreset,
		exportProgress,
		exportError,
		handleExportMap,
		exportBusy,
		exportDisabled,
	} = useMapExport({
		sceneRef,
		worldForDisplay,
		seed,
		exportCenterLongitude,
	})

	const handleToggleEarthHistoryPlayback = useCallback(() => {
		if (history.loading) return
		if (history.selectedTimeMs >= history.maxTimeMs) {
			history.setSelectedTimeMs(history.minTimeMs)
			setEarthHistoryPlaying(true)
			return
		}
		setEarthHistoryPlaying((playing) => !playing)
	}, [
		history.loading,
		history.maxTimeMs,
		history.minTimeMs,
		history.selectedTimeMs,
		history.setSelectedTimeMs,
	])
	const [proceduralReplayPlaying, setProceduralReplayPlaying] = useState(false)
	useEffect(() => {
		if (!proceduralReplayPlaying || world?.isEarthImport) return
		const timer = window.setInterval(
			() => {
				const next = HISTORY_SCALE.step({
					timeMs: history.selectedTimeMs,
					direction: 1,
					stepMs: historyStepMs,
					minTimeMs: history.minTimeMs,
					maxTimeMs: history.maxTimeMs,
				})
				history.setSelectedTimeMs(next)
				if (next >= history.maxTimeMs) {
					setProceduralReplayPlaying(false)
					if (!proceduralHistoryPlaying) handleToggleProceduralHistoryPlayback()
				}
			},
			armiesShown ? uiArmyMarkers.playbackTickMs : 1000,
		)
		return () => window.clearInterval(timer)
	}, [
		proceduralReplayPlaying,
		world?.isEarthImport,
		historyStepMs,
		armiesShown,
		history.selectedTimeMs,
		history.maxTimeMs,
		history.setSelectedTimeMs,
		proceduralHistoryPlaying,
		handleToggleProceduralHistoryPlayback,
		history.minTimeMs,
	])
	const handleToggleHistoryPlayback = useCallback(() => {
		if (world?.isEarthImport) {
			handleToggleEarthHistoryPlayback()
			return
		}
		if (proceduralReplayPlaying) {
			setProceduralReplayPlaying(false)
			return
		}
		if (history.selectedTimeMs < history.maxTimeMs) {
			setProceduralReplayPlaying(true)
			return
		}
		handleToggleProceduralHistoryPlayback()
	}, [
		world?.isEarthImport,
		handleToggleEarthHistoryPlayback,
		proceduralReplayPlaying,
		history.selectedTimeMs,
		history.maxTimeMs,
		handleToggleProceduralHistoryPlayback,
	])
	const handleHistoryTimeChange = useCallback(
		(timeMs: number) => {
			if (!world?.isEarthImport) setProceduralReplayPlaying(false)
			history.setSelectedTimeMs(timeMs)
		},
		[world?.isEarthImport, history.setSelectedTimeMs],
	)

	// --- Slider definitions ---
	const planetSliders = buildPlanetSliders({
		planetRadiusKm,
		obliquity,
		eccentricity,
		perihelion,
		spectralClass,
		starSubtype,
		orbitalDistanceAU,
		daysPerYear,
		hoursPerDay,
		pressure,
		landDistribution,
		landCoverage,
		tideLock,
		substellarLon,
		setPlanetRadiusKm,
		setObliquity,
		setEccentricity,
		setPerihelion,
		setOrbitalDistanceAU,
		setHoursPerDay,
		setPressure,
		setAxialTiltDirection,
		setLandDistribution,
		setLandCoverage,
		setSubstellarLon,
	})
	const terrainSliders = buildTerrainSliders({
		continentSizeVariety,
		seaLevel,
		setContinentSizeVariety,
		setSeaLevel,
		unitSystem,
	})

	// --- Planet identity ---
	// Same name the main world shows everywhere else in GenerationPanel (its
	// stat card title, breadcrumbs, etc.) -- previously this was a separate,
	// unrelated generatePlanetName(seed) call, which could (and did) produce
	// a completely different name than the one shown in the generation panel
	// for the same body.
	const planetName = mainWorldSystemBody?.name || "Main World"

	const provinceWikiData = PROVINCE_WIKI.describe({
		world: worldForDisplay,
		history,
		province: selectedWikiProvince,
		planetName,
		unitSystem,
		getProvinceName,
		onBack: provinceBack,
		onFocus: () => {
			if (selectedWikiProvince !== null)
				sceneRef.current?.focusOnProvince(selectedWikiProvince, {
					distanceScale: SINGLE_PROVINCE_FOCUS_DISTANCE_SCALE,
				})
		},
		onOpenTerrain: setTerrainPlace,
		onSelectNation: setSelectedWikiNationId,
		onSelectCulture: setSelectedWikiCultureId,
		onSelectReligion: setSelectedWikiReligionId,
		onSelectProvince: openProvince,
	})

	const nationWikiData = useNationWikiData({
		selectedWikiNationId,
		world,
		worldForDisplay,
		history,
		zoneSubMode,
		showObservedDistributions,
		planetName,
		getProvinceColor,
		setSelectedWikiNationId,
		setSelectedWikiOrganizationId,
		setSelectedWikiWarId,
		setSelectedWikiPerson,
		setSelectedWikiReligionId,
		setSelectedWikiProvince: openProvince,
		sceneRef,
	})

	const organizationWikiData = useOrganizationWikiData({
		selectedWikiOrganizationId,
		world,
		worldForDisplay,
		history,
		showObservedDistributions,
		planetName,
		getProvinceColor,
		selectedWikiNationId,
		setSelectedWikiNationId,
		setSelectedWikiOrganizationId,
		setSelectedWikiWarId,
		setSelectedWikiPerson,
		setSelectedWikiReligionId,
		setSelectedWikiProvince: openProvince,
		buildOrgCategorizer,
		sceneRef,
	})

	const warWikiData = useWarWikiData({
		selectedWikiWarId,
		world,
		history,
		planetName,
		getProvinceColor,
		setSelectedWikiNationId,
		setSelectedWikiOrganizationId,
		setSelectedWikiWarId,
		setSelectedWikiPerson,
		setSelectedWikiReligionId,
		setSelectedWikiProvince: openProvince,
		sceneRef,
	})

	const religionWikiData = useReligionWikiData({
		selectedWikiReligionId,
		world,
		history,
		planetName,
		setSelectedWikiNationId,
		setSelectedWikiOrganizationId,
		setSelectedWikiWarId,
		setSelectedWikiPerson,
		setSelectedWikiReligionId,
		setSelectedWikiProvince: openProvince,
	})

	const cultureWikiData = useCultureWikiData({
		selectedWikiCultureId,
		setSelectedWikiCultureId,
		getHeritageName,
		world,
		history,
		planetName,
	})

	const personWikiData = usePersonWikiData({
		selectedWikiPerson,
		world,
		history,
		planetName,
		setSelectedWikiNationId,
		setSelectedWikiOrganizationId,
		setSelectedWikiWarId,
		setSelectedWikiPerson,
		setSelectedWikiReligionId,
		setSelectedWikiProvince: openProvince,
		sceneRef,
	})

	// --- Planet stats ---
	const basePlanetStats = useMemo(
		() =>
			computePlanetStats(
				// sceneWorld, not world: for an Earth import it carries the
				// per-province areaKm2 attached by attachEarthProvinceAreas, which
				// Avg Province Area averages directly.
				sceneWorld ?? world,
				{
					obliquity,
					eccentricity,
					perihelion,
					substellarLon,
					spectralClass,
					starSubtype,
					daysPerYear,
					hoursPerDay,
					planetRadiusKm,
					pressure,
					tideLock,
					seaLevel,
					maxElevation,
					avgWindSpeedMs: windStats?.avg ?? null,
					maxWindSpeedMs: windStats?.max ?? null,
					useObservedTemperature: dataVariant === "observed",
				},
				unitSystem,
			),
		[
			sceneWorld,
			daysPerYear,
			eccentricity,
			substellarLon,
			perihelion,
			hoursPerDay,
			obliquity,
			planetRadiusKm,
			pressure,
			spectralClass,
			starSubtype,
			tideLock,
			seaLevel,
			unitSystem,
			world,
			windStats,
			dataVariant,
			maxElevation,
		],
	)
	const eclipseParams = (sceneWorld ?? world)?.params
	const eclipseStat = useMemo(
		() =>
			eclipseParams ? ECLIPSE_DISPLAY.planet({ params: eclipseParams }) : null,
		[eclipseParams],
	)
	const planetStats = eclipseStat
		? [...basePlanetStats, { label: "Next Eclipse", value: eclipseStat }]
		: basePlanetStats

	const {
		currentFocus,
		handleEnterSolarSystem,
		handleFocusBody,
		setSolarSystemOrbitFraction,
		setSolarSystemRotationFraction,
		solarSystemClock,
		solarSystemOrbitFraction,
		solarSystemRotationFraction,
		surfaceTidesM,
		tidalSchedulePreview,
	} = useSolarSystemView({
		sceneRef,
		initialGenerationSession,
		sessionNamespace,
		world,
		solarSystem,
		setSolarSystem,
		skipNextGeneratedSystemBodiesSyncRef,
		systemBodies,
		systemBodiesRef,
		displayMoons,
		effectiveDaysPerYear,
		daysPerYear,
		hoursPerDay,
		planetRadiusKm,
		orbitalDistanceAU,
		eccentricity,
		perihelion,
		tideLock,
		spectralClass,
		starSubtype,
		mainWorldMode,
		setMainWorldMode,
		starName,
		namesEnabled,
		seed,
		solarSystemViewActive,
		setSolarSystemViewActive,
		showSolarSystemEllipticalOrbits,
		showSolarSystemTrueScale,
		showSolarSystemDaylight,
		showSolarSystemInclination,
		showSolarSystemAxialTilt,
		showSolarSystemBodyNames,
		showSolarSystemBodyMarkers,
		solarSystemTrailDegrees,
		generationPanelOpen,
		setGenerationPanelOpen,
		generationSessionRestored,
		setGenerationSessionRestored,
	})

	// Shown on the primary star's subtitle row (dice icon) and the solar-
	// system view's "back to galaxy" control -- both just enter galaxy mode;
	// PortedGalaxyView owns its own seed/systemCount/radius state internally
	// (reset fresh on every mount, no session-persistence tie-in) and starts
	// its own worker-driven galaxy generation as soon as it mounts.
	const handleOpenGalaxy = useCallback(() => {
		setSolarSystemViewActive(false)
		setGalaxyModeActive(true)
	}, [setSolarSystemViewActive])

	// Double-clicking a system in the ported density-wave galaxy view (see
	// PortedGalaxyView) hands its generated GalaxySystem straight to this
	// same component -- load it into the solar-system state directly and
	// switch back to the normal view.
	const handleOpenGalaxySystem = useCallback(
		(
			system: GalaxySystem,
			focus: OrbitAddress = { kind: "star", starIndex: 0 },
		) => {
			const [primary, ...companions] = system.stars
			if (!primary) return
			// A nation-capital system's primary carries a forced friendly
			// homeworld (isMainWorld) -- useSolarSystemBodies re-rolls the body
			// list from the star seed on load, so it has to re-roll in the same
			// mode or that homeworld is silently dropped for a plain procedural
			// slot. Any other galaxy system stays fully procedural.
			const hasForcedHomeworld = primary.bodies.some((body) => body.isMainWorld)
			setSolarSystem({
				galaxyCatalog: {
					systemIndex: system.systemIndex,
					binaryOrbits: system.binaryOrbits,
				},
				star: {
					class: primary.spectralClass,
					subtype: primary.subtype,
					seed: primary.seed.toString(36).padStart(6, "0"),
					hostStar: primary,
					ageGyr: primary.ageGyr,
				},
				orbits: primary.bodies,
				companionStars: companions.map((star) => ({
					class: star.spectralClass,
					subtype: star.subtype,
					hostStar: star,
					seed: star.seed.toString(36).padStart(6, "0"),
					starName: star.starName,
					role: star.role as "epistellar" | "inner" | "outer" | "distant",
					parentIndex: star.parentIndex ?? 0,
					orbitalDistanceAU: star.orbitalDistanceAU,
					orbitalPeriodDays: star.orbitalPeriodDays,
					eccentricity: star.eccentricity,
					inclinationDeg: star.inclinationDeg,
					orbits: star.bodies,
				})),
			})
			setMainWorldMode(hasForcedHomeworld ? "temperate-native" : "procedural")
			setSolarSystemViewActive(true)
			setGalaxyModeActive(false)
			// Zoom/focus the matched body on both the 3D view and the wiki
			// Navigator, rather than leaving the camera wherever it was left
			// pointed at from whatever was last focused before entering galaxy
			// mode. Called synchronously (not via requestAnimationFrame) so its
			// setPendingFocus/setCurrentFocus batch into the SAME commit as the
			// setSolarSystem call above -- see useSolarSystemView's
			// wasFocusedOnMainWorldRef doc comment for why a same-commit focus
			// update is required: on a later, separate commit it would race the
			// overlay-rebuild effect (which always runs first only within a
			// shared commit) and could focusOnSystemBody against the stale
			// pre-regeneration overlay, silently no-op'ing and leaving the camera
			// wherever setSolarSystemActive's activation snap left it (the
			// primary star).
			handleFocusBody(focus)
		},
		[
			setSolarSystem,
			setMainWorldMode,
			setSolarSystemViewActive,
			handleFocusBody,
		],
	)

	// --- Render ---
	return (
		<div className="relative w-full h-full">
			<div className="w-full h-full flex flex-col xl:flex-row bg-slate-100">
				{generationPanelOpen && (
					<GenerationPanel
						worldTab={worldTab}
						setWorldTab={setWorldTab}
						resetWorldDefaults={() => {
							setNumPoints(DEFAULT_WORLD_PARAMS.numPoints)
							handleResetDefaults()
						}}
						setTideLock={setTideLock}
						setObliquity={setObliquity}
						seed={seed}
						starName={starName}
						showRealSolNames={seed === SOL_DATA.solSeed}
						setSeed={setSeed}
						resetMainWorldToEarth={resetMainWorldToEarth}
						mainWorldMode={mainWorldMode}
						setMainWorldMode={setMainWorldMode}
						fromGalaxy={galaxyOrigin != null}
						mainWorldSystemBody={mainWorldSystemBody}
						updateMainWorldBody={updateMainWorldBody}
						tidalSchedulePreview={tidalSchedulePreview}
						surfaceTidesM={surfaceTidesM}
						orbitBodies={systemBodies.filter((b) => !b.isMainWorld)}
						systemBodies={systemBodies}
						companionStars={solarSystem.companionStars}
						binaryOrbits={solarSystem.galaxyCatalog?.binaryOrbits}
						hostStar={hostStar}
						onFocusBody={handleFocusBody}
						currentFocus={currentFocus}
						daysPerYear={daysPerYear}
						setHoursPerDay={setHoursPerDay}
						planetRadiusKm={planetRadiusKm}
						generatedMoons={displayMoons}
						planetSliders={planetSliders}
						setTectonicType={setTectonicType}
						numPoints={numPoints}
						setNumPoints={setNumPoints}
						terrainSliders={terrainSliders}
						spectralClass={spectralClass}
						setSpectralClass={setSpectralClass}
						starSubtype={starSubtype}
						setStarSubtype={setStarSubtype}
						setStarAgeGyr={setStarAgeGyr}
						starAgeGyr={starAgeGyr}
						orbitalDistanceAU={orbitalDistanceAU}
						eccentricity={eccentricity}
						perihelion={perihelion}
						obliquity={obliquity}
						targetTechLevel={targetTechLevel}
						setTargetTechLevel={setTargetTechLevel}
						generating={generating}
						generationLabel={generationLabel}
						generationProgress={generationProgress}
						generationTimings={generationTimings}
						landCoverage={landCoverage}
						unitSystem={unitSystem}
						handleGenerate={handleGenerate}
						onClose={() => setGenerationPanelOpen(false)}
						worldDetails={{
							hasGeneratedWorld: !!world && !generating,
							planetName,
							planetStats,
							worldPopulation: drawerWorldPopulation,
							techLevelDistribution,
							activeWarCount: historySocialCounts?.activeWarCount ?? null,
							marketCount: historySocialCounts?.marketCount ?? null,
							cultureCount:
								historySocialCounts?.cultureCount ??
								worldForDisplay?.cultures?.count ??
								null,
							religionCount:
								historySocialCounts?.religionCount ??
								worldForDisplay?.religions?.count ??
								null,
							nationSizeDistribution,
							governmentDistribution,
							religionDistribution: religionTypeDistribution,
							conflictDistribution,
							relationDistribution,
							climateDistribution,
							vegetationDistribution,
							topographyDistribution,
							wetlandDistribution,
							shoreDistribution,
							seabedDistribution,
							springDistribution,
							oasisDistribution,
							rockDistribution,
							showObservedDistributions,
							tradeGoodsDistribution,
						}}
						provinceWiki={provinceWikiData}
						provinceWeather={weatherProps}
						nationWiki={nationWikiData}
						organizationWiki={organizationWikiData}
						warWiki={warWikiData}
						personWiki={personWikiData}
						religionWiki={religionWikiData}
						cultureWiki={cultureWikiData}
					/>
				)}

				<div
					ref={viewportRef}
					className="flex-1 h-[56vh] xl:h-full relative overflow-hidden bg-[#050510]"
				>
					<canvas
						ref={canvasRef}
						className={`h-full w-full block ${
							measureMode !== "off" ? "cursor-crosshair" : ""
						}`}
					/>
					<WindParticleCanvas
						windGrid={windGrid}
						projectToScreen={projectToScreen}
						getGlobeCameraDir={getGlobeCameraDir}
						visible={showWindArrows && !solarSystemViewActive}
						viewMode={viewMode}
					/>
					<OceanCurrentParticleCanvas
						currentGrid={oceanCurrentGrid}
						projectToScreen={projectToScreen}
						getGlobeCameraDir={getGlobeCameraDir}
						visible={showOceanCurrents && !solarSystemViewActive}
						viewMode={viewMode}
					/>

					<>
						{hoverInfo &&
						hoverCoordinates !== null &&
						!solarSystemViewActive ? (
							<InfoPanel
								hoverInfo={hoverInfo}
								depositsView={depositsView}
								tradeGoodsView={tradeGoodsView}
								tradeMap={tradeMap}
								tradeFlowsGood={tradeFlowsGood}
								hoverElevationKm={hoverElevationKm}
								hoverTopography={hoverTopography}
								hoverCoordinates={hoverCoordinates}
								hoverTimezone={hoverTimezone}
								hoverLandmark={hoverLandmark}
								hoverTemperatureDelta={hoverTemperatureDelta}
								hoverRealTemperature={hoverRealTemperature}
								hoverTemperatureDiff={hoverTemperatureDiff}
								hoverRainfall={hoverRainfall}
								hoverCloudCover={hoverCloudCover}
								hoverRealRainfall={hoverRealRainfall}
								hoverRealCloudCover={hoverRealCloudCover}
								hoverRainfallDiff={hoverRainfallDiff}
								hoverDtr={hoverDtr}
								hoverRealDtr={hoverRealDtr}
								hoverDtrDiff={hoverDtrDiff}
								hoverHumidity={hoverHumidity}
								hoverRealHumidity={hoverRealHumidity}
								hoverHumidityDiff={hoverHumidityDiff}
								hoverMisery={hoverMisery}
								hoverClimateDisplay={hoverClimateDisplay}
								hoverIceSummary={hoverIceSummary}
								hoverBiome={hoverBiome}
								hoverProvince={hoverProvince}
								hoverOccupation={hoverOccupation}
								hoverHazards={hoverHazards}
								hoverHotspot={hoverHotspot}
								hoverRiver={hoverRiver}
								hoverTerrainFeature={hoverTerrainFeature}
								hoverOceanCurrents={hoverOceanCurrents}
								hoverWindSpeed={hoverWindSpeed}
								hoverWaveHeightM={hoverWaveHeightM}
								hoverWindDir={hoverWindDir}
								hoverWindMonthly={hoverWindMonthly}
								showRivers={showRivers}
								showHolySites={showHolySites}
								colorMode={colorMode}
								populationMode={populationMode}
								nationMode={nationMode}
								provinceNation={
									history.query?.frame.provinceNation ??
									worldForDisplay?.nations?.assignment ??
									null
								}
								diseaseFrame={showDisease ? historyFrame : null}
								dataVariant={dataVariant}
								selectedTimeMs={selectedTimeMs}
								displayMonth={displayMonth}
								clockMonthMode={clockMonthMode}
								clockMonth={clockMonth}
								unitSystem={unitSystem}
								world={worldForDisplay}
								hoverCardRef={hoverCardRef}
								getProvinceName={getProvinceName}
								getLeaderName={getLeaderName}
								getDynastyName={getDynastyName}
								getCultureName={getCultureName}
								getReligionName={getReligionName}
								getLandmarkName={getLandmarkName}
								getRiverName={getRiverName}
								getOrganizationName={getOrganizationName}
								historyHoverOverride={historyHoverOverride}
							/>
						) : null}

						{solarSystemViewActive ? (
							<SolarSystemControls
								expanded={solarSystemControlsExpanded}
								setExpanded={setSolarSystemControlsExpanded}
								onBack={handleReturnToPlanetView}
								canReturnToPlanetMap={!!worldForDisplay}
								onBackToGalaxy={galaxyOrigin ? handleOpenGalaxy : undefined}
								generationPanelOpen={generationPanelOpen}
								onToggleGenerationPanel={() => setGenerationPanelOpen(true)}
								showEllipticalOrbits={showSolarSystemEllipticalOrbits}
								setShowEllipticalOrbits={setShowSolarSystemEllipticalOrbits}
								trueScale={showSolarSystemTrueScale}
								setTrueScale={setShowSolarSystemTrueScale}
								showDaylight={showSolarSystemDaylight}
								setShowDaylight={setShowSolarSystemDaylight}
								showInclination={showSolarSystemInclination}
								setShowInclination={setShowSolarSystemInclination}
								showAxialTilt={showSolarSystemAxialTilt}
								setShowAxialTilt={setShowSolarSystemAxialTilt}
								showBodyNames={showSolarSystemBodyNames}
								showBodyMarkers={showSolarSystemBodyMarkers}
								setShowBodyNames={setShowSolarSystemBodyNames}
								setShowBodyMarkers={setShowSolarSystemBodyMarkers}
								trailDegrees={solarSystemTrailDegrees}
								setTrailDegrees={setSolarSystemTrailDegrees}
								onReset={() => {
									setShowSolarSystemEllipticalOrbits(true)
									setShowSolarSystemTrueScale(
										DEFAULT_VIEW_PREFS.showSolarSystemTrueScale,
									)
									setShowSolarSystemDaylight(true)
									setShowSolarSystemInclination(true)
									setShowSolarSystemAxialTilt(true)
									setShowSolarSystemBodyNames(true)
									setShowSolarSystemBodyMarkers(true)
									setSolarSystemTrailDegrees(
										DEFAULT_VIEW_PREFS.solarSystemTrailDegrees,
									)
								}}
								clock={
									solarSystemClock
										? {
												rotationFraction: solarSystemRotationFraction,
												setRotationFraction: setSolarSystemRotationFraction,
												orbitFraction: solarSystemOrbitFraction,
												setOrbitFraction: setSolarSystemOrbitFraction,
												rotationPeriodHours:
													solarSystemClock.rotationPeriodHours,
												orbitalPeriodDays: solarSystemClock.orbitalPeriodDays,
											}
										: null
								}
							/>
						) : (
							<OverlayControls
								isEarthImport={worldForDisplay?.isEarthImport ?? false}
								onEnterSolarSystem={handleEnterSolarSystem}
								overlaysExpanded={overlaysExpanded}
								setOverlaysExpanded={setOverlaysExpanded}
								measureMode={measureMode}
								setMeasureMode={setMeasureMode}
								pathfindingLand={pathfindingLand}
								setPathfindingLand={setPathfindingLand}
								pathfindingSea={pathfindingSea}
								setPathfindingSea={setPathfindingSea}
								pathfindingResult={pathfindingResult}
								showRivers={showRivers}
								setShowRivers={setShowRivers}
								showRiverRegimes={showRiverRegimes}
								setShowRiverRegimes={setShowRiverRegimes}
								showClouds={showClouds}
								setShowClouds={setShowClouds}
								showContours={showContours}
								setShowContours={setShowContours}
								showCoastlines={showCoastlines}
								setShowCoastlines={setShowCoastlines}
								showWindArrows={showWindArrows}
								setShowWindArrows={setShowWindArrows}
								showWaterSymbols={showWaterSymbols}
								setShowWaterSymbols={setShowWaterSymbols}
								hasGroundwater={!!world?.groundwater}
								hasKarst={!!world?.karst}
								showCaves={showCaves}
								setShowCaves={setShowCaves}
								hasDeposits={world?.deposits !== undefined}
								depositsView={depositsView}
								setDepositsView={setDepositsView}
								tradeGoodsView={tradeGoodsView}
								setTradeGoodsView={setTradeGoodsView}
								tradeFlowsView={tradeFlowsView}
								setTradeFlowsView={setTradeFlowsView}
								hasMarkets={hasMarketData(worldForDisplay)}
								showTradeFlows={showTradeFlows}
								setShowTradeFlows={setShowTradeFlows}
								showOceanCurrents={showOceanCurrents}
								setShowOceanCurrents={setShowOceanCurrents}
								showLegend={showLegend}
								setShowLegend={setShowLegend}
								showGrid={showGrid}
								showWeatherBadges={showWeatherBadges}
								setShowWeatherBadges={setShowWeatherBadges}
								setShowGrid={setShowGrid}
								showNationBorders={showNationBorders}
								showDistrictBorders={showDistrictBorders}
								setShowNationBorders={setShowNationBorders}
								setShowDistrictBorders={setShowDistrictBorders}
								titleBorderTiers={titleBorderTiers}
								setTitleBorderTiers={setTitleBorderTiers}
								nationMode={nationMode}
								setNationMode={setNationMode}
								populationMode={populationMode}
								setPopulationMode={setSocietyMode}
								availablePopulationModes={availablePopulationModes}
								religionMode={religionMode}
								setReligionMode={setReligionMode}
								labelMode={labelMode}
								setLabelMode={setLabelMode}
								showElevation={showElevation}
								setShowElevation={handleSetElevation}
								showInfrastructure={showInfrastructure}
								setShowInfrastructure={setShowInfrastructure}
								showMigrationRoutes={showMigrationRoutes}
								setShowMigrationRoutes={setShowMigrationRoutes}
								hasDisease={(historyFrame?.diseases.length ?? 0) > 0}
								showDisease={showDisease}
								setShowDisease={setShowDisease}
								showArmies={showArmies}
								setShowArmies={setShowArmies}
								viewMode={viewMode}
								setViewMode={setViewMode}
								unitSystem={unitSystem}
								setUnitSystem={setUnitSystem}
								mapProjectionLatitude={mapProjectionLatitude}
								draftMapProjectionLatitude={draftMapProjectionLatitude}
								setDraftMapProjectionLatitude={setDraftMapProjectionLatitude}
								setMapProjectionLatitude={setMapProjectionLatitude}
								colorMode={colorMode}
								setColorMode={setGeographyColorMode}
								dataVariant={dataVariant}
								setDataVariant={handleSetDataVariant}
								clockCurrent={clockCurrent}
								setClockCurrent={setClockCurrent}
								clockMonthMode={clockMonthMode}
								setClockMonthMode={setClockMonthMode}
								clockMonth={clockMonth}
								setClockMonth={setClockMonth}
								clockDay={clockDay}
								setClockDay={setClockDay}
								clockHour={clockHour}
								setClockHour={(hour) => {
									setClockCurrent(false)
									setClockHour(hour)
								}}
								clockUseMeridiem={clockUseMeridiem}
								setClockUseMeridiem={setClockUseMeridiem}
								hoursPerDay={hoursPerDay}
								tidallyLocked={tidallyLocked}
								daysPerYear={effectiveDaysPerYear}
								vegetationSubMode={vegetationSubMode}
								setVegetationSubMode={setVegetationSubMode}
								setZoneSubMode={setZoneSubMode}
								elevationSubMode={elevationSubMode}
								setElevationSubMode={setElevationSubMode}
								setGeologySubMode={setGeologySubMode}
								setOceanSubMode={setOceanSubMode}
								setDangerSubMode={setDangerSubMode}
								hasCycloneRisk={!!world?.cycloneRisk}
								hasTornadoRisk={!!world?.tornadoRisk}
								hasTidalRisk={!!world?.tidalRange}
								showEruptions={showEruptions}
								setShowEruptions={setShowEruptions}
								showQuakes={showQuakes}
								setShowQuakes={setShowQuakes}
								hasLandforms={!!world?.landformSites}
								showLandforms={showLandforms}
								setShowLandforms={setShowLandforms}
								showTerrainIcons={showTerrainIcons}
								setShowTerrainIcons={setShowTerrainIcons}
								showParchment={showParchment}
								setShowParchment={setShowParchment}
								showHolySites={showHolySites}
								setShowHolySites={setShowHolySites}
								exportWidthPreset={exportWidthPreset}
								setExportWidthPreset={setExportWidthPreset}
								exportCenterLongitude={exportCenterLongitude}
								setExportCenterLongitude={setExportCenterLongitude}
								exportDisabled={exportDisabled}
								exportBusy={exportBusy}
								exportProgress={exportProgress}
								exportError={exportError}
								onExport={() => {
									void handleExportMap()
								}}
								onReset={() => {
									setViewMode("globe")
									setUnitSystem("metric")
									setShowLegend(false)
									setShowGrid(true)
									setShowRivers(false)
									setShowNationBorders(false)
									setShowDistrictBorders(false)
									setTitleBorderTiers([])
									setLabelMode({
										nations: false,
										dynasty: false,
										settlements: false,
										culture: false,
										heritage: false,
										religion: false,
										sigils: false,
										script: false,
										heraldry: false,
									})
									setShowElevation(false)
									setShowInfrastructure(false)
									setShowMigrationRoutes(false)
									setShowDisease(false)
									setShowArmies(false)
									setShowTradeFlows(false)
									setMeasureMode("off")
									setPathfindingLand(true)
									setPathfindingSea(true)
									setShowDaylight(false)
									setClockHour(12)
									setExportCenterLongitude(0)
									setMapProjectionLatitude(0)
									setDraftMapProjectionLatitude(0)
								}}
								generationPanelOpen={generationPanelOpen}
								onToggleGenerationPanel={() => setGenerationPanelOpen(true)}
								showDaylight={showDaylight}
								setShowDaylight={setShowDaylight}
							/>
						)}

						{mapLegend && (
							<MapLegendPanel key={mapLegend.title} legend={mapLegend} />
						)}

						{measureDistanceKm !== null && measureLabelPos && (
							<FloatingPanel
								interactive={false}
								padding="sm"
								className="pointer-events-none absolute z-20 px-2.5 py-1"
								style={{
									left: measureLabelPos[0],
									top:
										viewMode === "map"
											? Math.max(0, measureLabelPos[1] - 32)
											: measureLabelPos[1] - 32,
									transform: "translateX(-50%)",
								}}
							>
								<span className="font-mono text-xs font-semibold">
									{formatDistance(measureDistanceKm, unitSystem, {
										under100Digits: 1,
										over100Digits: 0,
									})}
								</span>
							</FloatingPanel>
						)}

						{worldForDisplay &&
						!worldForDisplay.isEarthImport &&
						history.state &&
						history.query &&
						!solarSystemViewActive ? (
							play.open ? (
								<PlayPanel
									session={play}
									world={worldForDisplay}
									state={history.state}
									dateLabel={historyFormatLabel(play.timeMs)}
									familyTimeMs={history.maxTimeMs}
									onOpenPerson={(key) => {
										setSelectedWikiPerson(key)
										setGenerationPanelOpen(true)
									}}
								/>
							) : (
								<Button
									tone="overlay"
									size="md"
									className="absolute top-3 left-3 z-20"
									onClick={() => {
										history.setSelectedTimeMs(history.maxTimeMs)
										// Realms must be visible to be picked.
										setColorMode("nations")
										play.enter()
									}}
								>
									Play a ruler
								</Button>
							)
						) : null}
						{worldForDisplay && history.state && !play.open ? (
							<div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2">
								<div className="pointer-events-auto">
									<SimulationControls
										selectedTimeMs={history.selectedTimeMs}
										minTimeMs={history.minTimeMs}
										maxTimeMs={history.maxTimeMs}
										onTimeChange={handleHistoryTimeChange}
										floating={false}
										onPlayPause={handleToggleHistoryPlayback}
										simPlaying={
											worldForDisplay.isEarthImport
												? earthHistoryPlaying
												: proceduralReplayPlaying ||
													(proceduralHistoryPlaying &&
														history.selectedTimeMs >= history.maxTimeMs)
										}
										formatLabel={historyFormatLabel}
										stepValue={historyStepMs}
										stepLabels={{
											previous: armiesShown ? "Back 10 days" : "Previous year",
											next: armiesShown ? "Forward 10 days" : "Next year",
											slider: "History year",
										}}
										playPauseLabels={{
											play: "Start timeline",
											pause: "Pause timeline",
										}}
										extraControls={
											worldForDisplay.isEarthImport ? (
												<EarthHistoryBookmarks
													onSelect={history.setSelectedTimeMs}
													selectedDate={history.selectedTimeMs}
													placement="below"
												/>
											) : null
										}
									/>
								</div>
							</div>
						) : null}
						{!solarSystemViewActive && (
							<div className="absolute bottom-0 left-0 right-0 z-10 flex flex-col items-center gap-1.5 pb-3 pointer-events-none">
								<div className="pointer-events-auto">
									<ChildModeBar
										colorMode={colorMode}
										setColorMode={setGeographyColorMode}
										nationMode={nationMode}
										setNationMode={setNationMode}
										societyMode={societyMode}
										setSocietyMode={setSocietyMode}
										availablePopulationModes={availablePopulationModes}
										setTerrainView={setTerrainView}
										elevationSubMode={elevationSubMode}
										vegetationSubMode={vegetationSubMode}
										geologySubMode={geologySubMode}
										oceanSubMode={oceanSubMode}
										dangerSubMode={dangerSubMode}
										zoneSubMode={zoneSubMode}
										hasGroundwater={!!world?.groundwater}
										hasShore={!!world?.shore}
										hasRock={!!world?.rock}
										hasHazards={!!world?.hazards}
										hasCycloneRisk={!!world?.cycloneRisk}
										hasTornadoRisk={!!world?.tornadoRisk}
										hasMarkets={hasMarketData(worldForDisplay)}
										isEarthImport={worldForDisplay?.isEarthImport ?? false}
									/>
								</div>
								<div className="pointer-events-auto">
									<ModeBar
										colorMode={colorMode}
										setColorMode={setGeographyColorMode}
										lastClimateColorMode={lastClimateColorMode}
										lastEconomyMode={lastEconomyMode}
										nationMode={nationMode}
										setNationMode={setNationMode}
										societyMode={societyMode}
										setSocietyMode={setSocietyMode}
										hasMarkets={hasMarketData(worldForDisplay)}
										hasTimezones={timezoneAvailable}
										vegetationSubMode={vegetationSubMode}
										elevationSubMode={elevationSubMode}
										geologySubMode={geologySubMode}
										oceanSubMode={oceanSubMode}
										dangerSubMode={dangerSubMode}
										terrainView={terrainView}
										isEarthImport={worldForDisplay?.isEarthImport ?? false}
									/>
								</div>
							</div>
						)}
					</>
					{terrainPlace && world && !solarSystemViewActive ? (
						<React.Suspense fallback={null}>
							<LocalTerrainView
								world={world}
								place={terrainPlace}
								unitSystem={unitSystem}
								onClose={() => setTerrainPlace(null)}
							/>
						</React.Suspense>
					) : null}
				</div>
			</div>
			{galaxyModeEverActive && (
				<div
					className={`absolute inset-0 z-40 ${
						galaxyModeActive ? "" : "invisible pointer-events-none"
					}`}
				>
					<React.Suspense fallback={<div role="status">Loading galaxy…</div>}>
						<PortedGalaxyView onOpenSystem={handleOpenGalaxySystem} />
					</React.Suspense>
				</div>
			)}
		</div>
	)
}
