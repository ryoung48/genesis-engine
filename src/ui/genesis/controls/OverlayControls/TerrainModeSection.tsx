import React from "react"
import { RadioGroup } from "@/ui/components/primitives/RadioGroup"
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
	type TerrainView,
	terrainColorMode,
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
	setTerrainView: (v: TerrainView) => void
	geologySubMode: GeologySubMode
	setGeologySubMode: (v: GeologySubMode) => void
	oceanSubMode: OceanSubMode
	setOceanSubMode: (v: OceanSubMode) => void
	dangerSubMode: DangerSubMode
	setDangerSubMode: (v: DangerSubMode) => void
	hasHazards: boolean
	hasTidalRange: boolean
	showEruptions: boolean
	setShowEruptions: (v: boolean) => void
	showQuakes: boolean
	setShowQuakes: (v: boolean) => void
	hasRock: boolean
	hasKarst: boolean
	hasDeposits: boolean
	showCaves: boolean
	setShowCaves: (v: boolean) => void
	depositsView: DepositsView
	setDepositsView: (v: DepositsView) => void
	hasGroundwater: boolean
	hasShore: boolean
	showWaterSymbols: boolean
	setShowWaterSymbols: (v: boolean) => void
	showRivers: boolean
	setShowRivers: (v: boolean) => void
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
	setTerrainView,
	hasGroundwater,
	geologySubMode,
	setGeologySubMode,
	hasRock,
	oceanSubMode,
	setOceanSubMode,
	dangerSubMode,
	setDangerSubMode,
	hasHazards,
	hasTidalRange,
	showEruptions,
	setShowEruptions,
	showQuakes,
	setShowQuakes,
	hasKarst,
	hasDeposits,
	showCaves,
	setShowCaves,
	depositsView,
	setDepositsView,
	hasShore,
	showWaterSymbols,
	setShowWaterSymbols,
	showRivers,
	setShowRivers,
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

	const viewOptions: Array<{ value: TerrainView; label: string }> = [
		{ value: "elevation", label: "Elevation" },
		{ value: "landforms", label: "Landforms" },
		{ value: "vegetation", label: "Vegetation" },
	]
	if (hasGroundwater) {
		viewOptions.push({ value: "wetlands", label: "Wetlands" })
	}
	viewOptions.push({ value: "ocean", label: "Ocean" })
	if (hasShore) viewOptions.push({ value: "shore", label: "Shoreline" })
	if (hasRock) viewOptions.push({ value: "geology", label: "Geology" })
	if (hasHazards) viewOptions.push({ value: "danger", label: "Danger" })
	if (hasGroundwater) {
		viewOptions.push({ value: "waterTable", label: "Water table" })
	}
	viewOptions.push(
		{ value: "features", label: "Features" },
		{ value: "basins", label: "Basins" },
	)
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
			<RadioGroup
				label="Terrain view"
				orientation="horizontal"
				options={viewOptions}
				value={activeView}
				onChange={(v) => {
					setTerrainView(v)
					setColorMode(
						terrainColorMode({
							terrainView: v,
							elevationSubMode,
							vegetationSubMode,
							geologySubMode,
							oceanSubMode,
							dangerSubMode,
						}),
					)
				}}
			/>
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
			{groundwaterView && hasGroundwater && (
				<ToggleRow
					label="Springs and oases"
					checked={showWaterSymbols}
					onChange={setShowWaterSymbols}
				/>
			)}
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
			<ToggleRow
				label="Ocean Currents"
				checked={showOceanCurrents}
				onChange={setShowOceanCurrents}
			/>
		</div>
	)
}
