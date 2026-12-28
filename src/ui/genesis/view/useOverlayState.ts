import { useCallback, useEffect, useState } from "react"
import type {
	DangerSubMode,
	LabelMode,
	MeasureMode,
	VegetationSubMode,
	ZoneSubMode,
} from "@/ui/genesis/controls/OverlayControls"
import { VIEW_PREFS_STORAGE_KEY } from "@/ui/genesis/generation/defaults"
import {
	copySolarSystemOverlayPrefs,
	DEFAULT_VIEW_PREFS,
	parseStoredViewPrefs,
	type StoredViewPrefs,
	serializeStoredViewPrefs,
} from "@/ui/genesis/generation/view-prefs"
import type { GenesisViewMode } from "@/ui/genesis/renderer"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import {
	applyDataVariant,
	type DataVariant,
	getBaseMapMode,
	getDataVariant,
} from "@/ui/genesis/shared/data-variant"
import type {
	ElevationSubMode,
	GeologySubMode,
	NationMapMode,
	OceanSubMode,
	ReligionMapMode,
	SocietyMapMode,
	TerrainView,
} from "@/ui/genesis/shared/map-modes"
import {
	type EconomyMapMode,
	isClimateColorMode,
	isEconomyMapMode,
} from "@/ui/genesis/shared/map-modes"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"
import type { OverlayStateInput } from "@/ui/genesis/view/types"

export function useOverlayState(input: OverlayStateInput) {
	const { initialViewPrefs, initialGenerationSession, sessionNamespace } = input
	const viewPrefsStorageKey = sessionNamespace
		? `${VIEW_PREFS_STORAGE_KEY}:${sessionNamespace}`
		: VIEW_PREFS_STORAGE_KEY

	const [colorMode, setColorMode] = useState<ColorMode>(
		initialViewPrefs.colorMode,
	)
	const [dataVariant, setDataVariant] = useState<DataVariant>(() =>
		getDataVariant(initialViewPrefs.colorMode),
	)
	const setGeographyColorMode = useCallback(
		(mode: ColorMode) => setColorMode(applyDataVariant(mode, dataVariant)),
		[dataVariant],
	)
	const handleSetDataVariant = useCallback((next: DataVariant) => {
		setDataVariant(next)
		setColorMode((current) => applyDataVariant(getBaseMapMode(current), next))
	}, [])
	const [lastClimateColorMode, setLastClimateColorMode] = useState<ColorMode>(
		initialViewPrefs.lastClimateColorMode,
	)
	useEffect(() => {
		if (isClimateColorMode(colorMode)) setLastClimateColorMode(colorMode)
	}, [colorMode])
	const [nationMode, setNationMode] = useState<NationMapMode>(
		initialViewPrefs.nationMode,
	)
	const [societyMode, setSocietyMode] = useState<SocietyMapMode>(
		initialViewPrefs.societyMode,
	)
	const [lastEconomyMode, setLastEconomyMode] =
		useState<EconomyMapMode>("markets")
	useEffect(() => {
		if (isEconomyMapMode({ colorMode, societyMode }))
			setLastEconomyMode(colorMode === "tradeGoods" ? colorMode : "markets")
	}, [colorMode, societyMode])
	const [religionMode, setReligionMode] = useState<ReligionMapMode>(
		initialViewPrefs.religionMode,
	)
	const [viewMode, setViewMode] = useState<GenesisViewMode>(
		initialViewPrefs.viewMode,
	)
	const [solarSystemViewActive, setSolarSystemViewActive] = useState(
		initialGenerationSession?.solarSystemViewActive ??
			initialViewPrefs.solarSystemViewActive,
	)
	const [solarSystemControlsExpanded, setSolarSystemControlsExpanded] =
		useState(initialViewPrefs.solarSystemControlsExpanded)
	const [showSolarSystemEllipticalOrbits, setShowSolarSystemEllipticalOrbits] =
		useState(initialViewPrefs.showSolarSystemEllipticalOrbits)
	const [showSolarSystemTrueScale, setShowSolarSystemTrueScale] = useState(
		initialViewPrefs.showSolarSystemTrueScale,
	)
	const [showSolarSystemDaylight, setShowSolarSystemDaylight] = useState(
		initialViewPrefs.showSolarSystemDaylight,
	)
	const [showSolarSystemInclination, setShowSolarSystemInclination] = useState(
		initialViewPrefs.showSolarSystemInclination,
	)
	const [showSolarSystemAxialTilt, setShowSolarSystemAxialTilt] = useState(
		initialViewPrefs.showSolarSystemAxialTilt,
	)
	const [showSolarSystemBodyNames, setShowSolarSystemBodyNames] = useState(
		initialViewPrefs.showSolarSystemBodyNames,
	)
	const [showSolarSystemBodyMarkers, setShowSolarSystemBodyMarkers] = useState(
		initialViewPrefs.showSolarSystemBodyMarkers,
	)
	const [solarSystemTrailDegrees, setSolarSystemTrailDegrees] = useState(
		initialViewPrefs.solarSystemTrailDegrees,
	)
	const [mapProjectionLatitude, setMapProjectionLatitude] = useState(
		initialViewPrefs.mapProjectionLatitude,
	)
	const [exportCenterLongitude, setExportCenterLongitude] = useState(
		initialViewPrefs.exportCenterLongitude,
	)
	const [draftMapProjectionLatitude, setDraftMapProjectionLatitude] = useState(
		initialViewPrefs.mapProjectionLatitude,
	)
	const [unitSystem, setUnitSystem] = useState<UnitSystem>(
		initialViewPrefs.unitSystem,
	)

	// Overlay state
	const [showLegend, setShowLegend] = useState(initialViewPrefs.showLegend)
	const [showGrid, setShowGrid] = useState(initialViewPrefs.showGrid)
	const [showWeatherBadges, setShowWeatherBadges] = useState(
		initialViewPrefs.showWeatherBadges,
	)
	const [showNationBorders, setShowNationBorders] = useState(
		initialViewPrefs.showNationBorders,
	)
	const [showDistrictBorders, setShowDistrictBorders] = useState(
		initialViewPrefs.showDistrictBorders,
	)
	const [titleBorderTiers, setTitleBorderTiers] = useState(
		initialViewPrefs.titleBorderTiers,
	)
	const [showClouds, setShowClouds] = useState(initialViewPrefs.showClouds)
	const [showContours, setShowContours] = useState(
		initialViewPrefs.showContours,
	)
	const [showCoastlines, setShowCoastlines] = useState(
		initialViewPrefs.showCoastlines,
	)
	const [showWindArrows, setShowWindArrows] = useState(
		initialViewPrefs.showWindArrows,
	)
	const [showWaterSymbols, setShowWaterSymbols] = useState(
		initialViewPrefs.showWaterSymbols,
	)
	const [showCaves, setShowCaves] = useState(initialViewPrefs.showCaves)
	const [showEruptions, setShowEruptions] = useState(
		initialViewPrefs.showEruptions,
	)
	const [showQuakes, setShowQuakes] = useState(initialViewPrefs.showQuakes)
	const [showLandforms, setShowLandforms] = useState(
		initialViewPrefs.showLandforms,
	)
	const [showTerrainIcons, setShowTerrainIcons] = useState(
		initialViewPrefs.showTerrainIcons,
	)
	const [showParchment, setShowParchment] = useState(
		initialViewPrefs.showParchment,
	)
	const [showHolySites, setShowHolySites] = useState(
		initialViewPrefs.showHolySites,
	)
	const [depositsView, setDepositsView] = useState(
		initialViewPrefs.depositsView,
	)
	const [tradeGoodsView, setTradeGoodsView] = useState(
		initialViewPrefs.tradeGoodsView,
	)
	const [showTradeFlows, setShowTradeFlows] = useState(
		initialViewPrefs.showTradeFlows,
	)
	const [tradeFlowsView, setTradeFlowsView] = useState(
		initialViewPrefs.tradeFlowsView,
	)
	const [showOceanCurrents, setShowOceanCurrents] = useState(
		initialViewPrefs.showOceanCurrents,
	)
	const [showRivers, setShowRivers] = useState(initialViewPrefs.showRivers)
	const [showRiverRegimes, setShowRiverRegimes] = useState(
		initialViewPrefs.showRiverRegimes,
	)
	const [showInfrastructure, setShowInfrastructure] = useState(
		initialViewPrefs.showInfrastructure,
	)
	const [showMigrationRoutes, setShowMigrationRoutes] = useState(
		initialViewPrefs.showMigrationRoutes,
	)
	const [showDisease, setShowDisease] = useState(initialViewPrefs.showDisease)
	const [showArmies, setShowArmies] = useState(initialViewPrefs.showArmies)
	const [labelMode, setLabelMode] = useState<LabelMode>(
		initialViewPrefs.labelMode,
	)
	useEffect(() => {
		setLabelMode((prev) =>
			prev.settlements === showInfrastructure
				? prev
				: { ...prev, settlements: showInfrastructure },
		)
	}, [showInfrastructure])
	const [showElevation, setShowElevation] = useState(
		initialViewPrefs.showElevation,
	)
	const [overlaysExpanded, setOverlaysExpanded] = useState(
		initialViewPrefs.overlaysExpanded,
	)
	const [clockDay, setClockDay] = useState(initialViewPrefs.clockDay)
	const [clockCurrent, setClockCurrent] = useState(
		initialViewPrefs.clockCurrent,
	)
	const [showDaylight, setShowDaylight] = useState(
		initialViewPrefs.showDaylight,
	)
	const [clockMonthMode, setClockMonthMode] = useState<"annual" | "monthly">(
		initialViewPrefs.clockMonthMode === "annual" ? "annual" : "monthly",
	)
	const [clockMonth, setClockMonth] = useState(initialViewPrefs.clockMonth)
	const [clockHour, setClockHour] = useState(initialViewPrefs.clockHour)
	const [clockUseMeridiem, setClockUseMeridiem] = useState(
		initialViewPrefs.clockUseMeridiem,
	)
	const [vegetationSubMode, setVegetationSubMode] = useState<VegetationSubMode>(
		initialViewPrefs.vegetationSubMode,
	)
	const [zoneSubMode, setZoneSubMode] = useState<ZoneSubMode>(
		initialViewPrefs.zoneSubMode,
	)
	const [geologySubMode, setGeologySubMode] = useState<GeologySubMode>(
		initialViewPrefs.geologySubMode,
	)
	const [elevationSubMode, setElevationSubMode] = useState<ElevationSubMode>(
		initialViewPrefs.elevationSubMode,
	)
	const [terrainView, setTerrainView] = useState<TerrainView>(
		initialViewPrefs.terrainView,
	)
	const [dangerSubMode, setDangerSubMode] = useState<DangerSubMode>(
		initialViewPrefs.dangerSubMode,
	)
	const [oceanSubMode, setOceanSubMode] = useState<OceanSubMode>(
		initialViewPrefs.oceanSubMode,
	)

	const [measureMode, setMeasureModeState] = useState<MeasureMode>(
		initialViewPrefs.measureMode,
	)

	const [pathfindingLand, setPathfindingLand] = useState(
		initialViewPrefs.pathfindingLand,
	)
	const [pathfindingSea, setPathfindingSea] = useState(
		initialViewPrefs.pathfindingSea,
	)

	useEffect(() => {
		if (typeof window === "undefined") return
		const prefs: StoredViewPrefs = {
			colorMode,
			lastClimateColorMode,
			nationMode,
			societyMode,
			religionMode,
			viewMode,
			solarSystemViewActive,
			solarSystemControlsExpanded,
			showSolarSystemEllipticalOrbits,
			showSolarSystemTrueScale,
			showSolarSystemDaylight,
			showSolarSystemInclination,
			showSolarSystemAxialTilt,
			showSolarSystemBodyNames,
			showSolarSystemBodyMarkers,
			solarSystemTrailDegrees,
			showLegend,
			showGrid,
			showWeatherBadges,
			showNationBorders,
			showDistrictBorders,
			titleBorderTiers,
			labelMode,
			showElevation,
			showClouds,
			showContours,
			showCoastlines,
			showWindArrows,
			showWaterSymbols,
			showCaves,
			showEruptions,
			showHolySites,
			showQuakes,
			showLandforms,
			showTerrainIcons,
			showParchment,
			depositsView,
			tradeGoodsView,
			tradeFlowsView,
			showTradeFlows,
			showOceanCurrents,
			showRivers,
			showRiverRegimes,
			showInfrastructure,
			showMigrationRoutes,
			showDisease,
			showArmies,
			overlaysExpanded,
			unitSystem,
			mapProjectionLatitude,
			exportCenterLongitude,
			measureMode,
			pathfindingLand,
			pathfindingSea,
			showDaylight,
			clockCurrent,
			clockDay,
			clockHour,
			clockUseMeridiem,
			clockMonthMode,
			clockMonth,
			vegetationSubMode,
			zoneSubMode,
			elevationSubMode,
			geologySubMode,
			oceanSubMode,
			terrainView,
			dangerSubMode,
		}
		window.localStorage.setItem(
			viewPrefsStorageKey,
			serializeStoredViewPrefs(prefs),
		)
		if (!sessionNamespace) return
		window.localStorage.setItem(
			VIEW_PREFS_STORAGE_KEY,
			serializeStoredViewPrefs(
				copySolarSystemOverlayPrefs({
					from: prefs,
					to:
						parseStoredViewPrefs(
							window.localStorage.getItem(VIEW_PREFS_STORAGE_KEY),
						) ?? DEFAULT_VIEW_PREFS,
				}),
			),
		)
	}, [
		colorMode,
		solarSystemViewActive,
		solarSystemControlsExpanded,
		exportCenterLongitude,
		showSolarSystemEllipticalOrbits,
		showSolarSystemTrueScale,
		showSolarSystemDaylight,
		showSolarSystemInclination,
		showSolarSystemAxialTilt,
		showSolarSystemBodyNames,
		showSolarSystemBodyMarkers,
		solarSystemTrailDegrees,
		showDaylight,
		clockCurrent,
		clockDay,
		clockHour,
		clockUseMeridiem,
		clockMonthMode,
		clockMonth,
		vegetationSubMode,
		zoneSubMode,
		elevationSubMode,
		geologySubMode,
		oceanSubMode,
		terrainView,
		dangerSubMode,
		lastClimateColorMode,
		mapProjectionLatitude,
		nationMode,
		overlaysExpanded,
		societyMode,
		religionMode,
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
		labelMode,
		showElevation,
		showRivers,
		showRiverRegimes,
		showClouds,
		showContours,
		showCoastlines,
		showWindArrows,
		showWaterSymbols,
		showCaves,
		showEruptions,
		showHolySites,
		showQuakes,
		showLandforms,
		showTerrainIcons,
		showParchment,
		depositsView,
		tradeGoodsView,
		tradeFlowsView,
		showTradeFlows,
		showOceanCurrents,
		unitSystem,
		viewMode,
		measureMode,
		pathfindingLand,
		pathfindingSea,
		viewPrefsStorageKey,
		sessionNamespace,
	])

	return {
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
		setDataVariant,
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
		setShowClouds,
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
		setShowSolarSystemDaylight,
		setShowSolarSystemEllipticalOrbits,
		setShowSolarSystemTrueScale,
		setShowSolarSystemInclination,
		setShowWindArrows,
		setShowWaterSymbols,
		setShowCaves,
		setShowEruptions,
		setShowHolySites,
		setShowQuakes,
		setShowLandforms,
		setShowTerrainIcons,
		setShowParchment,
		setDepositsView,
		setTradeGoodsView,
		setTradeFlowsView,
		setShowTradeFlows,
		setSolarSystemControlsExpanded,
		setSolarSystemTrailDegrees,
		setSolarSystemViewActive,
		setTerrainView,
		setUnitSystem,
		setVegetationSubMode,
		setViewMode,
		showClouds,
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
		showSolarSystemDaylight,
		showSolarSystemEllipticalOrbits,
		showSolarSystemTrueScale,
		showSolarSystemInclination,
		showWindArrows,
		showWaterSymbols,
		showCaves,
		showEruptions,
		showHolySites,
		showQuakes,
		showLandforms,
		showTerrainIcons,
		showParchment,
		depositsView,
		tradeGoodsView,
		tradeFlowsView,
		showTradeFlows,
		solarSystemControlsExpanded,
		solarSystemTrailDegrees,
		solarSystemViewActive,
		terrainView,
		unitSystem,
		vegetationSubMode,
		viewMode,
	}
}
