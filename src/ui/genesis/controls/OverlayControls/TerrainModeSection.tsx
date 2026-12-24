import React from "react"
import { ToggleRow } from "@/ui/components/primitives/ToggleRow"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import {
	applyDataVariant,
	getDataVariant,
} from "@/ui/genesis/shared/data-variant"
import type { DepositsView } from "@/ui/genesis/shared/deposits-view/types"
import {
	DANGER_MAP_MODE_OPTIONS,
	ELEVATION_SUB_MODE_COLOR_MODE,
	type ElevationSubMode,
	GEOLOGY_MAP_MODE_OPTIONS,
	type GeologySubMode,
	OCEAN_MAP_MODE_OPTIONS,
	type OceanSubMode,
	terrainViewOf,
	VEGETATION_SUB_MODE_COLOR_MODE,
} from "@/ui/genesis/shared/map-modes"
import { DepositsModeSection } from "./DepositsModeSection"
import { SwatchDropdown } from "./SwatchDropdown"
import type {
	DangerSubMode,
	SwatchDropdownOption,
	VegetationSubMode,
} from "./types"

const ELEVATION_VIEW_OPTIONS: SwatchDropdownOption<ElevationSubMode>[] = [
	{ value: "natural", label: "Natural", rgb: null },
	{ value: "grayscale", label: "Grayscale", rgb: null },
	{ value: "atlas", label: "Atlas", rgb: null },
	{ value: "red", label: "Red", rgb: null },
]

const VEGETATION_VIEW_OPTIONS: SwatchDropdownOption<VegetationSubMode>[] = [
	{ value: "natural", label: "Natural", rgb: null },
	{ value: "maps", label: "Maps", rgb: null },
	{ value: "satellite", label: "Satellite", rgb: null },
]

export interface TerrainModeSectionProps {
	colorMode: ColorMode
	setColorMode: (v: ColorMode) => void
	elevationSubMode: ElevationSubMode
	setElevationSubMode: (v: ElevationSubMode) => void
	vegetationSubMode: VegetationSubMode
	setVegetationSubMode: (v: VegetationSubMode) => void
	setGeologySubMode: (v: GeologySubMode) => void
	setOceanSubMode: (v: OceanSubMode) => void
	setDangerSubMode: (v: DangerSubMode) => void
	hasTidalRange: boolean
	showEruptions: boolean
	setShowEruptions: (v: boolean) => void
	showQuakes: boolean
	setShowQuakes: (v: boolean) => void
	hasLandforms: boolean
	showLandforms: boolean
	setShowLandforms: (v: boolean) => void
	showTerrainIcons: boolean
	setShowTerrainIcons: (v: boolean) => void
	showParchment: boolean
	setShowParchment: (v: boolean) => void
	hasKarst: boolean
	hasDeposits: boolean
	showCaves: boolean
	setShowCaves: (v: boolean) => void
	depositsView: DepositsView
	setDepositsView: (v: DepositsView) => void
	hasGroundwater: boolean
	showWaterSymbols: boolean
	setShowWaterSymbols: (v: boolean) => void
	showRivers: boolean
	setShowRivers: (v: boolean) => void
	showRiverRegimes: boolean
	setShowRiverRegimes: (v: boolean) => void
	showOceanCurrents: boolean
	setShowOceanCurrents: (v: boolean) => void
	showElevation: boolean
	setShowElevation: (v: boolean) => void
	showContours: boolean
	setShowContours: (v: boolean) => void
	showCoastlines: boolean
	setShowCoastlines: (v: boolean) => void
}

export const TerrainModeSection: React.FC<TerrainModeSectionProps> = ({
	colorMode,
	setColorMode,
	elevationSubMode,
	setElevationSubMode,
	vegetationSubMode,
	setVegetationSubMode,
	hasGroundwater,
	setGeologySubMode,
	setOceanSubMode,
	setDangerSubMode,
	hasTidalRange,
	showEruptions,
	setShowEruptions,
	showQuakes,
	setShowQuakes,
	hasLandforms,
	showLandforms,
	setShowLandforms,
	showTerrainIcons,
	setShowTerrainIcons,
	showParchment,
	setShowParchment,
	hasKarst,
	hasDeposits,
	showCaves,
	setShowCaves,
	depositsView,
	setDepositsView,
	showWaterSymbols,
	setShowWaterSymbols,
	showRivers,
	setShowRivers,
	showRiverRegimes,
	setShowRiverRegimes,
	showOceanCurrents,
	setShowOceanCurrents,
	showElevation,
	setShowElevation,
	showContours,
	setShowContours,
	showCoastlines,
	setShowCoastlines,
}) => {
	const activeView = terrainViewOf(colorMode)
	if (!activeView) return null

	const groundwaterView =
		activeView === "waterTable" || activeView === "wetlands"
	const geologyOptions = GEOLOGY_MAP_MODE_OPTIONS.filter(
		([value]) =>
			(hasKarst || value !== "karst") && (hasDeposits || value !== "deposits"),
	).map(
		([value, label]): SwatchDropdownOption<GeologySubMode> => ({
			value,
			label,
			rgb: null,
		}),
	)

	const oceanOptions = OCEAN_MAP_MODE_OPTIONS.filter(
		([value]) => hasTidalRange || value !== "tidalRange",
	).map(
		([value, label]): SwatchDropdownOption<OceanSubMode> => ({
			value,
			label,
			rgb: null,
		}),
	)
	const dangerOptions = DANGER_MAP_MODE_OPTIONS.map(
		([value, label]): SwatchDropdownOption<DangerSubMode> => ({
			value,
			label,
			rgb: null,
		}),
	)

	return (
		<div className="space-y-1.5">
			{activeView === "elevation" && (
				<SwatchDropdown
					label="Elevation"
					options={ELEVATION_VIEW_OPTIONS}
					value={elevationSubMode}
					onChange={(v) => {
						setElevationSubMode(v)
						setColorMode(ELEVATION_SUB_MODE_COLOR_MODE[v])
					}}
				/>
			)}
			{activeView === "vegetation" && (
				<SwatchDropdown
					label="Vegetation"
					options={VEGETATION_VIEW_OPTIONS}
					value={vegetationSubMode}
					onChange={(v) => {
						setVegetationSubMode(v)
						setColorMode(
							applyDataVariant(
								VEGETATION_SUB_MODE_COLOR_MODE[v],
								getDataVariant(colorMode),
							),
						)
					}}
				/>
			)}
			{activeView === "geology" && (
				<SwatchDropdown
					label="Geology"
					options={geologyOptions}
					value={colorMode as GeologySubMode}
					onChange={(v) => {
						setGeologySubMode(v)
						setColorMode(v)
					}}
				/>
			)}
			{colorMode === "deposits" && (
				<DepositsModeSection
					hasDeposits={hasDeposits}
					depositsView={depositsView}
					setDepositsView={setDepositsView}
				/>
			)}
			{colorMode === "karst" && hasKarst && (
				<ToggleRow label="Caves" checked={showCaves} onChange={setShowCaves} />
			)}
			{activeView === "ocean" && (
				<SwatchDropdown
					label="Ocean"
					options={oceanOptions}
					value={colorMode as OceanSubMode}
					onChange={(v) => {
						setOceanSubMode(v)
						setColorMode(v)
					}}
				/>
			)}
			{activeView === "danger" && (
				<SwatchDropdown
					label="Danger"
					options={dangerOptions}
					value={colorMode as DangerSubMode}
					onChange={(v) => {
						setDangerSubMode(v)
						setColorMode(v)
					}}
				/>
			)}
			{colorMode === "volcanic" && (
				<ToggleRow
					label="Eruptions"
					checked={showEruptions}
					onChange={setShowEruptions}
				/>
			)}
			{colorMode === "earthquake" && (
				<ToggleRow
					label="Quakes"
					checked={showQuakes}
					onChange={setShowQuakes}
				/>
			)}
			{hasLandforms && (
				<ToggleRow
					label="Landforms"
					checked={showLandforms}
					onChange={setShowLandforms}
				/>
			)}
			{groundwaterView && hasGroundwater && (
				<ToggleRow
					label="Springs and oases"
					checked={showWaterSymbols}
					onChange={setShowWaterSymbols}
				/>
			)}
			<ToggleRow
				label="Terrain icons"
				checked={showTerrainIcons}
				onChange={setShowTerrainIcons}
			/>
			<ToggleRow
				label="Parchment"
				checked={showParchment}
				onChange={setShowParchment}
			/>
			<ToggleRow
				label="3D Relief"
				checked={showElevation}
				onChange={setShowElevation}
			/>
			<ToggleRow
				label="Contours"
				checked={showContours}
				onChange={setShowContours}
			/>
			<ToggleRow
				label="Coastlines"
				checked={showCoastlines}
				onChange={setShowCoastlines}
			/>
			<ToggleRow label="Rivers" checked={showRivers} onChange={setShowRivers} />
			{showRivers && (
				<ToggleRow
					label="Rivers by regime"
					checked={showRiverRegimes}
					onChange={setShowRiverRegimes}
				/>
			)}
			<ToggleRow
				label="Ocean Currents"
				checked={showOceanCurrents}
				onChange={setShowOceanCurrents}
			/>
		</div>
	)
}
