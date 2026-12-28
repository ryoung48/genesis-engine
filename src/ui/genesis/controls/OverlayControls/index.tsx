import React from "react"
import { fadeVisibilityClassName } from "@/ui/components/animations/fade"
import { CopyButton } from "@/ui/components/composites/CopyButton"
import { FloatingPanel } from "@/ui/components/composites/FloatingPanel"
import { PanelHeader } from "@/ui/components/composites/PanelHeader"
import { IconButton } from "@/ui/components/primitives/IconButton"
import { DetailsIcon } from "@/ui/components/primitives/icons/DetailsIcon"
import { GearIcon } from "@/ui/components/primitives/icons/GearIcon"
import { RefreshIcon } from "@/ui/components/primitives/icons/RefreshIcon"
import { TransferUpIcon } from "@/ui/components/primitives/icons/TransferUpIcon"
import { SegmentedControl } from "@/ui/components/primitives/SegmentedControl"
import { Tooltip } from "@/ui/components/primitives/Tooltip"
import {
	getAvailableVariants,
	getBaseMapMode,
} from "@/ui/genesis/shared/data-variant"
import { ClimateSection } from "./ClimateSection"
import { ClockSection } from "./ClockSection"
import { EconomyModeSection } from "./EconomyModeSection"
import { GeographySection } from "./GeographySection"
import { MeasureSection, MeasureToggle } from "./MeasureSection"
import { NationsModeSection } from "./NationsModeSection"
import { PopulationModeSection } from "./PopulationModeSection"
import { TerrainModeSection } from "./TerrainModeSection"
import type { OverlayControlsProps, SettingsSection } from "./types"
import {
	MapProjectionControls,
	MapViewControls,
	ViewExportSection,
} from "./ViewExportSection"

export type {
	DangerSubMode,
	ExportWidthPreset,
	LabelMode,
	MeasureMode,
	VegetationSubMode,
	ZoneSubMode,
} from "./types"

export const OverlayControls: React.FC<OverlayControlsProps> = ({
	overlaysExpanded,
	setOverlaysExpanded,
	measureMode,
	setMeasureMode,
	pathfindingLand,
	setPathfindingLand,
	pathfindingSea,
	setPathfindingSea,
	pathfindingResult,
	showRivers,
	setShowRivers,
	showRiverRegimes,
	setShowRiverRegimes,
	showClouds,
	setShowClouds,
	showContours,
	showCoastlines,
	setShowContours,
	setShowCoastlines,
	showWindArrows,
	setShowWindArrows,
	showWaterSymbols,
	setShowWaterSymbols,
	hasGroundwater,
	hasKarst,
	showCaves,
	setShowCaves,
	hasDeposits,
	depositsView,
	setDepositsView,
	tradeGoodsView,
	setTradeGoodsView,
	tradeFlowsView,
	setTradeFlowsView,
	hasMarkets,
	showTradeFlows,
	setShowTradeFlows,
	showOceanCurrents,
	setShowOceanCurrents,
	showLegend,
	setShowLegend,
	showGrid,
	setShowGrid,
	showWeatherBadges,
	setShowWeatherBadges,
	showNationBorders,
	showDistrictBorders,
	setShowNationBorders,
	setShowDistrictBorders,
	titleBorderTiers,
	setTitleBorderTiers,
	nationMode,
	setNationMode,
	populationMode,
	setPopulationMode,
	availablePopulationModes,
	religionMode,
	setReligionMode,
	labelMode,
	setLabelMode,
	showElevation,
	setShowElevation,
	showInfrastructure,
	setShowInfrastructure,
	showMigrationRoutes,
	setShowMigrationRoutes,
	hasDisease,
	showDisease,
	setShowDisease,
	showArmies,
	setShowArmies,
	viewMode,
	setViewMode,
	unitSystem,
	setUnitSystem,
	mapProjectionLatitude,
	draftMapProjectionLatitude,
	setDraftMapProjectionLatitude,
	setMapProjectionLatitude,
	colorMode,
	setColorMode,
	dataVariant,
	setDataVariant,
	clockCurrent,
	setClockCurrent,
	clockMonthMode,
	setClockMonthMode,
	clockMonth,
	setClockMonth,
	clockDay,
	setClockDay,
	clockHour = 12,
	setClockHour = () => undefined,
	clockUseMeridiem = false,
	setClockUseMeridiem = () => undefined,
	hoursPerDay = 24,
	tidallyLocked = false,
	daysPerYear,
	vegetationSubMode,
	setVegetationSubMode,
	setZoneSubMode,
	elevationSubMode,
	setElevationSubMode,
	setGeologySubMode,
	setOceanSubMode,
	setDangerSubMode,
	hasCycloneRisk,
	hasTornadoRisk,
	hasTidalRisk,
	showEruptions,
	showHolySites,
	setShowEruptions,
	setShowHolySites,
	showQuakes,
	setShowQuakes,
	hasLandforms,
	showLandforms,
	setShowLandforms,
	showTerrainIcons,
	setShowTerrainIcons,
	showParchment,
	setShowParchment,
	exportWidthPreset,
	setExportWidthPreset,
	exportCenterLongitude,
	setExportCenterLongitude,
	exportDisabled,
	exportBusy,
	exportProgress,
	exportError,
	onExport,
	onReset,
	generationPanelOpen,
	onToggleGenerationPanel,
	showDaylight = false,
	setShowDaylight,
	onEnterSolarSystem,
	isEarthImport = false,
}) => {
	const [settingsSection, setSettingsSection] =
		React.useState<SettingsSection>("layers")
	const availableVariants = getAvailableVariants(colorMode)
	const showDataSettings = isEarthImport && availableVariants.length > 1
	const baseColorMode = getBaseMapMode(colorMode)
	const commitMapProjectionLatitude = (
		event:
			| React.PointerEvent<HTMLInputElement>
			| React.KeyboardEvent<HTMLInputElement>
			| React.FocusEvent<HTMLInputElement>,
	) => {
		const nextValue = Number(event.currentTarget.value)
		if (!Number.isFinite(nextValue) || nextValue === mapProjectionLatitude)
			return
		setMapProjectionLatitude(nextValue)
	}
	const headerAction = (
		<div className="flex items-center gap-1">
			{onReset && (
				<Tooltip content="Reset to defaults" position="top">
					<IconButton
						onClick={onReset}
						aria-label="Reset to defaults"
						tone="overlay"
						shape="pill"
						size="compact"
						className="shadow-none"
					>
						<RefreshIcon className="h-3.5 w-3.5" />
					</IconButton>
				</Tooltip>
			)}
			{onEnterSolarSystem && (
				<Tooltip content="Solar system view" position="top">
					<IconButton
						onClick={onEnterSolarSystem}
						aria-label="Solar system view"
						tone="overlay"
						shape="pill"
						size="compact"
						className="shadow-none"
					>
						<TransferUpIcon className="h-3.5 w-3.5" />
					</IconButton>
				</Tooltip>
			)}
		</div>
	)

	return (
		<div className="pointer-events-none absolute inset-0 z-20 [container-type:size]">
			<div className="hidden" aria-hidden="true">
				<CopyButton text="" disabled tone="overlay" size="sm" />
			</div>
			<div className="absolute top-3 left-3 pointer-events-auto">
				{!generationPanelOpen && onToggleGenerationPanel && (
					<Tooltip content="Show generation panel" position="bottom">
						<IconButton
							onClick={onToggleGenerationPanel}
							tone="overlay"
							size="sm"
						>
							<DetailsIcon className="h-4 w-4 text-white" />
						</IconButton>
					</Tooltip>
				)}
			</div>
			<div className="absolute bottom-3 left-3 flex flex-col items-start gap-2">
				<div
					className={fadeVisibilityClassName(
						overlaysExpanded,
						"pointer-events-none absolute bottom-full left-0 z-10 mb-2",
					)}
				>
					<div
						inert={!overlaysExpanded}
						className={
							overlaysExpanded ? "pointer-events-auto" : "pointer-events-none"
						}
					>
						<FloatingPanel
							interactive={overlaysExpanded}
							className="flex max-h-[calc(100cqh-3.5rem)] w-64 max-w-[calc(100cqw-1.5rem)] flex-col"
							padding="sm"
						>
							<PanelHeader
								title="Settings"
								tone="overlay"
								action={headerAction}
								className="mb-1.5 shrink-0"
							/>
							<div className="min-h-0 space-y-2 overflow-y-auto overscroll-contain">
								<MapProjectionControls
									viewMode={viewMode}
									showLegend={showLegend}
									setShowLegend={setShowLegend}
									showGrid={showGrid}
									setShowGrid={setShowGrid}
									draftMapProjectionLatitude={draftMapProjectionLatitude}
									setDraftMapProjectionLatitude={setDraftMapProjectionLatitude}
									commitMapProjectionLatitude={commitMapProjectionLatitude}
								/>
								{measureMode === "pathfinding" && (
									<MeasureSection
										pathfindingLand={pathfindingLand}
										setPathfindingLand={setPathfindingLand}
										pathfindingSea={pathfindingSea}
										setPathfindingSea={setPathfindingSea}
										pathfindingResult={pathfindingResult}
										unitSystem={unitSystem}
									/>
								)}
								<SegmentedControl<SettingsSection>
									options={[
										...(colorMode !== "timezone"
											? [{ value: "layers" as const, label: "Layers" }]
											: []),
										{ value: "clock", label: "Clock" },
										...(showDataSettings
											? [{ value: "data" as const, label: "Data" }]
											: []),
										{ value: "export", label: "Export" },
									]}
									value={settingsSection}
									onChange={(section) =>
										setSettingsSection(
											section === settingsSection ? "none" : section,
										)
									}
									tone="overlay"
									size="xs"
									fullWidth
								/>
								{settingsSection === "layers" && colorMode !== "timezone" && (
									<>
										<TerrainModeSection
											colorMode={colorMode}
											setColorMode={setColorMode}
											elevationSubMode={elevationSubMode}
											setElevationSubMode={setElevationSubMode}
											vegetationSubMode={vegetationSubMode}
											setVegetationSubMode={setVegetationSubMode}
											setGeologySubMode={setGeologySubMode}
											setOceanSubMode={setOceanSubMode}
											setDangerSubMode={setDangerSubMode}
											showEruptions={showEruptions}
											setShowEruptions={setShowEruptions}
											showQuakes={showQuakes}
											setShowQuakes={setShowQuakes}
											hasLandforms={hasLandforms}
											showLandforms={showLandforms}
											setShowLandforms={setShowLandforms}
											showTerrainIcons={showTerrainIcons}
											setShowTerrainIcons={setShowTerrainIcons}
											showParchment={showParchment}
											setShowParchment={setShowParchment}
											hasTidalRange={hasTidalRisk}
											hasKarst={hasKarst}
											hasDeposits={hasDeposits}
											showCaves={showCaves}
											setShowCaves={setShowCaves}
											depositsView={depositsView}
											setDepositsView={setDepositsView}
											hasGroundwater={hasGroundwater}
											showWaterSymbols={showWaterSymbols}
											setShowWaterSymbols={setShowWaterSymbols}
											showRivers={showRivers}
											setShowRivers={setShowRivers}
											showRiverRegimes={showRiverRegimes}
											setShowRiverRegimes={setShowRiverRegimes}
											showOceanCurrents={showOceanCurrents}
											setShowOceanCurrents={setShowOceanCurrents}
											showElevation={showElevation}
											setShowElevation={setShowElevation}
											showContours={showContours}
											setShowContours={setShowContours}
											showCoastlines={showCoastlines}
											setShowCoastlines={setShowCoastlines}
										/>
										<ClimateSection
											colorMode={colorMode}
											setZoneSubMode={setZoneSubMode}
											hasCycloneRisk={hasCycloneRisk}
											hasTornadoRisk={hasTornadoRisk}
											baseColorMode={baseColorMode}
											setColorMode={setColorMode}
											showWeatherBadges={showWeatherBadges}
											setShowWeatherBadges={setShowWeatherBadges}
											showWindArrows={showWindArrows}
											setShowWindArrows={setShowWindArrows}
											showClouds={showClouds}
											setShowClouds={setShowClouds}
										/>
										<NationsModeSection
											colorMode={colorMode}
											nationMode={nationMode}
											setNationMode={setNationMode}
											titleBorderTiers={titleBorderTiers}
											setTitleBorderTiers={setTitleBorderTiers}
											showNationBorders={showNationBorders}
											setShowNationBorders={setShowNationBorders}
											showDistrictBorders={showDistrictBorders}
											setShowDistrictBorders={setShowDistrictBorders}
											showInfrastructure={showInfrastructure}
											setShowInfrastructure={setShowInfrastructure}
											showArmies={showArmies}
											setShowArmies={setShowArmies}
											labelMode={labelMode}
											setLabelMode={setLabelMode}
											isEarthImport={isEarthImport}
										/>
										<PopulationModeSection
											colorMode={colorMode}
											societyMode={populationMode}
											setSocietyMode={setPopulationMode}
											availableModes={availablePopulationModes}
											showMigrationRoutes={showMigrationRoutes}
											setShowMigrationRoutes={setShowMigrationRoutes}
											hasDisease={hasDisease}
											showDisease={showDisease}
											setShowDisease={setShowDisease}
											religionMode={religionMode}
											setReligionMode={setReligionMode}
											labelMode={labelMode}
											setLabelMode={setLabelMode}
											showHolySites={showHolySites}
											setShowHolySites={setShowHolySites}
										/>
										<EconomyModeSection
											colorMode={colorMode}
											populationMode={populationMode}
											tradeGoodsView={tradeGoodsView}
											setTradeGoodsView={setTradeGoodsView}
											tradeFlowsView={tradeFlowsView}
											setTradeFlowsView={setTradeFlowsView}
											hasMarkets={hasMarkets}
											showTradeFlows={showTradeFlows}
											setShowTradeFlows={setShowTradeFlows}
										/>
									</>
								)}
								{settingsSection === "clock" && (
									<ClockSection
										clockCurrent={clockCurrent}
										setClockCurrent={setClockCurrent}
										clockMonthMode={clockMonthMode}
										setClockMonthMode={setClockMonthMode}
										clockMonth={clockMonth}
										setClockMonth={setClockMonth}
										clockDay={clockDay}
										setClockDay={setClockDay}
										clockHour={clockHour}
										setClockHour={setClockHour}
										clockUseMeridiem={clockUseMeridiem}
										setClockUseMeridiem={setClockUseMeridiem}
										hoursPerDay={hoursPerDay}
										tidallyLocked={tidallyLocked}
										daysPerYear={daysPerYear}
										showDaylight={showDaylight}
										setShowDaylight={setShowDaylight}
									/>
								)}
								{settingsSection === "data" && showDataSettings && (
									<GeographySection
										availableVariants={availableVariants}
										dataVariant={dataVariant}
										setDataVariant={setDataVariant}
									/>
								)}
								{settingsSection === "export" && (
									<ViewExportSection
										exportWidthPreset={exportWidthPreset}
										setExportWidthPreset={setExportWidthPreset}
										exportCenterLongitude={exportCenterLongitude}
										setExportCenterLongitude={setExportCenterLongitude}
										exportDisabled={exportDisabled}
										exportBusy={exportBusy}
										exportProgress={exportProgress}
										exportError={exportError}
										onExport={onExport}
									/>
								)}
							</div>
							<MapViewControls
								viewMode={viewMode}
								setViewMode={setViewMode}
								measureToggle={
									<MeasureToggle
										measureMode={measureMode}
										setMeasureMode={setMeasureMode}
									/>
								}
								unitSystem={unitSystem}
								setUnitSystem={setUnitSystem}
							/>
						</FloatingPanel>
					</div>
				</div>
				<div className="flex items-center gap-2 pointer-events-auto">
					<Tooltip
						content={overlaysExpanded ? "Hide settings" : "Show settings"}
						position="top"
					>
						<IconButton
							onClick={() => setOverlaysExpanded((value) => !value)}
							aria-label="Settings"
							aria-expanded={overlaysExpanded}
							tone="overlay"
							selected={overlaysExpanded}
							shape="rounded"
							size="sm"
							className="shadow-lg backdrop-blur-md"
						>
							<GearIcon className="h-4 w-4" />
						</IconButton>
					</Tooltip>
				</div>
			</div>
		</div>
	)
}
