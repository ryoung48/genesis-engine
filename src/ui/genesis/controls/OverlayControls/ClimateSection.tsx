import React from "react"
import { ToggleRow } from "@/ui/components/primitives/ToggleRow"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import {
	applyDataVariant,
	getDataVariant,
} from "@/ui/genesis/shared/data-variant"
import {
	GROWING_SEASON_MAP_MODE_OPTIONS,
	isClimateColorMode,
	isGrowingSeasonColorMode,
	isRainColorMode,
	isStormColorMode,
	isTemperatureColorMode,
	isWaterBalanceColorMode,
	RAIN_MAP_MODE_OPTIONS,
	stormModeOptions,
	TEMPERATURE_MAP_MODE_OPTIONS,
	WATER_BALANCE_MAP_MODE_OPTIONS,
	ZONE_SUB_MODE_OPTIONS,
	zoneColorMode,
	zoneSubModeOf,
} from "@/ui/genesis/shared/map-modes"
import { SwatchDropdown } from "./SwatchDropdown"
import type { SwatchDropdownOption, ZoneSubMode } from "./types"

function toSwatchOptions<T extends string>(
	options: ReadonlyArray<readonly [T, string]>,
): SwatchDropdownOption<T>[] {
	return options.map(
		([value, label]): SwatchDropdownOption<T> => ({
			value,
			label,
			rgb: null,
		}),
	)
}

const RAIN_VIEW_OPTIONS = toSwatchOptions(RAIN_MAP_MODE_OPTIONS)
const TEMPERATURE_VIEW_OPTIONS = toSwatchOptions(TEMPERATURE_MAP_MODE_OPTIONS)
const ZONE_OPTIONS = toSwatchOptions(ZONE_SUB_MODE_OPTIONS)
const GROWING_SEASON_OPTIONS = toSwatchOptions(GROWING_SEASON_MAP_MODE_OPTIONS)
const WATER_BALANCE_OPTIONS = toSwatchOptions(WATER_BALANCE_MAP_MODE_OPTIONS)

export interface ClimateSectionProps {
	colorMode: ColorMode
	setZoneSubMode: (v: ZoneSubMode) => void
	hasCycloneRisk: boolean
	hasTornadoRisk: boolean
	baseColorMode: ColorMode
	setColorMode: (v: ColorMode) => void
	showWeatherBadges: boolean
	setShowWeatherBadges: (v: boolean) => void
	showWindArrows: boolean
	setShowWindArrows: (v: boolean) => void
	showClouds: boolean
	setShowClouds: (v: boolean) => void
}

export const ClimateSection: React.FC<ClimateSectionProps> = ({
	colorMode,
	setZoneSubMode,
	hasCycloneRisk,
	hasTornadoRisk,
	baseColorMode,
	setColorMode,
	showWeatherBadges,
	setShowWeatherBadges,
	showWindArrows,
	setShowWindArrows,
	showClouds,
	setShowClouds,
}) => {
	if (!isClimateColorMode(colorMode)) return null
	const stormOptions = toSwatchOptions(
		stormModeOptions({ hasCycloneRisk, hasTornadoRisk }),
	)
	const activeZone = zoneSubModeOf(baseColorMode)
	const showZone = (zone: ZoneSubMode) =>
		setColorMode(
			applyDataVariant(zoneColorMode(zone), getDataVariant(colorMode)),
		)
	return (
		<div className="space-y-1.5">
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
			{isStormColorMode(baseColorMode) && (
				<SwatchDropdown
					label="Storms"
					options={stormOptions}
					value={baseColorMode}
					onChange={setColorMode}
				/>
			)}
			{activeZone && (
				<SwatchDropdown
					label="Zones"
					options={ZONE_OPTIONS}
					value={activeZone}
					onChange={(zone) => {
						setZoneSubMode(zone)
						showZone(zone)
					}}
				/>
			)}
			{isGrowingSeasonColorMode(baseColorMode) && (
				<SwatchDropdown
					label="Growing season"
					options={GROWING_SEASON_OPTIONS}
					value={baseColorMode}
					onChange={setColorMode}
				/>
			)}
			{isWaterBalanceColorMode(baseColorMode) && (
				<SwatchDropdown
					label="Water balance"
					options={WATER_BALANCE_OPTIONS}
					value={baseColorMode}
					onChange={setColorMode}
				/>
			)}
			<ToggleRow
				label="Wind"
				checked={showWindArrows}
				onChange={setShowWindArrows}
			/>
			<ToggleRow label="Clouds" checked={showClouds} onChange={setShowClouds} />
			<ToggleRow
				label="Local weather"
				checked={showWeatherBadges}
				onChange={setShowWeatherBadges}
			/>
		</div>
	)
}
