import { useCallback, useEffect, useState } from "react"
import type {
	ClimateSubMode,
	LabelMode,
	MeasureMode,
	TopographySubMode,
	VegetationSubMode,
} from "@/ui/genesis/controls/OverlayControls"
import type { DangerSubMode } from "@/ui/genesis/controls/OverlayControls/types"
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
	NationMapMode,
	ReligionMapMode,
	SocietyMapMode,
} from "@/ui/genesis/shared/map-modes"
import {
	type EconomyMapMode,
	getMapModePrimary,
	isEconomyMapMode,
	syncLabelModeToMapMode,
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
	const [geographyMode, setGeographyMode] = useState<ColorMode>(
		initialViewPrefs.geographyMode,
	)
	const [lastSocietyColorMode, setLastSocietyColorMode] = useState<ColorMode>(
		initialViewPrefs.lastSocietyColorMode,
	)
	useEffect(() => {
		if (getMapModePrimary(colorMode) === "society")
			setLastSocietyColorMode(colorMode)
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
			setLastEconomyMode(
				colorMode === "rawMaterials" ? "rawMaterials" : "markets",
			)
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
	const [showWireframe, setShowWireframe] = useState(
		initialViewPrefs.showWireframe,
	)
	const [showGrid, setShowGrid] = useState(initialViewPrefs.showGrid)
	const [showCoordinateTicks, setShowCoordinateTicks] = useState(
		initialViewPrefs.showCoordinateTicks,
	)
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
	const [depositsView, setDepositsView] = useState(
		initialViewPrefs.depositsView,
	)
	const [tradeGoodsView, setTradeGoodsView] = useState(
		initialViewPrefs.tradeGoodsView,
	)
	const [showOceanCurrents, setShowOceanCurrents] = useState(
		initialViewPrefs.showOceanCurrents,
	)
	const [showRivers, setShowRivers] = useState(initialViewPrefs.showRivers)
	const [showInfrastructure, setShowInfrastructure] = useState(
		initialViewPrefs.showInfrastructure,
	)
	const [showMigrationRoutes, setShowMigrationRoutes] = useState(
		initialViewPrefs.showMigrationRoutes,
	)
	const [labelMode, setLabelMode] = useState<LabelMode>(
		initialViewPrefs.labelMode,
	)
	useEffect(() => {
		setLabelMode((prev) =>
			syncLabelModeToMapMode({
				labelMode: prev,
				colorMode,
				nationMode,
				societyMode,
			}),
		)
	}, [nationMode, colorMode, societyMode])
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
	const [climateSubMode, setClimateSubMode] = useState<ClimateSubMode>(
		initialViewPrefs.climateSubMode,
	)
	const [elevationSubMode, setElevationSubMode] = useState<ElevationSubMode>(
		initialViewPrefs.elevationSubMode,
	)
	const [topographySubMode, setTopographySubMode] = useState<TopographySubMode>(
		initialViewPrefs.topographySubMode,
	)
	const [dangerSubMode, setDangerSubMode] = useState<DangerSubMode>(
		initialViewPrefs.dangerSubMode,
	)
	const [debugMapModes, setDebugMapModes] = useState(
		initialViewPrefs.debugMapModes,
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
			geographyMode,
			lastSocietyColorMode,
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
			showWireframe,
			showGrid,
			showCoordinateTicks,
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
			depositsView,
			tradeGoodsView,
			showOceanCurrents,
			showRivers,
			showInfrastructure,
			showMigrationRoutes,
			overlaysExpanded,
			unitSystem,
			mapProjectionLatitude,
			exportCenterLongitude,
			debugMapModes,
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
			climateSubMode,
			elevationSubMode,
			topographySubMode,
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
		climateSubMode,
		elevationSubMode,
		topographySubMode,
		dangerSubMode,
		debugMapModes,
		geographyMode,
		lastSocietyColorMode,
		mapProjectionLatitude,
		nationMode,
		overlaysExpanded,
		societyMode,
		religionMode,
		showGrid,
		showCoordinateTicks,
		showWeatherBadges,
		showInfrastructure,
		showMigrationRoutes,
		showNationBorders,
		showDistrictBorders,
		titleBorderTiers,
		labelMode,
		showElevation,
		showRivers,
		showClouds,
		showContours,
		showCoastlines,
		showWindArrows,
		showWaterSymbols,
		showCaves,
		depositsView,
		tradeGoodsView,
		showOceanCurrents,
		showWireframe,
		unitSystem,
		viewMode,
		measureMode,
		pathfindingLand,
		pathfindingSea,
		viewPrefsStorageKey,
		sessionNamespace,
	])

	return {
		climateSubMode,
		clockCurrent,
		clockDay,
		clockHour,
		clockMonth,
		clockMonthMode,
		clockUseMeridiem,
		colorMode,
		dangerSubMode,
		dataVariant,
		debugMapModes,
		draftMapProjectionLatitude,
		elevationSubMode,
		exportCenterLongitude,
		geographyMode,
		lastSocietyColorMode,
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
		setClimateSubMode,
		setClockCurrent,
		setClockDay,
		setClockHour,
		setClockMonth,
		setClockMonthMode,
		setClockUseMeridiem,
		setColorMode,
		setDangerSubMode,
		setDataVariant,
		setDebugMapModes,
		setDraftMapProjectionLatitude,
		setElevationSubMode,
		setExportCenterLongitude,
		setGeographyColorMode,
		setGeographyMode,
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
		setShowGrid,
		setShowCoordinateTicks,
		setShowWeatherBadges,
		setShowInfrastructure,
		setShowMigrationRoutes,
		setShowNationBorders,
		setShowDistrictBorders,
		setTitleBorderTiers,
		setShowOceanCurrents,
		setShowRivers,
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
		setDepositsView,
		setTradeGoodsView,
		setShowWireframe,
		setSolarSystemControlsExpanded,
		setSolarSystemTrailDegrees,
		setSolarSystemViewActive,
		setTopographySubMode,
		setUnitSystem,
		setVegetationSubMode,
		setViewMode,
		showClouds,
		showContours,
		showCoastlines,
		showDaylight,
		showElevation,
		showGrid,
		showCoordinateTicks,
		showWeatherBadges,
		showInfrastructure,
		showMigrationRoutes,
		showNationBorders,
		showDistrictBorders,
		titleBorderTiers,
		showOceanCurrents,
		showRivers,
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
		depositsView,
		tradeGoodsView,
		showWireframe,
		solarSystemControlsExpanded,
		solarSystemTrailDegrees,
		solarSystemViewActive,
		topographySubMode,
		unitSystem,
		vegetationSubMode,
		viewMode,
	}
}
