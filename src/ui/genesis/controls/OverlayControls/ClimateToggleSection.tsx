import React from "react"
import { CollapsibleSectionHeader } from "@/ui/components/composites/CollapsibleSectionHeader"
import { RadioGroup } from "@/ui/components/primitives/RadioGroup"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import {
	isRainColorMode,
	isTemperatureColorMode,
	isWeatherColorMode,
	RAIN_MAP_MODE_OPTIONS,
	TEMPERATURE_MAP_MODE_OPTIONS,
	WEATHER_MAP_MODE_OPTIONS,
	weatherGroupMode,
} from "@/ui/genesis/shared/map-modes"
import { SwatchDropdown } from "./SwatchDropdown"
import type { SwatchDropdownOption } from "./types"

function toSwatchOptions(
	options: ReadonlyArray<readonly [ColorMode, string]>,
): SwatchDropdownOption<ColorMode>[] {
	return options.map(
		([value, label]): SwatchDropdownOption<ColorMode> => ({
			value,
			label,
			rgb: null,
		}),
	)
}

const RAIN_VIEW_OPTIONS = toSwatchOptions(RAIN_MAP_MODE_OPTIONS)
const TEMPERATURE_VIEW_OPTIONS = toSwatchOptions(TEMPERATURE_MAP_MODE_OPTIONS)

export interface ClimateToggleSectionProps {
	colorMode: ColorMode
	baseColorMode: ColorMode
	setColorMode: (v: ColorMode) => void
	climateExpanded: boolean
	setClimateExpanded: (v: boolean | ((prev: boolean) => boolean)) => void
}

export const ClimateToggleSection: React.FC<ClimateToggleSectionProps> = ({
	colorMode,
	baseColorMode,
	setColorMode,
	climateExpanded,
	setClimateExpanded,
}) => {
	if (!isWeatherColorMode(colorMode)) return null
	return (
		<div>
			<CollapsibleSectionHeader
				title="Weather"
				expanded={climateExpanded}
				onToggle={() => setClimateExpanded((v) => !v)}
			/>
			{climateExpanded && (
				<div className="mt-1.5 space-y-1.5">
					<RadioGroup
						label="Weather mode"
						orientation="horizontal"
						options={WEATHER_MAP_MODE_OPTIONS.map(([value, label]) => ({
							value,
							label,
						}))}
						value={weatherGroupMode(baseColorMode)}
						onChange={setColorMode}
					/>
					{isRainColorMode(baseColorMode) && (
						<SwatchDropdown
							label="Rain view"
							options={RAIN_VIEW_OPTIONS}
							value={baseColorMode}
							onChange={setColorMode}
						/>
					)}
					{isTemperatureColorMode(baseColorMode) && (
						<SwatchDropdown
							label="Temperature view"
							options={TEMPERATURE_VIEW_OPTIONS}
							value={baseColorMode}
							onChange={setColorMode}
						/>
					)}
				</div>
			)}
		</div>
	)
}
