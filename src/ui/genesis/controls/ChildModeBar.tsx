import type React from "react"
import { ModeButtonGroup } from "@/ui/genesis/controls/mode-controls"
import type {
	ChildModeBarProps,
	ChildModeRowProps,
} from "@/ui/genesis/controls/types"
import {
	applyDataVariant,
	getBaseMapMode,
	getDataVariant,
} from "@/ui/genesis/shared/data-variant"
import {
	CLIMATE_MAP_MODE_OPTIONS,
	climateGroupMode,
	DEFAULT_TITLES_MODE,
	ECONOMY_MAP_MODE_OPTIONS,
	type EconomyMapMode,
	isClimateColorMode,
	isEconomyMapMode,
	isHeadcountMode,
	isPoliticalChildNationMode,
	isPopulationSocietyMode,
	isTitlesNationMode,
	type NationMapMode,
	POLITICAL_MAP_MODE_OPTIONS,
	POPULATION_MAP_MODE_OPTIONS,
	stormModeOptions,
	type TerrainView,
	terrainColorMode,
	terrainViewOf,
	zoneColorMode,
} from "@/ui/genesis/shared/map-modes"

const TRAY =
	"inline-flex max-w-[min(56rem,calc(100vw-2rem))] flex-wrap items-center justify-center gap-1 rounded-xl border border-white/10 bg-slate-950/75 px-2 py-1 backdrop-blur-sm"

function ChildModeRow<T extends string>({
	options,
	value,
	onChange,
}: ChildModeRowProps<T>) {
	if (options.length === 0) return null
	return (
		<div className={TRAY}>
			<ModeButtonGroup<T>
				options={options}
				value={value}
				onChange={(next) => {
					if (next !== value) onChange(next)
				}}
				buttonClassName="px-1.5"
			/>
		</div>
	)
}

export const ChildModeBar: React.FC<ChildModeBarProps> = ({
	colorMode,
	setColorMode,
	nationMode,
	setNationMode,
	societyMode,
	setSocietyMode,
	availablePopulationModes,
	setTerrainView,
	elevationSubMode,
	vegetationSubMode,
	geologySubMode,
	oceanSubMode,
	dangerSubMode,
	zoneSubMode,
	hasGroundwater,
	hasShore,
	hasRock,
	hasHazards,
	hasCycloneRisk,
	hasTornadoRisk,
	hasMarkets,
	hasManufactures,
	isEarthImport,
}) => {
	const terrainView = terrainViewOf(colorMode)
	if (terrainView) {
		const options: Array<[TerrainView, string]> = [
			["elevation", "Elevation"],
			["landforms", "Topography"],
			["vegetation", "Vegetation"],
		]
		if (hasGroundwater) options.push(["wetlands", "Wetlands"])
		options.push(["ocean", "Ocean"])
		if (hasShore) options.push(["shore", "Shoreline"])
		if (hasRock) options.push(["geology", "Geology"])
		if (hasHazards) options.push(["danger", "Danger"])
		if (hasGroundwater) options.push(["waterTable", "Water table"])
		options.push(["features", "Features"], ["basins", "Basins"])
		return (
			<ChildModeRow<TerrainView>
				options={options}
				value={terrainView}
				onChange={(view) => {
					setTerrainView(view)
					setColorMode(
						terrainColorMode({
							terrainView: view,
							elevationSubMode,
							vegetationSubMode,
							geologySubMode,
							oceanSubMode,
							dangerSubMode,
						}),
					)
				}}
			/>
		)
	}

	if (isClimateColorMode(colorMode)) {
		const storms = stormModeOptions({ hasCycloneRisk, hasTornadoRisk })
		return (
			<ChildModeRow
				options={CLIMATE_MAP_MODE_OPTIONS.filter(
					([mode]) => mode !== "cyclone" || storms.length > 0,
				)}
				value={climateGroupMode(getBaseMapMode(colorMode))}
				onChange={(mode) => {
					if (mode === "pastaClimate") {
						setColorMode(
							applyDataVariant(
								zoneColorMode(zoneSubMode),
								getDataVariant(colorMode),
							),
						)
						return
					}
					setColorMode(mode === "cyclone" ? storms[0][0] : mode)
				}}
			/>
		)
	}

	if (isEconomyMapMode({ colorMode, societyMode })) {
		const options = ECONOMY_MAP_MODE_OPTIONS.filter(([mode]) => {
			if (mode === "markets") return hasMarkets
			if (mode === "tradeFlows") return hasMarkets && hasManufactures
			if (mode === "manufactures") return hasManufactures
			return !isEarthImport
		})
		const current: EconomyMapMode =
			colorMode === "rawMaterials" || colorMode === "manufactures"
				? colorMode
				: societyMode === "tradeFlows"
					? "tradeFlows"
					: "markets"
		return (
			<ChildModeRow<EconomyMapMode>
				options={options}
				value={current}
				onChange={(mode) => {
					if (mode === "rawMaterials" || mode === "manufactures") {
						setColorMode(mode)
						return
					}
					setColorMode("population")
					setSocietyMode(mode)
				}}
			/>
		)
	}

	if (
		getBaseMapMode(colorMode) === "population" &&
		isPopulationSocietyMode(societyMode)
	) {
		return (
			<ChildModeRow
				options={POPULATION_MAP_MODE_OPTIONS.filter(
					([mode]) =>
						mode !== "farming" && availablePopulationModes.includes(mode),
				)}
				value={
					isHeadcountMode(societyMode)
						? "density"
						: societyMode === "farming"
							? "migration"
							: societyMode
				}
				onChange={setSocietyMode}
			/>
		)
	}

	if (colorMode === "nations" && isPoliticalChildNationMode(nationMode)) {
		return (
			<ChildModeRow<NationMapMode>
				options={POLITICAL_MAP_MODE_OPTIONS}
				value={
					isTitlesNationMode(nationMode) ? DEFAULT_TITLES_MODE : nationMode
				}
				onChange={setNationMode}
			/>
		)
	}

	return null
}
