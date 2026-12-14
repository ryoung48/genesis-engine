import type {
	DangerSubMode,
	VegetationSubMode,
	ZoneSubMode,
} from "@/ui/genesis/controls/OverlayControls/types"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import type {
	EconomyMapMode,
	ElevationSubMode,
	GeologySubMode,
	OceanSubMode,
	TerrainView,
} from "@/ui/genesis/shared/map-modes"

export interface ResolveSubModeParams {
	lastClimateColorMode: ColorMode
	baseMode: ColorMode
	vegetationSubMode: VegetationSubMode
	elevationSubMode: ElevationSubMode
	geologySubMode: GeologySubMode
	oceanSubMode: OceanSubMode
	dangerSubMode: DangerSubMode
	terrainView: TerrainView
}

import type {
	NationMapMode,
	SocietyMapMode,
} from "@/ui/genesis/shared/map-modes"
export interface ModeBarProps {
	colorMode: ColorMode
	setColorMode: (v: ColorMode) => void
	lastClimateColorMode: ColorMode
	lastEconomyMode: EconomyMapMode
	nationMode: NationMapMode
	setNationMode: (v: NationMapMode) => void
	societyMode: SocietyMapMode
	setSocietyMode: (v: SocietyMapMode) => void
	hasMarkets: boolean
	hasManufactures: boolean
	hasTimezones: boolean
	vegetationSubMode: VegetationSubMode
	elevationSubMode: ElevationSubMode
	geologySubMode: GeologySubMode
	oceanSubMode: OceanSubMode
	dangerSubMode: DangerSubMode
	terrainView: TerrainView
	// [JUSTIFICATION] Non-Earth callers use the procedural options.
	isEarthImport?: boolean
}

export interface ChildModeRowProps<T extends string> {
	options: ReadonlyArray<readonly [T, string]>
	value: T
	onChange: (value: T) => void
}

export interface ChildModeBarProps {
	colorMode: ColorMode
	setColorMode: (v: ColorMode) => void
	nationMode: NationMapMode
	setNationMode: (v: NationMapMode) => void
	societyMode: SocietyMapMode
	setSocietyMode: (v: SocietyMapMode) => void
	availablePopulationModes: ReadonlyArray<SocietyMapMode>
	setTerrainView: (v: TerrainView) => void
	elevationSubMode: ElevationSubMode
	vegetationSubMode: VegetationSubMode
	geologySubMode: GeologySubMode
	oceanSubMode: OceanSubMode
	dangerSubMode: DangerSubMode
	zoneSubMode: ZoneSubMode
	hasGroundwater: boolean
	hasShore: boolean
	hasRock: boolean
	hasHazards: boolean
	hasCycloneRisk: boolean
	hasTornadoRisk: boolean
	hasMarkets: boolean
	hasManufactures: boolean
	isEarthImport: boolean
}

import type React from "react"
export interface SimulationControlsProps {
	selectedTimeMs: number
	minTimeMs: number
	maxTimeMs: number
	onTimeChange: (timeMs: number) => void
	// [JUSTIFICATION] Callers may use the shared control defaults.
	floating?: boolean
	// [JUSTIFICATION] Callers may use the shared control defaults.
	onPlayPause?: () => void
	// [JUSTIFICATION] Callers may use the shared control defaults.
	simPlaying?: boolean
	// [JUSTIFICATION] Callers may use the shared control defaults.
	formatLabel?: (timeValue: number) => string
	// [JUSTIFICATION] Callers may use the shared control defaults.
	stepValue?: number
	// [JUSTIFICATION] Callers may use the shared control defaults.
	extraControls?: React.ReactNode
	// [JUSTIFICATION] Annual producers override the default month labels.
	stepLabels?: { previous: string; next: string; slider: string }
	// [JUSTIFICATION] Callers may use the shared control defaults.
	playPauseLabels?: {
		play: string
		pause: string
	}
}

export interface ClampTimelineTimeParams {
	timeMs: number
	minTimeMs: number
	maxTimeMs: number
}
