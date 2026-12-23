import { KOPPEN } from "@/model/climate/classification/koppen"
import { PASTA } from "@/model/climate/classification/pasta"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { CAVES } from "@/model/geography/terrain/caves"
import { EARTHQUAKES } from "@/model/geography/terrain/earthquakes"
import { ERUPTIONS } from "@/model/geography/terrain/eruptions"
import { OASES } from "@/model/geography/terrain/groundwater/oases"
import { SPRINGS } from "@/model/geography/terrain/groundwater/springs"
import { WETLANDS } from "@/model/geography/terrain/groundwater/wetlands"
import { GROUNDWATER_CONFIG } from "@/model/geography/terrain/groundwater-config"
import { KARST } from "@/model/geography/terrain/karst"
import { KARST_CAVES } from "@/model/geography/terrain/karst-caves"
import { LAKES } from "@/model/geography/terrain/lakes"
import { LAKE_SEASON } from "@/model/geography/terrain/lakes/season"
import type { LakeSeason } from "@/model/geography/terrain/lakes/season/types"
import { LANDMARKS } from "@/model/geography/terrain/landmarks"
import { ROCKS } from "@/model/geography/terrain/rocks"
import { SEABED_HABITAT } from "@/model/geography/terrain/seabed/habitat"
import { SHORE } from "@/model/geography/terrain/shore"
import { SHORE_EXPOSURE } from "@/model/geography/terrain/shore/exposure"
import { SHORE_MATERIAL } from "@/model/geography/terrain/shore/material"
import { SHORE_RELIEF } from "@/model/geography/terrain/shore/relief"
import { SHORE_SETTING } from "@/model/geography/terrain/shore/setting"
import { SOILS } from "@/model/geography/terrain/soils"
import { DATE } from "@/model/history/earth/date"
import { GOODS } from "@/model/society/economy/goods"
import type { WayOfLifeShares } from "@/model/society/farming/types"
import { TRADE_GOODS } from "@/model/society/infrastructure/trade/trade-goods"
import { MIGRATION } from "@/model/society/migration"
import { TECH_LEVEL } from "@/model/society/tech-level"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import {
	getHoverProvince,
	type HoverInfo,
	type HoverTerrainFeature,
} from "@/ui/genesis/hover/hover"
import type {
	HoverChartInput,
	HoverDemographicHistory,
	ManufacturesHoverParams,
	MarketHoverParams,
} from "@/ui/genesis/hover/types"
import {
	getReligionColorForProvince,
	getReligionIndexForProvince,
} from "@/ui/genesis/political/religion-type"
import { quakeBin } from "@/ui/genesis/renderer/overlay-builders/quake-symbols"
import { veiBin } from "@/ui/genesis/renderer/overlay-builders/volcano-symbols"
import {
	type ColorMode,
	VEGETATION_WATER_BLUE,
} from "@/ui/genesis/shared/colors"
import { climateZoneColor } from "@/ui/genesis/shared/colors/misc"
import {
	climateTempColor,
	temperatureDifferenceColor,
} from "@/ui/genesis/shared/colors/temperature"
import type { VegetationSwatchInput } from "@/ui/genesis/shared/colors/types"
import {
	satelliteRegionColors,
	vegetationColor,
	vegetationMapColor,
} from "@/ui/genesis/shared/colors/vegetation"
import { monthLabels } from "@/ui/genesis/shared/constants"
import {
	getBaseMapMode,
	getDataVariant,
} from "@/ui/genesis/shared/data-variant"
import { DEPOSITS_VIEW } from "@/ui/genesis/shared/deposits-view"
import type { DepositsView } from "@/ui/genesis/shared/deposits-view/types"
import {
	displayYear,
	getFarming,
	getWayOfLife,
} from "@/ui/genesis/shared/farming-display"
import { HOLY_SITE_DISPLAY } from "@/ui/genesis/shared/holy-site-display"
import { MANUFACTURES_VIEW } from "@/ui/genesis/shared/manufactures-view"
import type { SocietyMapMode } from "@/ui/genesis/shared/map-modes"
import {
	getArrivalRampYears,
	getArrivalYears,
} from "@/ui/genesis/shared/migration-arrival"
import { getProvincePopulationDensity } from "@/ui/genesis/shared/population-density"
import {
	CAVE_DOT_COLORS,
	FROZEN_COLOR,
	getLakeKindColor,
	getTerrainFeatureColor,
	getTopographyColor,
	KARST_CLASS_COLORS,
	QUAKE_MAGNITUDE_COLORS,
	rockColor,
	SHORE_LABEL_COLORS,
	soilColor,
	VOLCANO_VEI_COLORS,
	WATER_DOT_COLORS,
	WATER_DOT_LABELS,
	WETLAND_KIND_COLORS,
	waterTableClass,
	waterTableColor,
} from "@/ui/genesis/shared/region-colors/palette"
import { SEABED_COLORS } from "@/ui/genesis/shared/region-colors/seabed"
import {
	formatDensity,
	formatFlowRate,
	formatHeight,
	formatPassage,
	formatPrecipitation,
	rgbToCss,
	type UnitSystem,
} from "@/ui/genesis/shared/ui-format"
import { PROVINCE_ECONOMY } from "@/ui/genesis/wiki-bridge/province/economy"

interface HoverChartData {
	temps: number[]
	realTemps: number[]
	tempDiffs: number[]
	precip: number[]
	pet: number[]
	aet: number[]
	isLand: number | undefined
	isLake: number | undefined
}

interface HoverPastaMonthlyData {
	gdd: number[]
	gint: number[]
}

interface HoverDemographicDisplayData {
	label: string
	value: string
	color: string | null
}

function formatPopulationValue(value: number): string {
	if (!Number.isFinite(value) || value <= 0) return "0"
	if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
	if (value >= 1_000) return `${(value / 1_000).toFixed(0)}K`
	return Math.round(value).toLocaleString()
}

export function buildHolySiteDisplayData(params: {
	world: SerializedGenesisWorld | null
	hoverProvince: number | null
	getReligionName: (religionId: number) => string
}): HoverDemographicDisplayData[] {
	const { world, hoverProvince, getReligionName } = params
	if (hoverProvince === null || hoverProvince < 0) return []
	return HOLY_SITE_DISPLAY.rows({
		world,
		province: hoverProvince,
		getReligionName,
	}).map((row): HoverDemographicDisplayData => ({ ...row, color: null }))
}

export function buildHoverChartData({
	hoverInfo,
	world,
}: HoverChartInput): HoverChartData | null {
	if (!world) return null
	const region = hoverInfo.region
	const regionCount = world.mesh.numRegions
	const temps: number[] = []
	const realTemps: number[] = []
	const tempDiffs: number[] = []
	const precip: number[] = []
	const pet: number[] = []
	const aet: number[] = []
	for (let month = 0; month < 12; month++) {
		temps.push(
			world.climate
				? world.climate.temperature_monthly[month * regionCount + region]
				: 0,
		)
		realTemps.push(
			world.climate?.real_temperature_monthly
				? world.climate.real_temperature_monthly[month * regionCount + region]
				: 0,
		)
		tempDiffs.push(
			world.climate?.temperature_diff_monthly
				? world.climate.temperature_diff_monthly[month * regionCount + region]
				: 0,
		)
		precip.push(
			world.rainfall ? world.rainfall.monthly[month * regionCount + region] : 0,
		)
		pet.push(
			world.climate?.pet_monthly
				? world.climate.pet_monthly[month * regionCount + region]
				: 0,
		)
		aet.push(
			world.hydrology?.aet_monthly
				? world.hydrology.aet_monthly[month * regionCount + region]
				: 0,
		)
	}
	return {
		temps,
		realTemps,
		tempDiffs,
		precip,
		pet,
		aet,
		isLand: world.isLand?.[region],
		isLake:
			world.landmarks != null &&
			world.landmarks.regionLandmark[region] >= 0 &&
			world.landmarks.type[world.landmarks.regionLandmark[region]] ===
				LANDMARKS.landmarkTypeLake
				? 1
				: undefined,
	}
}

export function buildPastaMonthlyData(
	hoverInfo: HoverInfo | null,
	world: SerializedGenesisWorld | null,
	useReal = false,
): HoverPastaMonthlyData | null {
	const pastaDebug = useReal ? world?.realPastaDebug : world?.pastaDebug
	if (!hoverInfo || !pastaDebug?.gdd_monthly || !pastaDebug.gint_monthly) {
		return null
	}
	const region = hoverInfo.region
	const regionCount = world!.mesh.numRegions
	const gdd: number[] = []
	const gint: number[] = []
	for (let month = 0; month < 12; month++) {
		gdd.push(pastaDebug.gdd_monthly[month * regionCount + region])
		gint.push(pastaDebug.gint_monthly[month * regionCount + region])
	}
	return { gdd, gint }
}

export function buildTerrainFeatureSwatches(
	hoverTerrainFeature: HoverTerrainFeature | null,
): Array<{ label: string; color: string | null }> {
	if (!hoverTerrainFeature) return []
	return Array.from(
		new Set(
			[hoverTerrainFeature.dominant, ...hoverTerrainFeature.all].filter(
				(feature): feature is string => Boolean(feature),
			),
		),
	).map((feature) => {
		const featureIndex = TERRAIN_FEATURES.genesisTerrainFeatureLabels.indexOf(
			feature as (typeof TERRAIN_FEATURES.genesisTerrainFeatureLabels)[number],
		)
		const featureColor =
			featureIndex >= 0 ? getTerrainFeatureColor(featureIndex) : null
		return {
			label: feature,
			color: featureColor ? rgbToCss(featureColor) : null,
		}
	})
}

export function buildClimateSwatchColor(
	hoverRegion: number | null,
	world: SerializedGenesisWorld | null,
	colorMode: ColorMode,
): string | null {
	if (hoverRegion === null || !world) return null
	if (colorMode === "pastaClimate" && world.pastaClimate)
		return rgbToCss(PASTA.pastaClimateColor(world.pastaClimate[hoverRegion]))
	if (colorMode === "koppenClimate" && world.koppenClimate)
		return rgbToCss(KOPPEN.koppenClimateColor(world.koppenClimate[hoverRegion]))
	if (colorMode === "realPastaClimate" && world.realPastaClimate)
		return rgbToCss(
			PASTA.pastaClimateColor(world.realPastaClimate[hoverRegion]),
		)
	if (colorMode === "realKoppenClimate" && world.realKoppenClimate)
		return rgbToCss(
			KOPPEN.koppenClimateColor(world.realKoppenClimate[hoverRegion]),
		)
	if (colorMode === "realTemperature" && world.climate?.real_temperature_avg)
		return rgbToCss(
			climateTempColor(world.climate.real_temperature_avg[hoverRegion]),
		)
	if (colorMode === "temperatureDiff" && world.climate?.temperature_diff_avg)
		return rgbToCss(
			temperatureDifferenceColor(
				world.climate.temperature_diff_avg[hoverRegion],
			),
		)
	if (!world.climateZones) return null
	return rgbToCss(
		(colorMode === "climate" || colorMode === "realClimate") && world.climate
			? climateTempColor(
					colorMode === "realClimate"
						? (world.climate.real_temperature_avg?.[hoverRegion] ??
								world.climate.temperature_avg[hoverRegion])
						: world.climate.temperature_avg[hoverRegion],
				)
			: climateZoneColor(world.climateZones[hoverRegion]),
	)
}

export function buildVegetationSwatchColor({
	hoverRegion,
	world,
	colorMode,
}: VegetationSwatchInput): string | null {
	if (hoverRegion === null || !world) return null
	if (
		colorMode === "vegetationSatellite" ||
		colorMode === "realVegetationSatellite"
	) {
		const satelliteColor = satelliteRegionColors({
			world,
			observed: colorMode === "realVegetationSatellite",
		})
		return satelliteColor ? rgbToCss(satelliteColor(hoverRegion)) : null
	}
	const vegetation =
		colorMode === "realVegetation" || colorMode === "realVegetationMaps"
			? world.realVegetation
			: world.vegetation
	if (!vegetation) return null
	const color = !world.isLand?.[hoverRegion]
		? VEGETATION_WATER_BLUE
		: colorMode === "vegetationMaps" || colorMode === "realVegetationMaps"
			? vegetationMapColor(
					vegetation[hoverRegion],
					world.climateZones?.[hoverRegion],
				)
			: vegetationColor(vegetation[hoverRegion])
	return rgbToCss(color)
}

export function buildTopographySwatchColor(
	hoverRegion: number | null,
	world: SerializedGenesisWorld | null,
): string | null {
	if (hoverRegion === null || !world?.topography) return null
	const code = world.topography[hoverRegion]
	const color =
		getLakeKindColor({
			code,
			lakeKind: world.rivers?.lakeKind?.[hoverRegion],
		}) ?? getTopographyColor(code)
	return color ? rgbToCss(color) : null
}

const WAY_OF_LIFE_MIN_SHARE = 0.05

export function buildFarmingDisplayData(params: {
	populationMode: SocietyMapMode
	hoverProvince: number | null
	world: SerializedGenesisWorld | null
	timeMs: number | null
	getProvinceName: (provinceId: number) => string
}): HoverDemographicDisplayData[] {
	const { populationMode, hoverProvince, world, timeMs, getProvinceName } =
		params
	const farming = getFarming(world)
	if (
		(populationMode !== "farming" && populationMode !== "wayOfLife") ||
		!world?.provinces ||
		!farming ||
		hoverProvince === null ||
		hoverProvince < 0 ||
		hoverProvince >= world.provinces.desolate.length ||
		world.provinces.desolate[hoverProvince]
	)
		return []
	const year = farming.farmingYear[hoverProvince]
	const source = farming.hearthOf[hoverProvince]
	const at = {
		farming,
		province: hoverProvince,
		year: displayYear({ timeMs, world }),
		leaderLevel: world.params.targetTechLevel,
	}
	const describeMix = (shares: WayOfLifeShares) =>
		(["farm", "herd", "forage"] as const)
			.filter((way) => shares[way] >= WAY_OF_LIFE_MIN_SHARE)
			.map(
				(way) =>
					`${way[0].toUpperCase()}${way.slice(1)} ${Math.round(100 * shares[way])}%`,
			)
			.join(" · ")
	if (populationMode === "wayOfLife") {
		const field = getWayOfLife({ world, year: at.year })
		const people = field
			? describeMix({
					forage: field.forage[hoverProvince],
					farm: field.farm[hoverProvince],
					herd: field.herd[hoverProvince],
				})
			: ""

		return [
			{ label: "Way of life", value: people || "Uninhabited", color: null },
		]
	}
	return [
		{
			label: "Farming arrival",
			value: year === MIGRATION.sentinel ? "Never" : DATE.formatEu4Year(year),
			color: null,
		},
		{
			label: "Farming hearth",
			value:
				source < 0
					? "—"
					: source === hoverProvince
						? "Own hearth"
						: getProvinceName(source),
			color: null,
		},
	]
}

export function buildManufacturesSwatches({
	hoverInfo,
	world,
	manufacturesView,
}: ManufacturesHoverParams) {
	const profiles = world?.tradeProfiles
	const province = getHoverProvince(hoverInfo, world)
	if (!world || !profiles || !hoverInfo || province == null || province < 0)
		return []
	const location = world.locations?.regionLocation[hoverInfo.region] ?? -1
	if (!MANUFACTURES_VIEW.isTown({ world, province, location })) return []

	const filter = MANUFACTURES_VIEW.filterIndex(manufacturesView)
	const goods =
		filter === null
			? MANUFACTURES_VIEW.crafts({ profiles, province })
			: [MANUFACTURES_VIEW.provinceGood({ profiles, province, filter })]
	return goods.flatMap((index) => {
		const good = GOODS.all[index]
		return good ? [{ label: good.name, color: rgbToCss(good.color) }] : []
	})
}

export function buildMarketDisplayData({
	world,
	hoverProvince,
	getProvinceName,
}: MarketHoverParams): HoverDemographicDisplayData[] {
	if (
		hoverProvince === null ||
		hoverProvince < 0 ||
		!world?.provinces ||
		!world.markets ||
		hoverProvince >= world.provinces.count
	)
		return []
	const center = world.markets[hoverProvince] ?? -1
	return [
		{
			label: "Market",
			value: center < 0 ? "Unserved" : getProvinceName(center),
			color: null,
		},
	]
}

export function buildTradeFlowsDisplayData(
	params: MarketHoverParams,
): HoverDemographicDisplayData[] {
	return [
		...buildMarketDisplayData(params),
		...PROVINCE_ECONOMY.hover({
			world: params.world,
			province: params.hoverProvince,
			mode: "trade",
			getProvinceName: params.getProvinceName,
		}).filter((line) => line.label !== "Market"),
	]
}

export function buildDemographicDisplayData(params: {
	populationMode: SocietyMapMode
	colorMode: ColorMode
	hoverProvince: number | null
	world: SerializedGenesisWorld | null
	unitSystem: UnitSystem
	getCultureName: (cultureId: number) => string
	getReligionName: (religionId: number) => string
	nationHeadcount: number | null
	historyHoverOverride: HoverDemographicHistory | undefined
}): HoverDemographicDisplayData | null {
	const {
		populationMode,
		colorMode,
		hoverProvince,
		world,
		unitSystem,
		getCultureName,
		getReligionName,
		nationHeadcount,
		historyHoverOverride,
	} = params
	if (
		hoverProvince === null ||
		hoverProvince < 0 ||
		!world?.provinces ||
		hoverProvince >= world.provinces.desolate.length
	) {
		return null
	}
	const province = hoverProvince
	const isDesolate = !!world.provinces.desolate[province]
	const populationVariant =
		getBaseMapMode(colorMode) === "population"
			? getDataVariant(colorMode)
			: "generated"

	if (
		populationMode === "density" ||
		populationMode === "provinceTotal" ||
		populationMode === "nationTotal"
	) {
		const source =
			populationVariant === "observed"
				? world.realPopulation?.population
				: populationVariant === "diff"
					? world.realPopulation?.difference
					: world.population?.population
		const headcount =
			populationMode === "nationTotal" ? nationHeadcount : source?.[province]
		if (isDesolate || headcount == null || !Number.isFinite(headcount))
			return null
		const populationText =
			populationVariant === "diff"
				? `${headcount >= 0 ? "+" : "-"}${formatPopulationValue(Math.abs(headcount))}`
				: formatPopulationValue(headcount)
		if (populationMode !== "density") {
			return {
				label:
					populationMode === "nationTotal"
						? "Nation population"
						: "Province population",
				value: populationText,
				color: null,
			}
		}
		const density = getProvincePopulationDensity(world, province, headcount)
		const densityText =
			populationVariant === "diff"
				? `${density >= 0 ? "+" : "-"}${formatDensity(Math.abs(density), unitSystem)}`
				: formatDensity(density, unitSystem)
		return {
			label: "Population",
			value: `${densityText} · ${populationText}`,
			color: null,
		}
	}

	if (populationMode === "techLevel") {
		const techLevel = (world.techLevel ?? world.population?.techLevel)?.[
			province
		]
		if (isDesolate || techLevel === undefined || !Number.isFinite(techLevel))
			return null
		return {
			label: "Tech level",
			value: `TL ${techLevel.toFixed(2)} · ${TECH_LEVEL.describe({ techLevel })}`,
			color: null,
		}
	}

	if (populationMode === "migration") {
		const year = getArrivalYears(world)?.[province]
		const rampYear = getArrivalRampYears(world)?.[province]
		if (isDesolate || year === undefined || rampYear === undefined) return null
		return {
			label: "Migration arrival",
			value:
				year === MIGRATION.sentinel
					? "Unreached"
					: `${DATE.formatEu4Year(year)} · ramp ${DATE.formatEu4Year(rampYear)}`,
			color: null,
		}
	}

	const cultureIdx = world.cultures?.assignment[province] ?? -1

	if (populationMode === "culture") {
		if (historyHoverOverride) {
			const name = historyHoverOverride.cultureName
			return name
				? {
						label: "Culture",
						value: name,
						color: historyHoverOverride.cultureColor,
					}
				: null
		}
		if (!world.cultures || cultureIdx < 0) return null
		return {
			label: "Culture",
			value: getCultureName(cultureIdx),
			color:
				cultureIdx * 3 + 2 < world.cultures.colors.length
					? rgbToCss([
							world.cultures.colors[cultureIdx * 3],
							world.cultures.colors[cultureIdx * 3 + 1],
							world.cultures.colors[cultureIdx * 3 + 2],
						])
					: null,
		}
	}

	if (populationMode === "religion") {
		if (historyHoverOverride) {
			const name = historyHoverOverride.religionName
			return name
				? {
						label: "Religion",
						value: name,
						color: historyHoverOverride.religionColor,
					}
				: null
		}
		const religionIdx = getReligionIndexForProvince(world, hoverProvince)
		const religionColor = getReligionColorForProvince(world, hoverProvince)
		if (religionIdx < 0 || !religionColor) return null
		return {
			label: "Religion",
			value: getReligionName(religionIdx),
			color: rgbToCss([religionColor[0], religionColor[1], religionColor[2]]),
		}
	}

	return null
}

/**
 * Returns the CSS color string for the given trade good material index,
 * or null if the index is 0 (unassigned).
 */
export function buildTradeGoodSwatchColor(
	materialIndex: number,
): string | null {
	if (materialIndex <= 0) return null
	return rgbToCss(TRADE_GOODS.tradeGoodColor(materialIndex))
}

interface HoverGeology {
	rock: string
	rockColor: string
	soil: string
	soilColor: string
}

export function buildHoverGeology({
	world,
	region,
}: {
	world: SerializedGenesisWorld | null
	region: number | null
}): HoverGeology | null {
	if (
		!world?.rock ||
		!world.youngKind ||
		!world.soilFertility ||
		!world.soilModifier ||
		region === null ||
		!world.isLand[region]
	)
		return null
	const rock = ROCKS.kinds[world.rock[region]]
	const young = ROCKS.youngKinds[world.youngKind[region]]
	const fertility = world.soilFertility[region]
	const modifier = SOILS.modifierWord(
		SOILS.modifiers[world.soilModifier[region]],
	)
	const rockName =
		rock === "young" && young !== "none"
			? `${ROCKS.info.young.name} (${young})`
			: ROCKS.info[rock].name
	return {
		rock: rockName,
		rockColor: rgbToCss(rockColor({ rock, young })),
		soil: `${SOILS.kindWord({ rock, young })}${modifier ? `, ${modifier}` : ""} · ${SOILS.grade(fertility)} ${(fertility * 100).toFixed(0)}%`,
		soilColor: rgbToCss(soilColor(fertility)),
	}
}

export interface HoverGroundwaterRow {
	label: string
	value: string
	color: string | null
}

const SHARE_BYTE = 255

const percentOf = (share: number) => `${Math.round(share * 100)}%`

export function buildHoverLakeKind({
	world,
	region,
}: {
	world: SerializedGenesisWorld | null
	region: number | null
}): string | null {
	const code = region === null ? 0 : (world?.rivers?.lakeKind?.[region] ?? 0)
	if (code === 0) return null
	return LAKES.kinds[code]
}

const LAKE_SEASON_LABELS: Record<LakeSeason, string> = {
	permanent: "Permanent",
	seasonal: "Seasonal",
	drying: "Dries out",
}

export function buildHoverLakeSeason({
	world,
	region,
	unitSystem,
}: {
	world: SerializedGenesisWorld | null
	region: number | null
	unitSystem: UnitSystem
}): string | null {
	if (region === null || !world) return null
	const season = LAKE_SEASON.of(world.rivers.lakeSeason[region])
	if (!season) return null
	const high = monthLabels[world.rivers.lakeHigh[region] + 1]
	const low = monthLabels[world.rivers.lakeLow[region] + 1]
	const swing = formatHeight({
		value: world.rivers.lakeSwingM[region],
		unitSystem,
	})
	return `${LAKE_SEASON_LABELS[season]} · high ${high}, low ${low} · swings ${swing}`
}

export function buildHoverGroundwater({
	world,
	region,
	colorMode,
	unitSystem,
}: {
	world: SerializedGenesisWorld | null
	region: number | null
	colorMode: ColorMode
	unitSystem: UnitSystem
}): HoverGroundwaterRow[] {
	const layers = world?.groundwater
	if (
		!layers ||
		region === null ||
		!world.isLand[region] ||
		(colorMode !== "waterTable" && colorMode !== "wetlands")
	)
		return []
	if (world.pastaClimate[region] === PASTA.iceCode)
		return [
			{
				label: colorMode === "waterTable" ? "Water table" : "Wetland",
				value: "Frozen",
				color: rgbToCss(FROZEN_COLOR),
			},
		]
	const flow = (value: number) =>
		formatFlowRate(value, unitSystem, (v) => v.toFixed(2))
	const rate = (mm: number) => `${formatPrecipitation(mm, unitSystem, 0)}/yr`
	const rows: HoverGroundwaterRow[] = []
	const spring = SPRINGS.kinds[layers.spring[region]]
	const oasis = OASES.kinds[layers.oasis[region]]
	if (spring !== "none")
		rows.push({
			label: "Springs",
			value: WATER_DOT_LABELS[spring],
			color: rgbToCss(WATER_DOT_COLORS[spring]),
		})
	else if (oasis !== "none")
		rows.push({ label: "Springs", value: "None classified", color: null })
	if (oasis !== "none")
		rows.push({
			label: "Oasis",
			value: WATER_DOT_LABELS[oasis],
			color: rgbToCss(WATER_DOT_COLORS[oasis]),
		})
	if (colorMode === "waterTable") {
		const depth = layers.waterTableM[region]
		const classes = GROUNDWATER_CONFIG.depthClassesM
		rows.push(
			{
				label: "Water table",
				value: formatHeight({ value: depth, unitSystem }),
				color: rgbToCss(waterTableColor(waterTableClass(depth))),
			},
			{
				label: "Shallow share",
				value: classes
					.map(
						(limit, k) =>
							`${percentOf(layers.shallowShare[region * classes.length + k] / SHARE_BYTE)} ≤${formatHeight({ value: limit, unitSystem })}`,
					)
					.join(" · "),
				color: null,
			},
			{
				label: "Recharge",
				value: rate(layers.rechargeMm[region]),
				color: null,
			},
			{
				label: "Lateral inflow",
				value: flow(layers.lateralInM3s[region]),
				color: null,
			},
			{
				label: "Surfacing",
				value: flow(layers.surfaceM3s[region]),
				color: null,
			},
			{
				label: "Channel recharge",
				value: flow(layers.channelRechargeM3s[region]),
				color: null,
			},
			{ label: "Well yield", value: rate(layers.wellMm[region]), color: null },
			{
				label: "Texture",
				value: `${layers.sand[region].toFixed(0)}% sand · ${layers.clay[region].toFixed(0)}% clay · ${formatHeight({ value: layers.soilDepthM[region], unitSystem })}`,
				color: null,
			},
		)
		return rows
	}
	const kind = WETLANDS.kinds[layers.wetlandKind[region]]
	rows.push({
		label: "Wetland",
		value: `${kind.replace(/([A-Z])/g, " $1").toLowerCase()} ${percentOf(layers.wetlandShare[region])}`,
		color: rgbToCss(WETLAND_KIND_COLORS[layers.wetlandKind[region]]),
	})
	rows.push({
		label: "Causes",
		value: `groundwater ${percentOf(layers.wetGw[region])} · flood ${percentOf(layers.wetFlood[region])} · coast ${percentOf(layers.wetCoast[region])} · lake ${percentOf(layers.wetLake[region])}`,
		color: null,
	})
	return rows
}

const camelWords = (kind: string) =>
	kind.replace(/([A-Z])/g, " $1").toLowerCase()

function caveRange({
	sites,
	region,
}: {
	sites: NonNullable<SerializedGenesisWorld["caveSites"]>
	region: number
}): [number, number] {
	let lo = 0
	let hi = sites.region.length
	while (lo < hi) {
		const mid = (lo + hi) >> 1
		if (sites.region[mid] < region) lo = mid + 1
		else hi = mid
	}
	const start = lo
	while (lo < sites.region.length && sites.region[lo] === region) lo++
	return [start, lo]
}

export function buildHoverDeposits({
	world,
	region,
	colorMode,
	depositsView,
}: {
	world: SerializedGenesisWorld | null
	region: number | null
	colorMode: ColorMode
	depositsView: DepositsView
}): HoverGroundwaterRow[] {
	const deposits = world?.deposits
	if (!deposits || !world.isLand || region === null || colorMode !== "deposits")
		return []
	return DEPOSITS_VIEW.hover({
		rows: deposits.rows,
		numRegions: world.isLand.length,
		region,
		view: depositsView,
	}).map(({ label, value, rgb }) => ({
		label,
		value,
		color: rgbToCss(rgb),
	}))
}

export function buildHoverVolcanoes({
	world,
	region,
	colorMode,
}: {
	world: SerializedGenesisWorld | null
	region: number | null
	colorMode: ColorMode
}): HoverGroundwaterRow[] {
	if (!world || region === null || colorMode !== "volcanic") return []
	return world.volcanism.eruptions
		.filter((eruption) => eruption.region === region)
		.flatMap((eruption) => [
			{
				label: "Eruption",
				value: `VEI ${eruption.vei} (${ERUPTIONS.label(eruption.vei)}) · ${camelWords(eruption.setting)}${eruption.supervolcano ? " · Supervolcano" : ""}`,
				color: rgbToCss(VOLCANO_VEI_COLORS[veiBin(eruption.vei)]),
			},
			{
				label: "Occurred",
				value: yearsAgo(eruption.years),
				color: null,
			},
		])
}

function yearsAgo(years: number): string {
	return years < 100
		? `${years.toFixed(1)} years ago`
		: `${Math.round(years).toLocaleString("en-US")} years ago`
}

export function buildHoverQuakes({
	world,
	region,
	colorMode,
}: {
	world: SerializedGenesisWorld | null
	region: number | null
	colorMode: ColorMode
}): HoverGroundwaterRow[] {
	if (!world || region === null || colorMode !== "earthquake") return []
	return world.seismicity.quakes
		.filter((quake) => quake.region === region)
		.flatMap((quake) => [
			{
				label: "Earthquake",
				value: `M${quake.magnitude.toFixed(1)} (${EARTHQUAKES.label(quake.magnitude)}) · ${camelWords(quake.setting)}`,
				color: rgbToCss(QUAKE_MAGNITUDE_COLORS[quakeBin(quake.magnitude)]),
			},
			{
				label: "Occurred",
				value: yearsAgo(quake.years),
				color: null,
			},
		])
}

export function buildHoverKarst({
	world,
	region,
	colorMode,
	unitSystem,
}: {
	world: SerializedGenesisWorld | null
	region: number | null
	colorMode: ColorMode
	unitSystem: UnitSystem
}): HoverGroundwaterRow[] {
	const karst = world?.karst
	if (
		!karst ||
		!world.isLand ||
		region === null ||
		colorMode !== "karst" ||
		!world.isLand[region]
	)
		return []
	const className = KARST_CAVES.classes[karst.karstClass[region]]
	const rows: HoverGroundwaterRow[] = [
		{
			label: "Karst class",
			value: className,
			color: rgbToCss(KARST_CLASS_COLORS[className]),
		},
	]
	const kind = KARST.kinds[karst.kind[region]]
	if (kind !== "none") {
		rows.push(
			{ label: "Karst kind", value: camelWords(kind), color: null },
			{
				label: "Karst potential",
				value: percentOf(karst.potential[region]),
				color: null,
			},
			{
				label: "Karst activity",
				value: KARST.activities[karst.activity[region]],
				color: null,
			},
		)
	}
	const sites = world.caveSites
	if (sites) {
		const [start, end] = caveRange({ sites, region })
		for (let i = start; i < end; i++) {
			const type = CAVES.types[sites.type[i]]
			rows.push({
				label: "Cave",
				value: `${camelWords(type)} · ${formatPassage({ value: sites.lengthM[i], unitSystem })}`,
				color: rgbToCss(CAVE_DOT_COLORS[type]),
			})
		}
	}
	return rows
}

const SEABED_HOVER_MODES: ReadonlySet<ColorMode> = new Set<ColorMode>([
	"topography",
	"vegetation",
	"vegetationMaps",
	"vegetationSatellite",
])

export function buildHoverSeabed({
	world,
	region,
	colorMode,
}: {
	world: SerializedGenesisWorld | null
	region: number | null
	colorMode: ColorMode
}): HoverGroundwaterRow[] {
	const layers = world?.seabed
	if (!layers || region === null || !SEABED_HOVER_MODES.has(colorMode))
		return []
	const rows: HoverGroundwaterRow[] = []
	const habitat = SEABED_HABITAT.habitats[layers.habitat[region]]
	if (habitat !== "none")
		rows.push(
			{
				label: "Habitat",
				value: `${camelWords(habitat)} · ${layers.share[region]}% of the cell`,
				color: rgbToCss(SEABED_COLORS[habitat]),
			},
			{
				label: "Substrate",
				value: SHORE_MATERIAL.kinds[layers.substrate[region]],
				color: null,
			},
		)
	return rows
}

export function buildHoverShore({
	world,
	region,
	colorMode,
	unitSystem,
}: {
	world: SerializedGenesisWorld | null
	region: number | null
	colorMode: ColorMode
	unitSystem: UnitSystem
}): HoverGroundwaterRow[] {
	const layers = world?.shore
	if (
		!layers ||
		region === null ||
		colorMode !== "shore" ||
		layers.label[region] === 0
	)
		return []
	const label = SHORE.labels[layers.label[region]]
	const height = (value: number) => formatHeight({ value, unitSystem })
	const rows: HoverGroundwaterRow[] = [
		{
			label: "Shore",
			value: camelWords(label),
			color: rgbToCss(SHORE_LABEL_COLORS[label]),
		},
		{
			label: "Exposure",
			value: `open ${height(layers.exposureOpenM[region])} (${SHORE_EXPOSURE.classes[SHORE_EXPOSURE.classOf({ exposureM: layers.exposureOpenM[region] })]}) · lee ${height(layers.exposureLeeM[region])} (${SHORE_EXPOSURE.classes[SHORE_EXPOSURE.classOf({ exposureM: layers.exposureLeeM[region] })]})`,
			color: null,
		},
		{
			label: "Relief",
			value: SHORE_RELIEF.kinds[layers.relief[region]],
			color: null,
		},
		{
			label: "Material",
			value: layers.volcanicSand[region]
				? `${SHORE_MATERIAL.kinds[layers.material[region]]} (volcanic)`
				: SHORE_MATERIAL.kinds[layers.material[region]],
			color: null,
		},
	]
	const habitat = SHORE.habitats[layers.habitat[region]]
	if (habitat !== "none")
		rows.push({ label: "Habitat", value: camelWords(habitat), color: null })
	const setting = SHORE_SETTING.kinds[layers.setting[region]]
	if (setting !== "none")
		rows.push({ label: "Setting", value: setting, color: null })
	return rows
}
