import React from "react"
import { Button } from "@/ui/components/primitives/Button"
import { GlobeIcon } from "@/ui/components/primitives/icons/GlobeIcon"
import { MapIcon } from "@/ui/components/primitives/icons/MapIcon"
import { LabeledSlider } from "@/ui/components/primitives/LabeledSlider"
import { SegmentedControl } from "@/ui/components/primitives/SegmentedControl"
import { ToggleRow } from "@/ui/components/primitives/ToggleRow"
import { uiTokens } from "@/ui/components/tokens"
import type { GenesisViewMode } from "@/ui/genesis/renderer"
import { MAX_MAP_PROJECTION_LATITUDE_DEG } from "@/ui/genesis/renderer/map-projection"
import { GRID_SPACING_DEG } from "@/ui/genesis/shared/constants"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"
import { SwatchDropdown } from "./SwatchDropdown"
import type { ExportWidthPreset } from "./types"

interface MapViewControlsProps {
	viewMode: GenesisViewMode
	setViewMode: (v: GenesisViewMode) => void
	measureToggle: React.ReactNode
	unitSystem: UnitSystem
	setUnitSystem: (v: UnitSystem) => void
}

interface MapProjectionControlsProps {
	viewMode: GenesisViewMode
	showLegend: boolean
	setShowLegend: (v: boolean) => void
	showGrid: boolean
	setShowGrid: (v: boolean) => void
	draftMapProjectionLatitude: number
	setDraftMapProjectionLatitude: (v: number) => void
	commitMapProjectionLatitude: (
		event:
			| React.PointerEvent<HTMLInputElement>
			| React.KeyboardEvent<HTMLInputElement>
			| React.FocusEvent<HTMLInputElement>,
	) => void
}

interface ViewExportSectionProps {
	exportWidthPreset: ExportWidthPreset
	setExportWidthPreset: (v: ExportWidthPreset) => void
	exportCenterLongitude: number
	setExportCenterLongitude: (v: number) => void
	exportDisabled: boolean
	exportBusy: boolean
	exportProgress: { percent: number; label: string } | null
	exportError?: string | null
	onExport: () => void
}

export const MapViewControls: React.FC<MapViewControlsProps> = ({
	viewMode,
	setViewMode,
	measureToggle,
	unitSystem,
	setUnitSystem,
}) => (
	<div
		className={`mt-1.5 grid shrink-0 grid-cols-3 items-center gap-1 border-t pt-1.5 ${uiTokens.border.inverse}`}
	>
		<SegmentedControl
			options={[
				{
					value: "globe",
					label: <GlobeIcon className="size-3" />,
					ariaLabel: "Globe view",
					title: "Globe view",
				},
				{
					value: "map",
					label: <MapIcon className="size-3" />,
					ariaLabel: "Map view",
					title: "Map view",
				},
			]}
			value={viewMode}
			onChange={setViewMode}
			tone="overlay"
			size="xs"
		/>
		{measureToggle}
		<SegmentedControl
			options={[
				{
					value: "metric",
					label: <span className="font-mono uppercase">me</span>,
					title: "Metric units",
					ariaLabel: "Metric units",
				},
				{
					value: "imperial",
					label: <span className="font-mono uppercase">im</span>,
					title: "Imperial units",
					ariaLabel: "Imperial units",
				},
			]}
			value={unitSystem}
			onChange={setUnitSystem}
			tone="overlay"
			size="xs"
			className="justify-self-end"
		/>
	</div>
)

export const MapProjectionControls: React.FC<MapProjectionControlsProps> = ({
	viewMode,
	showLegend,
	setShowLegend,
	showGrid,
	setShowGrid,
	draftMapProjectionLatitude,
	setDraftMapProjectionLatitude,
	commitMapProjectionLatitude,
}) => (
	<div className="space-y-1.5">
		<ToggleRow label="Legend" checked={showLegend} onChange={setShowLegend} />
		<ToggleRow
			label={`Latitude/longitude lines (${GRID_SPACING_DEG}°)`}
			checked={showGrid}
			onChange={setShowGrid}
		/>
		{viewMode === "map" && (
			<LabeledSlider
				sliderClassName={uiTokens.slider.panelInput}
				labelClassName={uiTokens.type.caption}
				label={`Projection Latitude (${draftMapProjectionLatitude.toFixed(0)}°)`}
				value={null}
				min={-MAX_MAP_PROJECTION_LATITUDE_DEG}
				max={MAX_MAP_PROJECTION_LATITUDE_DEG}
				step={1}
				numericValue={draftMapProjectionLatitude}
				onChange={setDraftMapProjectionLatitude}
				onPointerUp={commitMapProjectionLatitude}
				onKeyUp={commitMapProjectionLatitude}
				onBlur={commitMapProjectionLatitude}
			/>
		)}
	</div>
)

export const ViewExportSection: React.FC<ViewExportSectionProps> = ({
	exportWidthPreset,
	setExportWidthPreset,
	exportCenterLongitude,
	setExportCenterLongitude,
	exportDisabled,
	exportBusy,
	exportProgress,
	exportError,
	onExport,
}) => (
	<div className="space-y-1.5">
		<SwatchDropdown<ExportWidthPreset>
			label="Export format and size"
			options={[
				{
					value: "4096",
					label: "PNG · 4k",
					rgb: null,
				},
				{
					value: "8192",
					label: "PNG · 8k",
					rgb: null,
				},
				{
					value: "16384",
					label: "PNG · 16k",
					rgb: null,
				},
				{
					value: "32768",
					label: "PNG · 32k",
					rgb: null,
				},
			]}
			value={exportWidthPreset}
			onChange={setExportWidthPreset}
		/>
		<LabeledSlider
			label="Export Longitude"
			value={`${exportCenterLongitude.toFixed(0)}°`}
			min={-180}
			max={180}
			step={1}
			numericValue={exportCenterLongitude}
			onChange={setExportCenterLongitude}
		/>
		<Button
			tone="overlay"
			onClick={onExport}
			disabled={exportDisabled}
			className="w-full"
		>
			{exportBusy ? "Exporting…" : "Export PNG"}
		</Button>
		{exportProgress && (
			<div className="space-y-1">
				<div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
					<span>{exportProgress.label}</span>
					<span className="font-mono">{exportProgress.percent}%</span>
				</div>
				<div className="h-1.5 overflow-hidden rounded-full bg-white/8">
					<div
						className="h-full rounded-full bg-slate-100 transition-[width]"
						style={{ width: `${exportProgress.percent}%` }}
					/>
				</div>
			</div>
		)}
		{exportError && (
			<div className="text-[10px] text-rose-300">{exportError}</div>
		)}
	</div>
)
