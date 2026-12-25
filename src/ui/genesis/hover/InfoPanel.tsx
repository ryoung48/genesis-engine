import React from "react"
import type { RiverRegime } from "@/model/geography/terrain/rivers/regime/types"
import { COLOR } from "@/model/history/earth/color"
import type { WorldFrame } from "@/model/history/world-frame/types"
import { TEXT } from "@/model/shared/text"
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
	buildSummary,
	computeLakeAverageAnnualPrecipitation,
	windSpeedColorCss,
} from "@/ui/genesis/hover/info-panel-labels"
import {
	buildClimateSwatchColor,
	buildDemographicDisplayData,
	buildFarmingDisplayData,
	buildHolySiteDisplayData,
	buildHoverChartData,
	buildHoverDeposits,
	buildHoverGeology,
	buildHoverGroundwater,
	buildHoverKarst,
	buildHoverLakeKind,
	buildHoverLakeSeason,
	buildHoverQuakes,
	buildHoverSeabed,
	buildHoverShore,
	buildHoverVolcanoes,
	buildMarketDisplayData,
	buildPastaMonthlyData,
	buildTerrainFeatureSwatches,
	buildTopographySwatchColor,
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
import { monthLabels } from "@/ui/genesis/shared/constants"
import {
	type DataVariant,
	getBaseMapMode,
	getDataVariant,
} from "@/ui/genesis/shared/data-variant"
import type { DepositsView } from "@/ui/genesis/shared/deposits-view/types"
import { DISEASE_DISPLAY } from "@/ui/genesis/shared/disease-display"
import {
	isClimateColorMode,
	isHazardColorMode,
	isTitlesNationMode,
	type NationMapMode,
	type SocietyMapMode,
	terrainViewOf,
	zoneSubModeOf,
} from "@/ui/genesis/shared/map-modes"
import { supportsOceanClimate } from "@/ui/genesis/shared/ocean-climate"
import { getRainfallSeasonality } from "@/ui/genesis/shared/rainfall-seasonality"
import { getHeadcounts } from "@/ui/genesis/shared/region-colors"
import { basinColor } from "@/ui/genesis/shared/region-colors/palette"
import { TRADE_FLOWS } from "@/ui/genesis/shared/trade-flows"
import type { TradeMap } from "@/ui/genesis/shared/trade-flows/types"
import { TRADE_GOODS_VIEW } from "@/ui/genesis/shared/trade-goods-view"
import type { TradeGoodsView } from "@/ui/genesis/shared/trade-goods-view/types"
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

const RIVER_REGIME_LABELS: Record<RiverRegime, string> = {
	permanent: "Permanent",
	flood: "Yearly flood season",
	seasonal: "Seasonal",
	dry: "Dry most of the year",
}

function riverRegimeText(river: HoverRiver): string {
	if (!river.regime) return ""
	const parts = [`Regime ${RIVER_REGIME_LABELS[river.regime]}`]
	if (river.regime === "flood")
		parts[0] += ` (${monthLabels[river.floodFrom + 1]} to ${monthLabels[river.floodTo + 1]})`
	if (river.farFed) parts.push("fed from far upstream")
	return parts.join(" · ")
}

interface InfoPanelProps {
	hoverInfo: HoverInfo
	hoverElevationKm: number | null
	hoverTopography: string | null
	hoverCoordinates: string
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
	hoverHazards: HoverHazards | null
	hoverHotspot: HoverHotspot | null
	hoverRiver: HoverRiver | null
	hoverTerrainFeature: HoverTerrainFeature | null
	hoverOceanCurrents: HoverOceanCurrents | null
	hoverWindSpeed: number | null
	hoverWaveHeightM: number | null
	hoverWindDir: string | null
	hoverWindMonthly: Array<{ speedMs: number; dir: string }> | null
	showRivers?: boolean
	showHolySites: boolean
	/** Set while the disease overlay is on. */
	diseaseFrame: WorldFrame | null
	colorMode: ColorMode
	nationMode: NationMapMode
	populationMode: SocietyMapMode
	provinceNation: Int32Array | null
	dataVariant: DataVariant
	selectedTimeMs: number | null
	displayMonth: number
	clockMonthMode: "annual" | "monthly"
	clockMonth: number
	unitSystem: UnitSystem
	depositsView: DepositsView
	tradeGoodsView: TradeGoodsView
	tradeMap: TradeMap | null
	tradeFlowsGood: number | null
	world: SerializedGenesisWorld | null
	hoverCardRef: React.RefObject<HTMLDivElement | null>
	getProvinceName?: (provinceId: number) => string
	getLeaderName?: (nationId: number, timeMs: number) => string
	getDynastyName?: (dynastyId: number) => string
	getCultureName: (cultureId: number) => string
	getReligionName: (religionId: number) => string
	getLandmarkName: (landmarkId: number) => string
	getRiverName: (riverId: number) => string
	getOrganizationName: (orgId: string) => string
	/** Overrides the Nation/Government/Culture/Religion rows with real
	 * history for the currently-scrubbed date. Resolved by the caller
	 * (GenesisView); undefined when earth-history isn't active
	 * for the hovered province, in which case the usual procedural builders
	 * are used unchanged. */
	historyHoverOverride?: {
		nationName: string | null
		nationColor: string | null
		dynasty: string | null
		organizationIds: string[]
		governmentLabel: string | null
		governmentColor: string | null
		cultureName: string | null
		cultureColor: string | null
		religionName: string | null
		religionColor: string | null
		/** Real EU4 province name (geo-explorer's political.json), overrides
		 * the generic "Province N" placeholder from procedural naming. */
		provinceName: string | null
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
	hoverHazards,
	hoverRiver,
	hoverTerrainFeature,
	hoverOceanCurrents,
	hoverWindSpeed,
	hoverWaveHeightM,
	hoverWindDir,
	hoverWindMonthly,
	showRivers = false,
	showHolySites,
	diseaseFrame,
	colorMode,
	nationMode,
	populationMode,
	provinceNation,
	dataVariant,
	displayMonth,
	clockMonthMode,
	clockMonth,
	unitSystem,
	depositsView,
	tradeGoodsView,
	tradeMap,
	tradeFlowsGood,
	selectedTimeMs,
	world,
	hoverCardRef,
	getProvinceName,
	getCultureName,
	getReligionName,
	getLandmarkName,
	getRiverName,
	getOrganizationName,
	historyHoverOverride,
}) => {
	const activeBarIndex =
		clockMonthMode === "monthly" ? clockMonth : displayMonth - 1
	const baseMode = getBaseMapMode(colorMode)
	const terrainView = terrainViewOf(colorMode)
	const zoneMode = zoneSubModeOf(colorMode)
	const showElevation = terrainView === "elevation"
	const showVegetation = terrainView === "vegetation"
	const showPopulation = baseMode === "population"
	const showPolitics = colorMode === "nations"
	const showTitles = showPolitics && isTitlesNationMode(nationMode)
	const showNation =
		showPolitics &&
		(nationMode === "borders" ||
			nationMode === "borderShadow" ||
			nationMode === "subjects")
	const showCurrents = colorMode === "oceanCurrents"
	const showBasin = colorMode === "basins"
	const hoverRegion = hoverInfo.region
	const basinId = showBasin ? (world?.rivers?.basinId?.[hoverRegion] ?? -1) : -1
	const chartData =
		isClimateColorMode(colorMode) || showCurrents
			? buildHoverChartData({ hoverInfo, world })
			: null
	const showObservedPasta = getDataVariant(colorMode) === "observed"
	const activePastaDebug = showObservedPasta
		? world?.realPastaDebug
		: world?.pastaDebug
	const pastaMonthlyData =
		colorMode === "gdd" || colorMode === "gint"
			? buildPastaMonthlyData(hoverInfo, world, showObservedPasta)
			: null
	const landmarkShare =
		hoverLandmark?.size != null && world?.mesh.numRegions
			? (hoverLandmark.size / world.mesh.numRegions) * 100
			: null
	const annualTemp = world?.climate?.temperature_avg?.[hoverRegion]
	const annualPrecip = chartData
		? chartData.precip.reduce((sum, value) => sum + value, 0)
		: null
	const lakeAverageAnnualPrecip =
		colorMode === "precipitation"
			? computeLakeAverageAnnualPrecipitation(hoverLandmark, world)
			: null
	const showPrecipChart =
		!!world?.rainfall &&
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
	const climateColor = zoneMode
		? buildClimateSwatchColor(hoverRegion, world, colorMode)
		: null
	const vegetationSwatch = showVegetation
		? buildVegetationSwatchColor({
				hoverRegion,
				world,
				colorMode,
			})
		: null
	const topographySwatch =
		colorMode === "topography"
			? buildTopographySwatchColor(hoverRegion, world)
			: null
	const timezoneSwatch =
		colorMode === "timezone" && world
			? rgbToCss(TIMEZONE.regionColor({ world, region: hoverRegion }))
			: null
	const terrainFeatureSwatches =
		colorMode === "terrainFeatures"
			? buildTerrainFeatureSwatches(hoverTerrainFeature)
			: []
	const slopeScoreByRegion = world?.slopeScore ?? null
	const hoverSlopePercent =
		colorMode === "topography" && slopeScoreByRegion
			? slopeScoreByRegion[hoverRegion] * 100
			: null
	const hoverGeology =
		colorMode === "rock" || colorMode === "soil"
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
			colorMode: baseMode,
		}),
		...buildHoverVolcanoes({
			world,
			region: hoverRegion,
			colorMode,
		}),
		...buildHoverQuakes({
			world,
			region: hoverRegion,
			colorMode,
		}),
	]
	const hoverLakeKind =
		colorMode === "topography" || showBasin
			? buildHoverLakeKind({ world, region: hoverRegion })
			: null
	const hoverLakeSeason =
		colorMode === "topography" || showBasin
			? buildHoverLakeSeason({ world, region: hoverRegion, unitSystem })
			: null
	const hasCurrentImpact =
		showCurrents &&
		dataVariant !== "observed" &&
		hoverOceanCurrents !== null &&
		hoverOceanCurrents.monthlySst.some((value) => Math.abs(value) > 0.01)
	const hasSstAnomaly =
		showCurrents &&
		dataVariant === "observed" &&
		hoverOceanCurrents !== null &&
		hoverOceanCurrents.sstAnomalyMonthly !== null
	const nationHeadcount =
		React.useMemo(
			() =>
				showPopulation && populationMode === "nationTotal" && world
					? getHeadcounts({
							world,
							populationMode,
							variant: getDataVariant(colorMode),
							provinceNation,
						})
					: null,
			[showPopulation, populationMode, world, colorMode, provinceNation],
		)?.values[hoverProvince ?? -1] ?? null
	const hoverTradeGood =
		colorMode === "tradeGoods" ? getHoverTradeGood(hoverInfo, world) : null
	const tradeGoodFilter = TRADE_GOODS_VIEW.filterIndex(tradeGoodsView)
	const demographicDisplay =
		showPopulation && !historyHoverOverride?.landStatus?.uninhabited
			? buildDemographicDisplayData({
					populationMode,
					colorMode,
					hoverProvince,
					world,
					unitSystem,
					getCultureName,
					getReligionName,
					historyHoverOverride,
					nationHeadcount,
				})
			: null
	const holySiteRows = showHolySites
		? buildHolySiteDisplayData({ world, hoverProvince, getReligionName })
		: []
	const diseaseHover =
		diseaseFrame && hoverProvince !== null && hoverProvince >= 0
			? DISEASE_DISPLAY.hover({ frame: diseaseFrame, province: hoverProvince })
			: null
	const diseaseRows = diseaseHover
		? [
				{
					...diseaseHover,
					color: diseaseHover.color ? rgbToCss(diseaseHover.color) : null,
				},
			]
		: []
	const provinceNameForDisplay = (id: number) =>
		getProvinceName?.(id) ?? `Province ${id}`
	const modeEntries = !showPopulation
		? []
		: populationMode === "markets"
			? buildMarketDisplayData({
					world,
					hoverProvince,
					getProvinceName: provinceNameForDisplay,
				})
			: populationMode === "farming" || populationMode === "wayOfLife"
				? buildFarmingDisplayData({
						populationMode,
						hoverProvince,
						world,
						timeMs: selectedTimeMs,
						getProvinceName: provinceNameForDisplay,
					})
				: demographicDisplay
					? [demographicDisplay]
					: []
	const tradeEntries =
		tradeMap && hoverProvince !== null
			? TRADE_FLOWS.hover({
					trade: tradeMap,
					province: hoverProvince,
					good: tradeFlowsGood,
					getProvinceName: provinceNameForDisplay,
				})
			: []
	const societyEntries = [
		...modeEntries,
		...tradeEntries,
		...holySiteRows,
		...diseaseRows,
	]
	return (
		<FloatingPanel
			className="absolute top-3 right-3 z-20 w-64 px-3 py-2"
			padding="sm"
		>
			<div ref={hoverCardRef} className="space-y-0.5">
				<Row label="Coords" value={hoverCoordinates} />
				{showElevation && hoverLandmark && (
					<Row
						label={
							hoverLandmark.type
								? TEXT.titleCase(hoverLandmark.type)
								: "Landmark"
						}
						value={`${getLandmarkName(hoverLandmark.id)}${landmarkShare !== null ? ` (${landmarkShare.toFixed(1)}%)` : ""}`}
					/>
				)}
				{showElevation && hoverElevationKm !== null && (
					<Row
						label="Elev"
						value={formatElevation(hoverElevationKm, unitSystem)}
					/>
				)}
				{basinId >= 0 && (
					<SwatchRow
						label="Basin"
						value={`#${basinId}`}
						color={rgbToCss(basinColor(basinId))}
					/>
				)}
				{hoverGeology && colorMode === "rock" && (
					<SwatchRow
						label="Rock"
						value={hoverGeology.rock}
						color={hoverGeology.rockColor}
					/>
				)}
				{hoverGeology && colorMode === "soil" && (
					<SwatchRow
						label="Soil"
						value={hoverGeology.soil}
						color={hoverGeology.soilColor}
					/>
				)}
				{hoverGroundwater.map((row, index) => (
					<SwatchRow
						key={`${row.label}-${index}`}
						label={row.label}
						value={row.value}
						color={row.color}
					/>
				))}
				{colorMode === "temperatureDelta" && hoverTemperatureDelta !== null && (
					<Row
						label="Seasonality"
						value={formatTemperatureDelta(hoverTemperatureDelta, unitSystem)}
					/>
				)}
				{colorMode === "realTemperature" && hoverRealTemperature && (
					<Row
						label="Observed"
						value={formatTemperature(hoverRealTemperature.value, unitSystem, 1)}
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
						value={formatTemperatureDelta(hoverRealDtr.value, unitSystem, 1)}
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
					<Row label="Humidity" value={`${hoverHumidity.value.toFixed(0)}%`} />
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
				{colorMode === "wind" &&
					!hoverWindMonthly &&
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
				{zoneMode === "pasta" && hoverIceSummary && (
					<Row label="Ice" value={hoverIceSummary} />
				)}
				{colorMode === "ar" && chartData?.isLand && (
					<Row
						label="AR"
						value={(activePastaDebug?.ar[hoverRegion] ?? 0).toFixed(2)}
					/>
				)}
				{colorMode === "grs" && chartData?.isLand && (
					<Row
						label="GrS"
						value={(activePastaDebug?.grs[hoverRegion] ?? 0).toFixed(2)}
					/>
				)}
				{colorMode === "gar" && chartData?.isLand && (
					<Row
						label="GAR"
						value={(activePastaDebug?.gar[hoverRegion] ?? 0).toFixed(2)}
					/>
				)}
				{colorMode === "terrainFeatures" &&
					terrainFeatureSwatches.length > 0 && (
						<MultiSwatchRow label="Features" values={terrainFeatureSwatches} />
					)}
				{isHazardColorMode(colorMode) &&
					hoverHazards &&
					(() => {
						if (colorMode === "cyclone") {
							return (
								<SwatchRow
									label="Cyclone"
									value={`${Math.round(hoverHazards.cyclone * 100)}%`}
									color={rgbToCss(cycloneLandColor(hoverHazards.cyclone))}
								/>
							)
						}
						if (colorMode === "tornado") {
							return (
								<SwatchRow
									label="Tornado"
									value={`${Math.round(hoverHazards.tornado * 100)}%`}
									color={rgbToCss(tornadoLandColor(hoverHazards.tornado))}
								/>
							)
						}
						if (colorMode === "tidalRange") {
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
						if (colorMode === "volcanic") {
							return (
								<SwatchRow
									label="Volcanic"
									value={`${Math.round(hoverHazards.volcano * 100)}%`}
									color={rgbToCss(volcanicLandColor(hoverHazards.volcano))}
								/>
							)
						}
						return (
							<SwatchRow
								label="Earthquake"
								value={`${Math.round(hoverHazards.earthquake * 100)}%`}
								color={rgbToCss(dangerColor(hoverHazards.danger))}
							/>
						)
					})()}
				{colorMode === "topography" && hoverTopography && (
					<SwatchRow
						label="Topography"
						value={
							hoverSlopePercent === null
								? hoverTopography
								: `${hoverTopography} (${hoverSlopePercent.toFixed(1)}% slope)`
						}
						color={topographySwatch}
					/>
				)}
				{zoneMode && hoverClimateDisplay && (
					<SwatchRow
						label="Climate"
						value={hoverClimateDisplay}
						color={climateColor}
					/>
				)}
				{showVegetation && hoverBiome && (
					<SwatchRow label="Veg" value={hoverBiome} color={vegetationSwatch} />
				)}
				{hoverLakeKind && (
					<Row label="Lake type" value={TEXT.titleCase(hoverLakeKind)} />
				)}
				{hoverLakeSeason && <Row label="Lake season" value={hoverLakeSeason} />}
				{lakeAverageAnnualPrecip !== null && (
					<Row
						label="Lake Avg Rain"
						value={formatPrecipitation(lakeAverageAnnualPrecip, unitSystem, 0)}
					/>
				)}
				{colorMode === "rainfallSeasonality" &&
					world?.rainfall &&
					showPrecipChart && (
						<Row
							label="Seasonality"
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
						value={formatPrecipitation(hoverRealRainfall.value, unitSystem, 0)}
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
				{hoverTradeGood &&
					(tradeGoodFilter === null ||
						tradeGoodFilter === hoverTradeGood.index) && (
						<SwatchRow
							label="Trade Good"
							value={hoverTradeGood.name}
							color={rgbToCss(hoverTradeGood.color)}
						/>
					)}
				{colorMode === "timezone" && hoverTimezone && (
					<SwatchRow
						label="Timezone"
						value={hoverTimezone}
						color={timezoneSwatch}
					/>
				)}
				{hoverProvince !== null && hoverProvince >= 0 && (
					<>
						{showNation && historyHoverOverride?.landStatus && (
							<Row label="Land" value={historyHoverOverride.landStatus.label} />
						)}
						{showNation && historyHoverOverride?.nationName && (
							<SwatchRow
								label="Nation"
								value={historyHoverOverride.nationName}
								color={historyHoverOverride.nationColor}
							/>
						)}
						{showPolitics &&
							nationMode === "government" &&
							historyHoverOverride?.governmentLabel && (
								<SwatchRow
									label="Government"
									value={historyHoverOverride.governmentLabel}
									color={historyHoverOverride.governmentColor}
								/>
							)}
						{showPolitics &&
							nationMode === "dynasty" &&
							historyHoverOverride?.dynasty && (
								<SwatchRow
									label="Dynasty"
									value={historyHoverOverride.dynasty}
									color={rgbToCss(
										COLOR.dynastyColor(historyHoverOverride.dynasty),
									)}
								/>
							)}
						{showPolitics &&
							nationMode === "organizations" &&
							!!historyHoverOverride?.organizationIds.length && (
								<Row
									label="Organizations"
									value={historyHoverOverride.organizationIds
										.map(getOrganizationName)
										.join(", ")}
								/>
							)}
						{showTitles && historyHoverOverride?.titleLabel && (
							<Row label="Title" value={historyHoverOverride.titleLabel} />
						)}
						{(showTitles || (showPolitics && nationMode === "subjects")) &&
							historyHoverOverride?.liegeLabel && (
								<Row label="Liege" value={historyHoverOverride.liegeLabel} />
							)}
						{showTitles && historyHoverOverride?.realmLabel && (
							<Row label="Realm" value={historyHoverOverride.realmLabel} />
						)}
					</>
				)}
				{societyEntries.map((item) =>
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
				{chartData && world?.climate && (
					<div className="space-y-2 border-t border-white/5 pt-1 empty:hidden">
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
						) : colorMode === "realTemperature" &&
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
							(colorMode === "temperature" ||
								colorMode === "temperatureDelta") && (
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
							)
						)}
						{colorMode === "temperatureDelta" &&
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
							(colorMode === "precipitation" ||
								colorMode === "rainfallSeasonality") &&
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
						{hasCurrentImpact && hoverOceanCurrents !== null && (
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
						{hasSstAnomaly &&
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
						{colorMode === "wind" &&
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
				{showRivers && hoverRiver && (
					<div className="space-y-2 border-t border-white/5 pt-1">
						{hoverRiver.flow_monthly.length === 12 && (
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
						{hoverRiver.lengthKm > 0 && (
							<div className="-mt-1 font-mono text-[9px] text-slate-500">
								Length {formatDistance(hoverRiver.lengthKm, unitSystem)}
							</div>
						)}
						{hoverRiver.regime && (
							<div className="-mt-1 font-mono text-[9px] text-slate-500">
								{riverRegimeText(hoverRiver)}
							</div>
						)}
					</div>
				)}
			</div>
		</FloatingPanel>
	)
}
