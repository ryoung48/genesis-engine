import type { GenesisViewMode } from "@/ui/genesis/renderer"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import type { DataVariant } from "@/ui/genesis/shared/data-variant"
import type { DepositsView } from "@/ui/genesis/shared/deposits-view/types"
import type {
	ManufacturesView,
	ManufacturesViewOption,
} from "@/ui/genesis/shared/manufactures-view/types"
import type {
	ElevationSubMode,
	GeologySubMode,
	NationMapMode,
	OceanSubMode,
	ReligionMapMode,
	SocietyMapMode,
	TerrainView,
	TitleBorderTier,
} from "@/ui/genesis/shared/map-modes"
import type { TradeFlowsView } from "@/ui/genesis/shared/trade-flows/types"
import type { TradeGoodsView } from "@/ui/genesis/shared/trade-goods-view/types"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"

export type MeasureMode = "off" | "ruler" | "pathfinding"
export type DangerSubMode = "earthquake" | "volcanic"
export type VegetationSubMode = "natural" | "maps" | "satellite"
export type ZoneSubMode = "basic" | "pasta" | "koppen"
export type ExportWidthPreset = "4096" | "8192" | "16384" | "32768"
export interface LabelMode {
	nations: boolean
	dynasty: boolean
	settlements: boolean
	culture: boolean
	heritage: boolean
	religion: boolean
	sigils: boolean
	script: boolean
	heraldry: boolean
}

export type SettingsSection = "none" | "layers" | "clock" | "data" | "export"

export interface OverlayControlsProps {
	overlaysExpanded: boolean
	setOverlaysExpanded: (v: boolean | ((prev: boolean) => boolean)) => void
	measureMode: MeasureMode
	setMeasureMode: (v: MeasureMode) => void
	pathfindingLand: boolean
	setPathfindingLand: (v: boolean) => void
	pathfindingSea: boolean
	setPathfindingSea: (v: boolean) => void
	pathfindingResult: {
		distanceKm: number
		landKm: number
		seaKm: number
		travelDays: number
	} | null
	showRivers: boolean
	setShowRivers: (v: boolean) => void
	showClouds: boolean
	setShowClouds: (v: boolean) => void
	showContours: boolean
	setShowContours: (v: boolean) => void
	showCoastlines: boolean
	setShowCoastlines: (v: boolean) => void
	showWindArrows: boolean
	setShowWindArrows: (v: boolean) => void
	showWaterSymbols: boolean
	setShowWaterSymbols: (v: boolean) => void
	hasGroundwater: boolean
	hasShore: boolean
	hasKarst: boolean
	hasRock: boolean
	showCaves: boolean
	setShowCaves: (v: boolean) => void
	hasDeposits: boolean
	depositsView: DepositsView
	setDepositsView: (v: DepositsView) => void
	tradeGoodsView: TradeGoodsView
	manufacturesView: ManufacturesView
	setTradeGoodsView: (v: TradeGoodsView) => void
	setManufacturesView: (v: ManufacturesView) => void
	tradeFlowsView: ManufacturesView
	setTradeFlowsView: (v: ManufacturesView) => void
	tradeFlowsMode: TradeFlowsView
	setTradeFlowsMode: (v: TradeFlowsView) => void
	showOceanCurrents: boolean
	setShowOceanCurrents: (v: boolean) => void
	showGrid: boolean
	showWeatherBadges: boolean
	setShowWeatherBadges: (v: boolean) => void
	setShowGrid: (v: boolean) => void
	showNationBorders: boolean
	showDistrictBorders: boolean
	setShowNationBorders: (v: boolean) => void
	setShowDistrictBorders: (v: boolean) => void
	titleBorderTiers: readonly TitleBorderTier[]
	setTitleBorderTiers: (tiers: TitleBorderTier[]) => void
	nationMode: NationMapMode
	setNationMode: (v: NationMapMode) => void
	populationMode: SocietyMapMode
	setPopulationMode: (v: SocietyMapMode) => void
	availablePopulationModes: ReadonlyArray<SocietyMapMode>
	religionMode: ReligionMapMode
	setReligionMode: (v: ReligionMapMode) => void
	labelMode: LabelMode
	setLabelMode: (v: LabelMode) => void
	showElevation: boolean
	setShowElevation: (v: boolean) => void
	showInfrastructure: boolean
	setShowInfrastructure: (v: boolean) => void
	showMigrationRoutes: boolean
	setShowMigrationRoutes: (v: boolean) => void
	viewMode: GenesisViewMode
	setViewMode: (v: GenesisViewMode) => void
	unitSystem: UnitSystem
	setUnitSystem: (v: UnitSystem) => void
	mapProjectionLatitude: number
	draftMapProjectionLatitude: number
	setDraftMapProjectionLatitude: (v: number) => void
	setMapProjectionLatitude: (v: number) => void
	colorMode: ColorMode
	setColorMode: (v: ColorMode) => void
	dataVariant: DataVariant
	setDataVariant: (v: DataVariant) => void
	clockCurrent: boolean
	setClockCurrent: (v: boolean) => void
	clockMonthMode: "annual" | "monthly"
	setClockMonthMode: (v: "annual" | "monthly") => void
	clockMonth: number
	setClockMonth: (v: number) => void
	clockDay: number
	setClockDay: (v: number) => void
	clockHour?: number
	setClockHour?: (v: number) => void
	clockUseMeridiem?: boolean
	setClockUseMeridiem?: (v: boolean) => void
	hoursPerDay?: number
	tidallyLocked?: boolean
	daysPerYear: number
	vegetationSubMode: VegetationSubMode
	setVegetationSubMode: (v: VegetationSubMode) => void
	zoneSubMode: ZoneSubMode
	setZoneSubMode: (v: ZoneSubMode) => void
	elevationSubMode: ElevationSubMode
	setElevationSubMode: (v: ElevationSubMode) => void
	setTerrainView: (v: TerrainView) => void
	geologySubMode: GeologySubMode
	setGeologySubMode: (v: GeologySubMode) => void
	oceanSubMode: OceanSubMode
	setOceanSubMode: (v: OceanSubMode) => void
	dangerSubMode: DangerSubMode
	setDangerSubMode: (v: DangerSubMode) => void
	hasCycloneRisk: boolean
	hasTornadoRisk: boolean
	hasTidalRisk: boolean
	hasHazards: boolean
	showEruptions: boolean
	setShowEruptions: (v: boolean) => void
	showQuakes: boolean
	setShowQuakes: (v: boolean) => void
	exportWidthPreset: ExportWidthPreset
	setExportWidthPreset: (v: ExportWidthPreset) => void
	exportCenterLongitude: number
	setExportCenterLongitude: (v: number) => void
	exportDisabled: boolean
	exportBusy: boolean
	exportProgress: { percent: number; label: string } | null
	exportError?: string | null
	onExport: () => void
	onReset?: () => void
	generationPanelOpen?: boolean
	onToggleGenerationPanel?: () => void
	showDaylight?: boolean
	setShowDaylight?: (v: boolean) => void
	onEnterSolarSystem?: () => void
	isEarthImport?: boolean
	hasMarkets: boolean
	hasManufactures: boolean
	manufacturesOptions: ManufacturesViewOption[]
	tradeFlowsOptions: ManufacturesViewOption[]
}

export interface EconomyModeSectionProps {
	colorMode: ColorMode
	populationMode: SocietyMapMode
	setPopulationMode: (value: SocietyMapMode) => void
	setColorMode: (value: ColorMode) => void
	hasMarkets: boolean
	hasManufactures: boolean
	isEarthImport: boolean
	tradeGoodsView: TradeGoodsView
	manufacturesView: ManufacturesView
	setTradeGoodsView: (value: TradeGoodsView) => void
	setManufacturesView: (value: ManufacturesView) => void
	manufacturesOptions: ManufacturesViewOption[]
	tradeFlowsView: ManufacturesView
	setTradeFlowsView: (value: ManufacturesView) => void
	tradeFlowsMode: TradeFlowsView
	setTradeFlowsMode: (value: TradeFlowsView) => void
	tradeFlowsOptions: ManufacturesViewOption[]
}

export interface SwatchDropdownOption<T extends string> {
	value: T
	label: string
	rgb: [number, number, number] | null
}

export interface SwatchDropdownProps<T extends string> {
	label: string
	options: readonly SwatchDropdownOption<T>[]
	value: T
	onChange: (v: T) => void
}

export interface PopulationModeSectionProps {
	colorMode: ColorMode
	societyMode: SocietyMapMode
	setSocietyMode: (value: SocietyMapMode) => void
	availableModes: ReadonlyArray<SocietyMapMode>
	showMigrationRoutes: boolean
	setShowMigrationRoutes: (value: boolean) => void
	religionMode: ReligionMapMode
	setReligionMode: (value: ReligionMapMode) => void
	labelMode: LabelMode
	setLabelMode: (value: LabelMode) => void
}

export interface ManufacturesModeSectionProps {
	label: string
	manufacturesView: ManufacturesView
	setManufacturesView: (value: ManufacturesView) => void
	options: ManufacturesViewOption[]
}
