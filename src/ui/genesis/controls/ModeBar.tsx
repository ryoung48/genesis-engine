import React from "react"
import { ModeButtonGroup } from "@/ui/genesis/controls/mode-controls"
import type {
	ModeBarProps,
	ResolveSubModeParams,
} from "@/ui/genesis/controls/types"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import { getBaseMapMode } from "@/ui/genesis/shared/data-variant"
import type { MapModeOption } from "@/ui/genesis/shared/map-modes"
import {
	getVisibleMapModeOptions,
	isClimateColorMode,
	isEconomyMapMode,
	isPoliticalChildNationMode,
	isPopulationSocietyMode,
	terrainColorMode,
	terrainViewOf,
} from "@/ui/genesis/shared/map-modes"

function resolveSubMode({
	baseMode,
	vegetationSubMode,
	elevationSubMode,
	geologySubMode,
	oceanSubMode,
	dangerSubMode,
	terrainView,
	lastClimateColorMode,
}: ResolveSubModeParams): ColorMode {
	if (isClimateColorMode(baseMode)) return lastClimateColorMode
	if (baseMode === "terrain") {
		return terrainColorMode({
			terrainView,
			elevationSubMode,
			geologySubMode,
			oceanSubMode,
			dangerSubMode,
			vegetationSubMode,
		})
	}
	return baseMode
}

const TRAY =
	"inline-flex max-w-[min(56rem,calc(100vw-2rem))] flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-slate-950/75 px-2 py-1.5 backdrop-blur-sm"

export const ModeBar: React.FC<ModeBarProps> = ({
	colorMode,
	setColorMode,
	lastClimateColorMode,
	lastEconomyMode,
	nationMode,
	setNationMode,
	societyMode,
	setSocietyMode,
	hasMarkets,
	hasManufactures,
	hasTimezones,
	vegetationSubMode,
	elevationSubMode,
	geologySubMode,
	oceanSubMode,
	dangerSubMode,
	terrainView,
	isEarthImport = false,
}) => {
	const economyVisible = hasMarkets || !isEarthImport
	const options = getVisibleMapModeOptions().filter(
		([mode]) =>
			(mode !== "economy" || economyVisible) &&
			(mode !== "timezone" || hasTimezones),
	)

	const activeMode = (): MapModeOption => {
		if (terrainViewOf(colorMode)) return "terrain"
		if (isClimateColorMode(colorMode)) return "temperature"
		if (isEconomyMapMode({ colorMode, societyMode })) return "economy"
		if (getBaseMapMode(colorMode) === "population") {
			return isPopulationSocietyMode(societyMode) ? "density" : societyMode
		}
		if (colorMode === "nations") {
			return isPoliticalChildNationMode(nationMode) ? "borders" : nationMode
		}
		return colorMode
	}

	const selectMode = (mode: MapModeOption) => {
		if (mode === "terrain" || mode === "temperature") {
			setColorMode(
				resolveSubMode({
					baseMode: mode,
					vegetationSubMode,
					elevationSubMode,
					geologySubMode,
					oceanSubMode,
					dangerSubMode,
					terrainView,
					lastClimateColorMode,
				}),
			)
			return
		}
		if (mode === "timezone") {
			setColorMode("timezone")
			return
		}
		if (mode === "economy") {
			if (
				(lastEconomyMode === "markets" ||
					lastEconomyMode === "tradeFlows" ||
					lastEconomyMode === "tradeBalance" ||
					lastEconomyMode === "needsMet") &&
				hasMarkets
			) {
				setColorMode("population")
				setSocietyMode(lastEconomyMode)
			} else if (lastEconomyMode === "manufactures" && hasManufactures) {
				setColorMode("manufactures")
			} else {
				setColorMode("rawMaterials")
			}
			return
		}
		if (isPopulationSocietyMode(mode) || mode === "markets") {
			setColorMode("population")
			if (mode !== "density" || !isPopulationSocietyMode(societyMode))
				setSocietyMode(mode)
			return
		}
		setColorMode("nations")
		if (mode === "borders" && isPoliticalChildNationMode(nationMode)) return
		setNationMode(mode as Parameters<typeof setNationMode>[0])
	}

	return (
		<div className={TRAY}>
			<ModeButtonGroup<MapModeOption>
				options={options}
				value={activeMode()}
				onChange={selectMode}
				buttonClassName="px-1.5"
			/>
		</div>
	)
}
