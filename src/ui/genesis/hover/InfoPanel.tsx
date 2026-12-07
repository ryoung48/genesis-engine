import React from "react"
import type { WorldFrame } from "@/model/history/world-frame/types"
import { TEXT } from "@/model/shared/text"
import type { SerializedRoutes } from "@/model/society/infrastructure/transport/types"
import { TIMEZONE } from "@/model/society/timezone"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { FloatingPanel } from "@/ui/components/composites/FloatingPanel"
import { SeriesBars } from "@/ui/components/primitives/charts/SeriesBars"
import type {
	HoverDtr,
	HoverHazards,
	HoverHotspot,
	HoverHumidity,
	HoverInfo,
	HoverLandmark,
	HoverMisery,
	HoverOceanCurrents,
	HoverRainfallSeries,
	HoverRiver,
	HoverTemperatureSeries,
	HoverTerrainFeature,
} from "@/ui/genesis/hover/hover"
import { getHoverTradeGood } from "@/ui/genesis/hover/hover"
import {
	aetColor,
	currentImpactColor,
	dtrChartColor,
	flowColor,
	gddColor,
	gintColor,
	humidityChartColor,
	miseryChartColor,
	petColor,
	rainColor,
	tempColor,
} from "@/ui/genesis/hover/info-panel-format"
import {
	buildHoverPortLabel,
	buildHoverRouteLabel,
	buildSummary,
	computeLakeAverageAnnualPrecipitation,
	windSpeedColorCss,
} from "@/ui/genesis/hover/info-panel-labels"
import {
	buildClimateSwatchColor,
	buildDemographicDisplayData,
	buildFarmingDisplayData,
	buildHoverChartData,
	buildHoverDeposits,
	buildHoverGeology,
	buildHoverGroundwater,
	buildHoverKarst,
	buildHoverLakeKind,
	buildHoverQuakes,
	buildHoverSeabed,
	buildHoverShore,
	buildHoverVolcanoes,
	buildMarketDisplayData,
	buildPastaMonthlyData,
	buildProvinceName,
	buildTerrainFeatureSwatches,
	buildTopographySwatchColor,
	buildTradeGoodSwatchColor,
	buildVegetationSwatchColor,
} from "@/ui/genesis/hover/info-panel-model"
import {
	MultiSwatchRow,
	Row,
	SwatchRow,
} from "@/ui/genesis/hover/info-panel-rows"
import {
	type ColorMode,
	cloudCoverColor,
	cycloneLandColor,
	dangerColor,
	tidalTierColor,
	tornadoLandColor,
	volcanicLandColor,
} from "@/ui/genesis/shared/colors"
import { daylightColor } from "@/ui/genesis/shared/colors/misc"
import { monthLabels } from "@/ui/genesis/shared/constants"
import {
	type DataVariant,
	getBaseMapMode,
	getDataVariant,
} from "@/ui/genesis/shared/data-variant"
import type { DepositsView } from "@/ui/genesis/shared/deposits-view/types"
import { DISEASE_DISPLAY } from "@/ui/genesis/shared/disease-display"
import {
	getMapModePrimary,
	type SocietyMapMode,
} from "@/ui/genesis/shared/map-modes"
import { supportsOceanClimate } from "@/ui/genesis/shared/ocean-climate"
import { getRainfallSeasonality } from "@/ui/genesis/shared/rainfall-seasonality"
import {
	formatCompactNumber,
	formatDistance,
	formatElevation,
	formatFlowRate,
	formatPrecipitation,
	formatTemperature,
	formatTemperatureDelta,
	rgbToCss,
	type UnitSystem,
} from "@/ui/genesis/shared/ui-format"
import { WEATHER_DISPLAY } from "@/ui/genesis/shared/weather-display"

const MONTH_SHORT = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]

interface DemographicEntry {
	label: string
	value: string
	color: string | null
}

interface InfoPanelProps {
	historyFrame: WorldFrame | null
	hoverInfo: HoverInfo | null
	hoverElevationKm: number | null
	hoverTopography: string | null
	hoverCoordinates: string | null
	hoverTimezone: string | null
	hoverLandmark: HoverLandmark | null
	hoverTemperatureDelta: number | null
	hoverRealTemperature: HoverTemperatureSeries | null
	hoverTemperatureDiff: HoverTemperatureSeries | null
	hoverRainfall: number | null
	hoverCloudCover: HoverRainfallSeries | null
	hoverRealRainfall: HoverRainfallSeries | null
	hoverRealCloudCover: HoverRainfallSeries | null
	hoverRainfallDiff: HoverRainfallSeries | null
	hoverDtr: HoverDtr | null
	hoverRealDtr: HoverDtr | null
	hoverDtrDiff: HoverDtr | null
	hoverHumidity: HoverHumidity | null
	hoverRealHumidity: HoverHumidity | null
	hoverHumidityDiff: HoverHumidity | null
	hoverMisery: HoverMisery | null
	hoverClimateDisplay: string | null
	hoverIceSummary: string | null
	hoverBiome: string | null
	hoverProvince: number | null
	hoverOccupation: {
		id: number
		name: string
		color: string
		rebel: boolean
	} | null
	hoverOceanDist: number | null
	hoverDistCoast: number | null
	hoverDistCoastKm: number | null
	hoverHazards: HoverHazards | null
	hoverHotspot: HoverHotspot | null
	hoverRiver: HoverRiver | null
	hoverTerrainFeature: HoverTerrainFeature | null
	hoverOceanCurrents: HoverOceanCurrents | null
	hoverWindSpeed: number | null
	hoverWaveHeightM: number | null
	hoverWindDir: string | null
	hoverWindMonthly: Array<{ speedMs: number; dir: string }> | null
	showWindArrows?: boolean
	showRivers?: boolean
	showOceanCurrentOverlay?: boolean
	colorMode: ColorMode
	dangerSubMode: "earthquake" | "volcanic" | "cyclone" | "tornado" | "tidal"
	populationMode: SocietyMapMode
	dataVariant: DataVariant
	selectedTimeMs: number | null
	displayMonth: number
	clockMonthMode: "annual" | "monthly"
	clockMonth: number
	unitSystem: UnitSystem
	depositsView: DepositsView
	world: SerializedGenesisWorld | null
	routes?: SerializedRoutes | null
	hoverCardRef: React.RefObject<HTMLDivElement | null>
	getProvinceName?: (provinceId: number) => string
	getLeaderName?: (nationId: number, timeMs: number) => string
	getDynastyName?: (dynastyId: number) => string
	getCultureName: (cultureId: number) => string
	getHeritageName: (heritageId: number) => string
	getReligionName: (religionId: number) => string
	getLandmarkName: (landmarkId: number) => string
	getRiverName: (riverId: number) => string
	/** Overrides the Nation/Government/Culture/Religion rows with real
	 * history for the currently-scrubbed date. Resolved by the caller
	 * (GenesisView); undefined when earth-history isn't active
	 * for the hovered province, in which case the usual procedural builders
	 * are used unchanged. */
	historyHoverOverride?: {
		nationName: string | null
		nationColor: string | null
		governmentLabel: string | null
		governmentColor: string | null
		cultureName: string | null
		cultureColor: string | null
		religionName: string | null
		religionColor: string | null
		/** Real EU4 province name (geo-explorer's political.json), overrides
		 * the generic "Province N" placeholder from procedural naming. */
		provinceName: string | null
		/** EU4 area/region/superregion names (geo-explorer's
		 * area.json/region.json/superregion.json), shown in place of the
		 * procedural landmark/ocean/continent row when hovering an Earth
		 * import in geography map mode. */
		area: string | null
		region: string | null
		superregion: string | null
		titleLabel: string | null
		liegeLabel: string | null
		realmLabel: string | null
		/** Set for land with no state: its label, and whether nobody lives there. */
		landStatus: { label: string; uninhabited: boolean } | null
	}
}

export const InfoPanel: React.FC<InfoPanelProps> = ({
	hoverInfo,
	hoverElevationKm,
	hoverTopography,
	hoverCoordinates,
	hoverTimezone,
	hoverLandmark,
	hoverTemperatureDelta,
	hoverRealTemperature,
	hoverTemperatureDiff,
	hoverRainfall,
	hoverCloudCover,
	hoverRealRainfall,
	hoverRealCloudCover,
	hoverRainfallDiff,
	hoverDtr,
	hoverRealDtr,
	hoverDtrDiff,
	hoverHumidity,
	hoverRealHumidity,
	hoverHumidityDiff,
	hoverMisery,
	hoverClimateDisplay,
	hoverIceSummary,
	hoverBiome,
	hoverProvince,
	hoverOceanDist,
	hoverDistCoast,
	hoverDistCoastKm,
	hoverHazards,
	hoverRiver,
	hoverTerrainFeature,
	hoverOceanCurrents,
	hoverWindSpeed,
	hoverWaveHeightM,
	hoverWindDir,
	hoverWindMonthly,
	showWindArrows = false,
	showRivers = false,
	showOceanCurrentOverlay = false,
	colorMode,
	dangerSubMode,
	populationMode,
	historyFrame,
	dataVariant,
	displayMonth,
	clockMonthMode,
	clockMonth,
	unitSystem,
	depositsView,
	selectedTimeMs,
	world,
	routes,
	hoverCardRef,
	getProvinceName,
	getCultureName,
	getHeritageName,
	getReligionName,
	getLandmarkName,
	getRiverName,
	historyHoverOverride,
}) => {
	const activeBarIndex =
		clockMonthMode === "monthly" ? clockMonth : displayMonth - 1
	const activePrimary = getMapModePrimary(colorMode)
	const showRawMaterials = colorMode === "rawMaterials"
	const showGeography = activePrimary === "geography" || showRawMaterials
	const showSociety = activePrimary === "society" && !showRawMaterials
	const hoverRegion = hoverInfo?.region ?? null
	const chartData =
		showGeography && hoverInfo
			? buildHoverChartData(hoverInfo, hoverElevationKm, world)
			: null
	const showObservedPasta = getDataVariant(colorMode) === "observed"
	const activePastaDebug = showObservedPasta
		? world?.realPastaDebug
		: world?.pastaDebug
	const pastaMonthlyData =
		showGeography && hoverInfo
			? buildPastaMonthlyData(hoverInfo, world, showObservedPasta)
			: null
	const landmarkShare =
		hoverLandmark?.size != null && world?.mesh.numRegions
			? (hoverLandmark.size / world.mesh.numRegions) * 100
			: null
	const annualTemp =
		hoverRegion !== null
			? (world?.climate?.temperature_avg?.[hoverRegion] ?? null)
			: null
	const annualPrecip = chartData
		? chartData.precip.reduce((sum, value) => sum + value, 0)
		: null
	const lakeAverageAnnualPrecip = showGeography
		? computeLakeAverageAnnualPrecipitation(hoverLandmark, world)
		: null
	const showPrecipChart =
		!!chartData &&
		(!!chartData.isLand || !!chartData.isLake || supportsOceanClimate(world))
	const activeDtrSeries =
		colorMode === "dtr"
			? hoverDtr
			: colorMode === "realDtr"
				? hoverRealDtr
				: colorMode === "dtrDiff"
					? hoverDtrDiff
					: null
	const climateColor = showGeography
		? buildClimateSwatchColor(hoverRegion, world, colorMode)
		: null
	const vegetationSwatch = showGeography
		? buildVegetationSwatchColor(hoverRegion, world, colorMode)
		: null
	const topographySwatch = showGeography
		? buildTopographySwatchColor(hoverRegion, world)
		: null
	const timezoneSwatch =
		hoverRegion !== null && world
			? rgbToCss(TIMEZONE.regionColor({ world, region: hoverRegion }))
			: null
	const terrainFeatureSwatches = showGeography
		? buildTerrainFeatureSwatches(hoverTerrainFeature)
		: []
	const slopeScoreByRegion = world?.slopeScore ?? null
	const hoverSlopePercent =
		showGeography && hoverRegion !== null && slopeScoreByRegion
			? slopeScoreByRegion[hoverRegion] * 100
			: null
	const hoverGeology = showGeography
		? buildHoverGeology({ world, region: hoverRegion })
		: null
	const hoverGroundwater = [
		...buildHoverGroundwater({
			world,
			region: hoverRegion,
			colorMode,
			unitSystem,
		}),
		...buildHoverShore({
			world,
			region: hoverRegion,
			colorMode,
			unitSystem,
		}),
		...buildHoverDeposits({
			world,
			region: hoverRegion,
			colorMode,
			depositsView,
		}),
		...buildHoverKarst({
			world,
			region: hoverRegion,
			colorMode,
			unitSystem,
		}),
		...buildHoverSeabed({
			world,
			region: hoverRegion,
			colorMode,
		}),
		...buildHoverVolcanoes({
			world,
			region: hoverRegion,
			colorMode,
			dangerSubMode,
		}),
		...buildHoverQuakes({
			world,
			region: hoverRegion,
			colorMode,
			dangerSubMode,
		}),
	]
	const hoverLakeKind = showGeography
		? buildHoverLakeKind({ world, region: hoverRegion })
		: null
	const hoverRouteLabel = showGeography
		? buildHoverRouteLabel(hoverRegion, routes ?? null)
		: null
	const hasCurrentImpact =
		showGeography &&
		dataVariant !== "observed" &&
		hoverOceanCurrents !== null &&
		hoverOceanCurrents.monthlySst.some((value) => Math.abs(value) > 0.01)
	const hasSstAnomaly =
		showGeography &&
		dataVariant === "observed" &&
		hoverOceanCurrents !== null &&
		hoverOceanCurrents.sstAnomalyMonthly !== null
	const provinceName = buildProvinceName({ hoverProvince, world })
	const hoverProvinceDisplayId =
		world?.isEarthImport &&
		hoverProvince !== null &&
		hoverProvince >= 0 &&
		world.provinces?.realIds &&
		hoverProvince < world.provinces.realIds.length
			? world.provinces.realIds[hoverProvince]
			: hoverProvince
	const demographicModes: SocietyMapMode[] = [
		"density",
		"urban",
		"development",
		"knowledge",
		"techLevel",
		"culture",
		"religion",
		...(populationMode === "migration" ? (["migration"] as const) : []),
	]
	const hoverTradeGood = showGeography
		? getHoverTradeGood(hoverInfo, world)
		: null
	const demographicDisplays = showSociety
		? demographicModes.flatMap((mode) => {
				const display = buildDemographicDisplayData({
					populationMode: mode,
					colorMode,
					hoverProvince,
					world,
					unitSystem,
					getCultureName,
					getHeritageName,
					getReligionName,
				})
				return display ? [display] : []
			})
		: []
	const farmingDisplays = showSociety
		? buildFarmingDisplayData({
				populationMode,
				hoverProvince,
				world,
				timeMs: selectedTimeMs,
				getProvinceName: (id) => getProvinceName?.(id) ?? `Province ${id}`,
			})
		: []
	const diseaseHover =
		showSociety &&
		populationMode === "disease" &&
		historyFrame !== null &&
		hoverProvince !== null &&
		hoverProvince >= 0
			? DISEASE_DISPLAY.hover({ frame: historyFrame, province: hoverProvince })
			: null
	const diseaseDisplays: DemographicEntry[] = diseaseHover
		? [
				{
					label: diseaseHover.label,
					value: diseaseHover.value,
					color: diseaseHover.color ? rgbToCss(diseaseHover.color) : null,
				},
			]
		: []
	const urbanPopulation =
		showSociety &&
		hoverProvince !== null &&
		hoverProvince >= 0 &&
		(populationMode === "urban"
			? world?.realUrbanPopulation?.population
			: world?.urbanPopulation) &&
		world?.provinces &&
		hoverProvince <
			(populationMode === "urban"
				? (world.realUrbanPopulation?.population.length ?? 0)
				: world.urbanPopulation.length) &&
		hoverProvince < world.provinces.desolate.length &&
		!world.provinces.desolate[hoverProvince]
			? Math.round(
					populationMode === "urban"
						? (world.realUrbanPopulation?.population[hoverProvince] ?? 0)
						: (world.urbanPopulation[hoverProvince] ?? 0),
				)
			: null
	const hoverPortLabel = showSociety
		? buildHoverPortLabel(hoverProvince, world, getLandmarkName)
		: null
	const demographicEntries: DemographicEntry[] = [
		...demographicDisplays,
		...farmingDisplays,
		...diseaseDisplays,
	]
	if (urbanPopulation !== null && urbanPopulation > 0) {
		demographicEntries.push({
			label: "Urban Pop",
			value: formatCompactNumber(urbanPopulation),
			color: null,
		})
	}
	if (hoverPortLabel) {
		demographicEntries.push({
			label: "Port",
			value: hoverPortLabel,
			color: null,
		})
	}
	const settlementName =
		showSociety && hoverProvince !== null && hoverProvince >= 0
			? (world?.realSettlement?.names[hoverProvince] ?? null)
			: null
	const settlementPopulation =
		world?.realSettlement?.population[hoverProvince ?? -1]
	if (settlementName && settlementPopulation && settlementPopulation > 0) {
		demographicEntries.push({
			label: "Settlement",
			value: `${settlementName} · ${formatCompactNumber(settlementPopulation)}`,
			color: null,
		})
	}
	const demographicEntryMap = new Map(
		demographicEntries.map((entry) => [entry.label, entry] as const),
	)
	// When earth-history is active, it always wins over the procedural
	// Culture/Religion entries computed above (via buildDemographicDisplayData
	// off world.cultures/religions) -- including suppressing them entirely
	// for a province with no real owner/culture/religion data, rather than
	// silently falling back to generation-time procedural values.
	if (historyHoverOverride) {
		if (historyHoverOverride.cultureName) {
			demographicEntryMap.set("Culture", {
				label: "Culture",
				value: historyHoverOverride.cultureName,
				color: historyHoverOverride.cultureColor,
			})
		} else {
			demographicEntryMap.delete("Culture")
		}
		if (historyHoverOverride.religionName) {
			demographicEntryMap.set("Religion", {
				label: "Religion",
				value: historyHoverOverride.religionName,
				color: historyHoverOverride.religionColor,
			})
		} else {
			demographicEntryMap.delete("Religion")
		}
		if (historyHoverOverride.landStatus?.uninhabited)
			for (const label of [
				"Culture",
				"Religion",
				"Development",
				"Knowledge",
				"Tech level",
				"Population",
				"Population (Real)",
				"Population Δ",
				"Urban Pop",
			])
				demographicEntryMap.delete(label)
	}
	const orderedSocietyEntries = [
		...(populationMode === "markets" &&
		getBaseMapMode(colorMode) === "population"
			? buildMarketDisplayData({
					world,
					hoverProvince,
					getProvinceName: (id) => getProvinceName?.(id) ?? `Province ${id}`,
				})
			: []),
		demographicEntryMap.get("Culture"),
		demographicEntryMap.get("Religion"),
		demographicEntryMap.get("Development"),
		demographicEntryMap.get("Tech level"),
		demographicEntryMap.get("Migration arrival"),
		demographicEntryMap.get("Farming arrival"),
		demographicEntryMap.get("Farming hearth"),
		demographicEntryMap.get("Way of life"),
		demographicEntryMap.get("Population") ??
			demographicEntryMap.get("Population (Real)") ??
			demographicEntryMap.get("Population Δ"),
		demographicEntryMap.get("Urban Pop"),
		demographicEntryMap.get("Settlement"),
		demographicEntryMap.get("Port"),
	].filter((entry): entry is DemographicEntry => entry !== undefined)
	return (
		<FloatingPanel
			className="absolute top-3 right-3 z-20 w-64 px-3 py-2"
			padding="sm"
		>
			<div ref={hoverCardRef} className="space-y-0.5">
				{hoverCoordinates && <Row label="Coords" value={hoverCoordinates} />}
				{hoverRegion !== null && (
					<Row label="Region" value={`${hoverRegion}`} />
				)}
				{showGeography && (
					<>
						{world?.isEarthImport && historyHoverOverride ? (
							<>
								{historyHoverOverride.superregion && (
									<Row
										label="Superregion"
										value={historyHoverOverride.superregion}
									/>
								)}
								{historyHoverOverride.region && (
									<Row label="Region" value={historyHoverOverride.region} />
								)}
								{historyHoverOverride.area && (
									<Row label="Area" value={historyHoverOverride.area} />
								)}
							</>
						) : (
							hoverLandmark && (
								<Row
									label={
										hoverLandmark.type
											? TEXT.titleCase(hoverLandmark.type)
											: "Landmark"
									}
									value={`${getLandmarkName(hoverLandmark.id)}${landmarkShare !== null ? ` (${landmarkShare.toFixed(1)}%)` : ""}`}
								/>
							)
						)}
						<Row
							label="Elev"
							value={`${formatElevation(hoverElevationKm, unitSystem)}${hoverSlopePercent !== null ? ` (${hoverSlopePercent.toFixed(1)}%)` : ""}`}
						/>
						{hoverGeology && (
							<>
								<SwatchRow
									label="Rock"
									value={hoverGeology.rock}
									color={hoverGeology.rockColor}
								/>
								<SwatchRow
									label="Soil"
									value={hoverGeology.soil}
									color={hoverGeology.soilColor}
								/>
							</>
						)}
						{hoverGroundwater.map((row, index) => (
							<SwatchRow
								key={`${row.label}-${index}`}
								label={row.label}
								value={row.value}
								color={row.color}
							/>
						))}
						{hoverRouteLabel && <Row label="Route" value={hoverRouteLabel} />}
						{colorMode === "temperatureDelta" &&
							hoverTemperatureDelta !== null && (
								<Row
									label="Seasonality"
									value={formatTemperatureDelta(
										hoverTemperatureDelta,
										unitSystem,
									)}
								/>
							)}
						{colorMode === "realTemperature" && hoverRealTemperature && (
							<Row
								label="Observed"
								value={formatTemperature(
									hoverRealTemperature.value,
									unitSystem,
									1,
								)}
							/>
						)}
						{colorMode === "temperatureDiff" && hoverTemperatureDiff && (
							<Row
								label="EBM - Real"
								value={formatTemperatureDelta(
									hoverTemperatureDiff.value,
									unitSystem,
									1,
								)}
							/>
						)}
						{colorMode === "realDtr" && hoverRealDtr && (
							<Row
								label="Observed DTR"
								value={formatTemperatureDelta(
									hoverRealDtr.value,
									unitSystem,
									1,
								)}
							/>
						)}
						{colorMode === "dtrDiff" && hoverDtrDiff && (
							<Row
								label="DTR Diff"
								value={`${hoverDtrDiff.value >= 0 ? "+" : ""}${formatTemperatureDelta(
									hoverDtrDiff.value,
									unitSystem,
									1,
								)}`}
							/>
						)}
						{colorMode === "humidity" && hoverHumidity && (
							<Row
								label="Humidity"
								value={`${hoverHumidity.value.toFixed(0)}%`}
							/>
						)}
						{colorMode === "realHumidity" && hoverRealHumidity && (
							<Row
								label="Observed RH"
								value={`${hoverRealHumidity.value.toFixed(0)}%`}
							/>
						)}
						{colorMode === "humidityDiff" && hoverHumidityDiff && (
							<Row
								label="RH Diff"
								value={`${hoverHumidityDiff.value >= 0 ? "+" : ""}${hoverHumidityDiff.value.toFixed(0)}%`}
							/>
						)}
						{!hoverWindMonthly &&
							hoverWindSpeed !== null &&
							hoverWindDir !== null && (
								<Row
									label="Wind"
									value={`${hoverWindDir} ${unitSystem === "imperial" ? `${(hoverWindSpeed * 2.237).toFixed(1)} mph` : `${hoverWindSpeed.toFixed(1)} m/s`}`}
								/>
							)}
						{colorMode === "waves" && hoverWaveHeightM !== null && (
							<Row
								label="Waves"
								value={WEATHER_DISPLAY.waveReading({
									heightM: hoverWaveHeightM,
									unitSystem,
								})}
							/>
						)}
						{colorMode === "pastaClimate" && hoverIceSummary && (
							<Row label="Ice" value={hoverIceSummary} />
						)}
						{colorMode === "ar" &&
							hoverRegion !== null &&
							chartData?.isLand && (
								<Row
									label="AR"
									value={(activePastaDebug?.ar[hoverRegion] ?? 0).toFixed(2)}
								/>
							)}
						{colorMode === "grs" &&
							hoverRegion !== null &&
							chartData?.isLand && (
								<Row
									label="GrS"
									value={(activePastaDebug?.grs[hoverRegion] ?? 0).toFixed(2)}
								/>
							)}
						{colorMode === "gar" &&
							hoverRegion !== null &&
							chartData?.isLand && (
								<Row
									label="GAR"
									value={(activePastaDebug?.gar[hoverRegion] ?? 0).toFixed(2)}
								/>
							)}
						{colorMode === "terrainFeatures" &&
							terrainFeatureSwatches.length > 0 && (
								<MultiSwatchRow
									label="Features"
									values={terrainFeatureSwatches}
								/>
							)}
						{colorMode === "dangerZones" &&
							hoverHazards &&
							(() => {
								if (dangerSubMode === "cyclone") {
									return (
										<SwatchRow
											label="Cyclone"
											value={`${Math.round(hoverHazards.cyclone * 100)}%`}
											color={rgbToCss(cycloneLandColor(hoverHazards.cyclone))}
										/>
									)
								}
								if (dangerSubMode === "tornado") {
									return (
										<SwatchRow
											label="Tornado"
											value={`${Math.round(hoverHazards.tornado * 100)}%`}
											color={rgbToCss(tornadoLandColor(hoverHazards.tornado))}
										/>
									)
								}
								if (dangerSubMode === "tidal") {
									const tidalM = hoverHazards.tidal
									const tidalDisplay =
										unitSystem === "imperial"
											? `${(tidalM * 3.28084).toFixed(1)} ft`
											: `${tidalM.toFixed(1)} m`
									const swatchRgb = tidalTierColor(tidalM)
									return (
										<SwatchRow
											label="Tidal Range"
											value={tidalDisplay}
											color={rgbToCss(swatchRgb)}
										/>
									)
								}
								if (dangerSubMode === "volcanic") {
									return (
										<SwatchRow
											label="Volcanic"
											value={`${Math.round(hoverHazards.volcano * 100)}%`}
											color={rgbToCss(volcanicLandColor(hoverHazards.volcano))}
										/>
									)
								}
								if (dangerSubMode === "earthquake") {
									return (
										<SwatchRow
											label="Earthquake"
											value={`${Math.round(hoverHazards.earthquake * 100)}%`}
											color={rgbToCss(dangerColor(hoverHazards.danger))}
										/>
									)
								}
								// Show the combined danger score for the default case
								return (
									<SwatchRow
										label="Danger"
										value={`${Math.round(hoverHazards.danger * 100)}%`}
										color={rgbToCss(dangerColor(hoverHazards.danger))}
									/>
								)
							})()}
						{hoverTopography && (
							<SwatchRow
								label="Topography"
								value={hoverTopography}
								color={topographySwatch}
							/>
						)}
						{hoverClimateDisplay && (
							<SwatchRow
								label="Climate"
								value={hoverClimateDisplay}
								color={climateColor}
							/>
						)}
						{hoverBiome && (
							<SwatchRow
								label="Veg"
								value={hoverBiome}
								color={vegetationSwatch}
							/>
						)}
						{hoverLakeKind && (
							<Row label="Lake type" value={TEXT.titleCase(hoverLakeKind)} />
						)}
						{lakeAverageAnnualPrecip !== null && (
							<Row
								label="Lake Avg Rain"
								value={formatPrecipitation(
									lakeAverageAnnualPrecip,
									unitSystem,
									0,
								)}
							/>
						)}
						{colorMode === "rainfallSeasonality" &&
							hoverRegion !== null &&
							world?.rainfall &&
							showPrecipChart && (
								<Row
									label="Rain Δ"
									value={formatPrecipitation(
										getRainfallSeasonality({
											monthly: world.rainfall.monthly,
											numRegions: world.mesh.numRegions,
											region: hoverRegion,
										}),
										unitSystem,
										0,
									)}
								/>
							)}
						{colorMode === "precipitation" && hoverRainfall !== null && (
							<Row
								label="Rain"
								value={formatPrecipitation(hoverRainfall, unitSystem, 0)}
							/>
						)}
						{colorMode === "cloudCover" && hoverCloudCover && (
							<Row
								label="Cloud Cover"
								value={`${(hoverCloudCover.value * 100).toFixed(0)}%`}
							/>
						)}
						{colorMode === "realPrecipitation" && hoverRealRainfall && (
							<Row
								label="Observed Rain"
								value={formatPrecipitation(
									hoverRealRainfall.value,
									unitSystem,
									0,
								)}
							/>
						)}
						{colorMode === "realCloudCover" && hoverRealCloudCover && (
							<Row
								label="Observed Clouds"
								value={`${(hoverRealCloudCover.value * 100).toFixed(0)}%`}
							/>
						)}
						{colorMode === "precipitationDiff" && hoverRainfallDiff && (
							<Row
								label="Rain Diff"
								value={`${hoverRainfallDiff.value >= 0 ? "+" : ""}${formatPrecipitation(
									hoverRainfallDiff.value,
									unitSystem,
									0,
								)}`}
							/>
						)}
						{hoverTradeGood && (
							<SwatchRow
								label="Trade Good"
								value={hoverTradeGood.name}
								color={buildTradeGoodSwatchColor(hoverTradeGood.materialIndex)}
							/>
						)}
						{hoverOceanDist !== null && hoverOceanDist > 0 && (
							<Row
								label="Ocean dist"
								value={formatDistance(hoverOceanDist, unitSystem)}
							/>
						)}
						{hoverDistCoast !== null && (
							<Row
								label="Coast dist"
								value={
									hoverDistCoastKm === Infinity
										? "∞"
										: hoverDistCoastKm !== null
											? formatDistance(hoverDistCoastKm, unitSystem)
											: "—"
								}
							/>
						)}
					</>
				)}
				{showSociety && hoverTimezone && (
					<SwatchRow
						label="Timezone"
						value={hoverTimezone}
						color={timezoneSwatch}
					/>
				)}
				{showSociety && hoverProvince !== null && hoverProvince >= 0 && (
					<>
						{(historyHoverOverride?.provinceName ?? provinceName) && (
							<SwatchRow
								label="Province"
								value={`#${hoverProvinceDisplayId} ${historyHoverOverride?.provinceName ?? provinceName ?? ""}`}
								color={null}
							/>
						)}
						{historyHoverOverride?.landStatus && (
							<Row label="Land" value={historyHoverOverride.landStatus.label} />
						)}
						{historyHoverOverride?.nationName && (
							<SwatchRow
								label="Nation"
								value={historyHoverOverride.nationName}
								color={historyHoverOverride.nationColor}
							/>
						)}
						{historyHoverOverride?.governmentLabel && (
							<SwatchRow
								label="Government"
								value={historyHoverOverride.governmentLabel}
								color={historyHoverOverride.governmentColor}
							/>
						)}
						{historyHoverOverride?.titleLabel && (
							<Row label="Title" value={historyHoverOverride.titleLabel} />
						)}
						{historyHoverOverride?.liegeLabel && (
							<Row label="Liege" value={historyHoverOverride.liegeLabel} />
						)}
						{historyHoverOverride?.realmLabel && (
							<Row label="Realm" value={historyHoverOverride.realmLabel} />
						)}
					</>
				)}
				{showSociety && (
					<>
						{orderedSocietyEntries.map((item) =>
							item.color ? (
								<SwatchRow
									key={item.label}
									label={item.label}
									value={item.value}
									color={item.color}
								/>
							) : (
								<Row key={item.label} label={item.label} value={item.value} />
							),
						)}
					</>
				)}
				{showGeography && chartData && world?.climate && (
					<div className="space-y-2 border-t border-white/5 pt-1">
						<SeriesBars
							values={chartData.daylight}
							labels={MONTH_SHORT}
							label="Daylight"
							colorForValue={(value) => rgbToCss(daylightColor(value))}
							activeIndex={activeBarIndex}
							summary={buildSummary(
								chartData.daylight.reduce((sum, value) => sum + value, 0) /
									chartData.daylight.length,
								{
									prefix: "AVG",
									unit: "h",
									formatValue: (value) => value.toFixed(1),
								},
							)}
							formatValue={(value) => value.toFixed(0)}
							tooltipLabel={({ index, value }) =>
								`${monthLabels[index + 1]}: ${value.toFixed(0)} h`
							}
							showValues
						/>
						{activeDtrSeries &&
						(colorMode === "dtr" ||
							colorMode === "realDtr" ||
							colorMode === "dtrDiff") &&
						activeDtrSeries.monthly.length === 12 ? (
							<SeriesBars
								values={activeDtrSeries.monthly}
								labels={MONTH_SHORT}
								label={
									colorMode === "realDtr"
										? "Observed DTR"
										: colorMode === "dtrDiff"
											? "DTR Diff"
											: "DTR"
								}
								colorForValue={(value) =>
									colorMode === "dtrDiff"
										? currentImpactColor(value)
										: dtrChartColor(value)
								}
								activeIndex={activeBarIndex}
								summary={buildSummary(activeDtrSeries.annual, {
									prefix: "AVG",
									formatValue: (value) =>
										`${colorMode === "dtrDiff" && value >= 0 ? "+" : ""}${formatTemperatureDelta(value, unitSystem, 1)}`,
								})}
								formatValue={(value) => {
									const formatted = formatTemperatureDelta(
										value,
										unitSystem,
										1,
									).replace(/ ?°[CF]$/, "")
									return colorMode === "dtrDiff" && value >= 0
										? `+${formatted}`
										: formatted
								}}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${value >= 0 && colorMode === "dtrDiff" ? "+" : ""}${formatTemperatureDelta(value, unitSystem, 1)}`
								}
								showValues
							/>
						) : (colorMode === "misery" || colorMode === "realMisery") &&
							hoverMisery &&
							hoverMisery.monthly.length === 12 ? (
							<SeriesBars
								values={hoverMisery.monthly}
								labels={MONTH_SHORT}
								label={colorMode === "realMisery" ? "Observed MI" : "MI"}
								colorForValue={(value) => miseryChartColor(value)}
								activeIndex={activeBarIndex}
								summary={buildSummary(hoverMisery.annual, {
									prefix: "AVG",
									formatValue: (value) =>
										formatTemperature(value, unitSystem, 1),
								})}
								formatValue={(value) =>
									formatTemperature(value, unitSystem, 1).replace(
										/ ?°[CF]$/,
										"",
									)
								}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${formatTemperature(value, unitSystem, 1)}`
								}
								showValues
							/>
						) : colorMode === "cloudCover" &&
							hoverCloudCover &&
							hoverCloudCover.monthly.length === 12 ? (
							<SeriesBars
								values={hoverCloudCover.monthly}
								labels={MONTH_SHORT}
								label="Cloud Cover"
								colorForValue={(value) => rgbToCss(cloudCoverColor(value))}
								activeIndex={activeBarIndex}
								summary={buildSummary(hoverCloudCover.annual, {
									prefix: "AVG",
									formatValue: (value) => `${(value * 100).toFixed(0)}%`,
								})}
								formatValue={(value) => `${(value * 100).toFixed(0)}`}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${(value * 100).toFixed(0)}%`
								}
								showValues
							/>
						) : colorMode === "realCloudCover" &&
							hoverRealCloudCover &&
							hoverRealCloudCover.monthly.length === 12 ? (
							<SeriesBars
								values={hoverRealCloudCover.monthly}
								labels={MONTH_SHORT}
								label="Observed Cloud"
								colorForValue={(value) => rgbToCss(cloudCoverColor(value))}
								activeIndex={activeBarIndex}
								summary={buildSummary(hoverRealCloudCover.annual, {
									prefix: "AVG",
									formatValue: (value) => `${(value * 100).toFixed(0)}%`,
								})}
								formatValue={(value) => `${(value * 100).toFixed(0)}`}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${(value * 100).toFixed(0)}%`
								}
								showValues
							/>
						) : dataVariant === "observed" &&
							hoverRealTemperature &&
							hoverRealTemperature.monthly.length === 12 ? (
							<SeriesBars
								values={chartData.realTemps}
								labels={MONTH_SHORT}
								label="Observed Temp"
								colorForValue={(value) => tempColor(value)}
								activeIndex={activeBarIndex}
								summary={buildSummary(hoverRealTemperature.annual, {
									prefix: "AVG",
									formatValue: (value) =>
										formatTemperature(value, unitSystem, 1),
								})}
								formatValue={(value) =>
									formatTemperature(value, unitSystem, 1).replace(
										/ ?°[CF]$/,
										"",
									)
								}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${formatTemperature(value, unitSystem, 1)}`
								}
								showValues
							/>
						) : colorMode === "temperatureDiff" &&
							hoverTemperatureDiff &&
							hoverTemperatureDiff.monthly.length === 12 ? (
							<SeriesBars
								values={chartData.tempDiffs}
								labels={MONTH_SHORT}
								label="EBM - Real"
								colorForValue={(value) =>
									value >= 0 ? "rgb(220, 90, 56)" : "rgb(64, 126, 220)"
								}
								activeIndex={activeBarIndex}
								summary={buildSummary(hoverTemperatureDiff.annual, {
									prefix: "AVG",
									formatValue: (value) =>
										formatTemperatureDelta(value, unitSystem, 1),
								})}
								formatValue={(value) =>
									formatTemperatureDelta(value, unitSystem, 1).replace(
										/ ?°[CF]$/,
										"",
									)
								}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${formatTemperatureDelta(value, unitSystem, 1)}`
								}
								showValues
							/>
						) : (
							<SeriesBars
								values={chartData.temps}
								labels={MONTH_SHORT}
								label={
									!chartData.isLand && supportsOceanClimate(world)
										? "SST"
										: "Temp"
								}
								colorForValue={(value) => tempColor(value)}
								activeIndex={activeBarIndex}
								summary={buildSummary(annualTemp ?? undefined, {
									prefix: "AVG",
									formatValue: (value) =>
										formatTemperature(value, unitSystem, 1),
								})}
								formatValue={(value) =>
									formatTemperature(value, unitSystem, 1).replace(
										/ ?°[CF]$/,
										"",
									)
								}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${formatTemperature(value, unitSystem, 1)}`
								}
								showValues
							/>
						)}
						{hoverRegion !== null &&
							activePastaDebug?.minT &&
							activePastaDebug?.maxT && (
								<div className="flex justify-between font-mono text-[9px] text-slate-400">
									<span>
										MIN{" "}
										<span className="text-slate-200">
											{formatTemperature(
												activePastaDebug.minT[hoverRegion],
												unitSystem,
											)}
										</span>
									</span>
									<span>
										MAX{" "}
										<span className="text-slate-200">
											{formatTemperature(
												activePastaDebug.maxT[hoverRegion],
												unitSystem,
											)}
										</span>
									</span>
								</div>
							)}
						{(colorMode === "humidity" ||
							colorMode === "realHumidity" ||
							colorMode === "humidityDiff") &&
						(colorMode === "humidity"
							? hoverHumidity
							: colorMode === "realHumidity"
								? hoverRealHumidity
								: hoverHumidityDiff
						)?.monthly.length === 12 ? (
							<SeriesBars
								values={
									(colorMode === "humidity"
										? hoverHumidity
										: colorMode === "realHumidity"
											? hoverRealHumidity
											: hoverHumidityDiff
									)?.monthly ?? []
								}
								labels={MONTH_SHORT}
								label={
									colorMode === "realHumidity"
										? "Observed RH"
										: colorMode === "humidityDiff"
											? "RH Diff"
											: "Humidity"
								}
								colorForValue={(value) =>
									colorMode === "humidityDiff"
										? currentImpactColor(value)
										: humidityChartColor(value)
								}
								activeIndex={activeBarIndex}
								summary={buildSummary(
									(colorMode === "humidity"
										? hoverHumidity
										: colorMode === "realHumidity"
											? hoverRealHumidity
											: hoverHumidityDiff
									)?.annual,
									{
										prefix: "AVG",
										formatValue: (value) =>
											`${colorMode === "humidityDiff" && value >= 0 ? "+" : ""}${value.toFixed(0)}%`,
									},
								)}
								formatValue={(value) =>
									`${colorMode === "humidityDiff" && value >= 0 ? "+" : ""}${value.toFixed(0)}`
								}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${colorMode === "humidityDiff" && value >= 0 ? "+" : ""}${value.toFixed(0)}%`
								}
								showValues
							/>
						) : dataVariant === "observed" &&
							hoverRealRainfall &&
							hoverRealRainfall.monthly.length === 12 ? (
							<SeriesBars
								values={hoverRealRainfall.monthly}
								labels={MONTH_SHORT}
								label="Observed Rain"
								colorForValue={(value) => rainColor(value)}
								activeIndex={activeBarIndex}
								summary={buildSummary(hoverRealRainfall.annual, {
									prefix: "ANN",
									formatValue: (value) =>
										formatPrecipitation(value, unitSystem, 0),
								})}
								formatValue={(value) =>
									formatPrecipitation(value, unitSystem, 0).replace(
										/ (mm|in)$/,
										"",
									)
								}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${formatPrecipitation(value, unitSystem, 0)}`
								}
								showValues
							/>
						) : colorMode === "precipitationDiff" &&
							hoverRainfallDiff &&
							hoverRainfallDiff.monthly.length === 12 ? (
							<SeriesBars
								values={hoverRainfallDiff.monthly}
								labels={MONTH_SHORT}
								label="Rain Diff"
								colorForValue={(value) =>
									value >= 0 ? "rgb(66, 148, 170)" : "rgb(196, 116, 46)"
								}
								activeIndex={activeBarIndex}
								summary={buildSummary(hoverRainfallDiff.annual, {
									prefix: "ANN",
									formatValue: (value) =>
										`${value >= 0 ? "+" : ""}${formatPrecipitation(value, unitSystem, 0)}`,
								})}
								formatValue={(value) =>
									`${value >= 0 ? "+" : ""}${formatPrecipitation(
										value,
										unitSystem,
										0,
									).replace(/ (mm|in)$/, "")}`
								}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${value >= 0 ? "+" : ""}${formatPrecipitation(value, unitSystem, 0)}`
								}
								showValues
							/>
						) : (
							showPrecipChart && (
								<SeriesBars
									values={chartData.precip}
									labels={MONTH_SHORT}
									label="Precip"
									colorForValue={(value) => rainColor(value)}
									activeIndex={activeBarIndex}
									summary={buildSummary(annualPrecip ?? undefined, {
										prefix: "ANN",
										formatValue: (value) =>
											formatPrecipitation(value, unitSystem, 0),
									})}
									formatValue={(value) =>
										formatPrecipitation(value, unitSystem, 0).replace(
											/ (mm|in)$/,
											"",
										)
									}
									tooltipLabel={({ index, value }) =>
										`${monthLabels[index + 1]}: ${formatPrecipitation(value, unitSystem, 0)}`
									}
									showValues
								/>
							)
						)}
						{colorMode === "pet" && !!chartData?.isLand && (
							<SeriesBars
								values={chartData.pet}
								labels={MONTH_SHORT}
								label="PET"
								colorForValue={(value) => petColor(value)}
								activeIndex={activeBarIndex}
								summary={buildSummary(
									chartData.pet.reduce((sum, value) => sum + value, 0),
									{
										prefix: "ANN",
										formatValue: (value) =>
											formatPrecipitation(value, unitSystem, 0),
									},
								)}
								formatValue={(value) =>
									formatPrecipitation(value, unitSystem, 0).replace(
										/ (mm|in)$/,
										"",
									)
								}
								tooltipLabel={({ index, value }) =>
									`${monthLabels[index + 1]}: ${formatPrecipitation(value, unitSystem, 0)}`
								}
								showValues
							/>
						)}
						{colorMode === "aet" &&
							!!chartData?.isLand &&
							chartData.aet.some((v) => v > 0) && (
								<SeriesBars
									values={chartData.aet}
									labels={MONTH_SHORT}
									label="AET"
									colorForValue={(value) => aetColor(value)}
									activeIndex={activeBarIndex}
									summary={buildSummary(
										chartData.aet.reduce((sum, value) => sum + value, 0),
										{
											prefix: "ANN",
											formatValue: (value) =>
												formatPrecipitation(value, unitSystem, 0),
										},
									)}
									formatValue={(value) =>
										formatPrecipitation(value, unitSystem, 0).replace(
											/ (mm|in)$/,
											"",
										)
									}
									tooltipLabel={({ index, value }) =>
										`${monthLabels[index + 1]}: ${formatPrecipitation(value, unitSystem, 0)}`
									}
									showValues
								/>
							)}
						{colorMode === "gdd" &&
							pastaMonthlyData &&
							!!chartData?.isLand &&
							(() => {
								const rawGdd = activePastaDebug?.gdd[hoverRegion] ?? undefined
								const isInfGdd = rawGdd !== undefined && rawGdd >= 99999
								return (
									<SeriesBars
										values={pastaMonthlyData.gdd}
										labels={MONTH_SHORT}
										label="GDD"
										colorForValue={(value) => gddColor(value)}
										activeIndex={activeBarIndex}
										summary={buildSummary(rawGdd, {
											prefix: isInfGdd ? "" : "ANN",
											formatValue: (value) =>
												value >= 99999 ? "∞" : value.toFixed(0),
										})}
										formatValue={(value) =>
											value >= 99999 ? "∞" : value.toFixed(0)
										}
										tooltipLabel={({ index, value }) =>
											`${monthLabels[index + 1]}: ${value >= 99999 ? "∞" : value.toFixed(0)}`
										}
										showValues
									/>
								)
							})()}
						{colorMode === "gint" &&
							pastaMonthlyData &&
							!!chartData?.isLand && (
								<SeriesBars
									values={pastaMonthlyData.gint}
									labels={MONTH_SHORT}
									label="GInt"
									colorForValue={(value) => gintColor(value)}
									activeIndex={activeBarIndex}
									summary={buildSummary(activePastaDebug?.gint[hoverRegion], {
										prefix: "ANN",
										formatValue: (value) =>
											value >= 99999 ? "∞" : `${value.toFixed(0)} °C·d`,
									})}
									formatValue={(value) => value.toFixed(0)}
									tooltipLabel={({ index, value }) =>
										`${monthLabels[index + 1]}: ${value.toFixed(0)}`
									}
									showValues
								/>
							)}
						{(colorMode === "oceanCurrents" || showOceanCurrentOverlay) &&
							hasCurrentImpact &&
							hoverOceanCurrents !== null && (
								<div className="space-y-1 border-t border-white/5 pt-1">
									<SeriesBars
										values={hoverOceanCurrents.monthlySst}
										labels={MONTH_SHORT}
										label="Modeled SST Anomaly"
										colorForValue={(value) => currentImpactColor(value)}
										activeIndex={activeBarIndex}
										formatValue={(value) =>
											`${value >= 0 ? "+" : ""}${formatTemperatureDelta(value, unitSystem, 1).replace(/ ?°[CF]$/, "")}`
										}
										summary={buildSummary(hoverOceanCurrents.sst, {
											prefix: "avg",
											formatValue: (value) =>
												`${value >= 0 ? "+" : ""}${formatTemperatureDelta(value, unitSystem, 1)}`,
										})}
										tooltipLabel={({ index, value }) =>
											`${monthLabels[index + 1]}: ${value >= 0 ? "+" : ""}${formatTemperatureDelta(value, unitSystem, 1)}`
										}
										showValues
									/>
								</div>
							)}
						{(colorMode === "oceanCurrents" || showOceanCurrentOverlay) &&
							hasSstAnomaly &&
							hoverOceanCurrents !== null &&
							hoverOceanCurrents.sstAnomalyMonthly !== null && (
								<div className="space-y-1 border-t border-white/5 pt-1">
									<SeriesBars
										values={hoverOceanCurrents.sstAnomalyMonthly}
										labels={MONTH_SHORT}
										label="Observed SST Anomaly"
										colorForValue={(value) => currentImpactColor(value)}
										activeIndex={activeBarIndex}
										formatValue={(value) =>
											`${value >= 0 ? "+" : ""}${formatTemperatureDelta(value, unitSystem, 1).replace(/ ?°[CF]$/, "")}`
										}
										summary={buildSummary(
											hoverOceanCurrents.sstAnomalyAverage ?? undefined,
											{
												prefix: "avg",
												formatValue: (value) =>
													`${value >= 0 ? "+" : ""}${formatTemperatureDelta(value, unitSystem, 1)}`,
											},
										)}
										tooltipLabel={({ index, value }) =>
											`${monthLabels[index + 1]}: ${value >= 0 ? "+" : ""}${formatTemperatureDelta(value, unitSystem, 1)}`
										}
										showValues
									/>
								</div>
							)}
						{showRivers &&
							hoverRiver &&
							hoverRiver.flow_monthly.length === 12 && (
								<SeriesBars
									values={hoverRiver.flow_monthly}
									labels={MONTH_SHORT}
									label={
										hoverRiver.riverId >= 0
											? `${getRiverName(hoverRiver.riverId)} River`
											: `River #${hoverRiver.riverId}`
									}
									colorForValue={(value) => flowColor(value)}
									activeIndex={activeBarIndex}
									summary={buildSummary(hoverRiver.flow, {
										formatValue: (value) =>
											formatFlowRate(value, unitSystem, formatCompactNumber),
									})}
									formatValue={(value) =>
										formatFlowRate(
											value,
											unitSystem,
											formatCompactNumber,
										).replace(/ (m³\/s|ft³\/s)$/, "")
									}
									tooltipLabel={({ index, value }) =>
										`${monthLabels[index + 1]}: ${formatFlowRate(value, unitSystem, formatCompactNumber)}`
									}
									showValues
								/>
							)}
						{showRivers && hoverRiver && hoverRiver.lengthKm > 0 && (
							<div className="-mt-1 font-mono text-[9px] text-slate-500">
								Length {formatDistance(hoverRiver.lengthKm, unitSystem)}
							</div>
						)}
						{(showWindArrows || colorMode === "wind") &&
							hoverWindMonthly &&
							(() => {
								const speedFmt = (v: number) =>
									unitSystem === "imperial"
										? `${(v * 2.237).toFixed(0)}`
										: `${v.toFixed(0)}`
								return (
									<SeriesBars
										values={hoverWindMonthly.map((m) => m.speedMs)}
										labels={hoverWindMonthly.map((m) => m.dir)}
										subLabels={MONTH_SHORT}
										label="Wind"
										colorForValue={(value) => windSpeedColorCss(value)}
										activeIndex={activeBarIndex}
										summary={buildSummary(
											hoverWindMonthly.reduce((sum, m) => sum + m.speedMs, 0) /
												hoverWindMonthly.length,
											{
												prefix: "AVG",
												unit: unitSystem === "imperial" ? "mph" : "m/s",
												formatValue: (value) =>
													unitSystem === "imperial"
														? (value * 2.237).toFixed(1)
														: value.toFixed(1),
											},
										)}
										formatValue={speedFmt}
										tooltipLabel={({ label, value, index }) =>
											`${monthLabels[index + 1]}: ${value.toFixed(1)} m/s from ${label}`
										}
										showValues
									/>
								)
							})()}
					</div>
				)}
			</div>
		</FloatingPanel>
	)
}
