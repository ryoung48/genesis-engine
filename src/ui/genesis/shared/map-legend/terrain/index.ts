import { KOPPEN } from "@/model/climate/classification/koppen"
import { PASTA } from "@/model/climate/classification/pasta"
import { VEGETATION } from "@/model/climate/classification/vegetation"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { COMMODITIES } from "@/model/geography/terrain/deposits/commodities"
import { WETLANDS } from "@/model/geography/terrain/groundwater/wetlands"
import { KARST_CAVES } from "@/model/geography/terrain/karst-caves"
import type { KarstClass } from "@/model/geography/terrain/karst-caves/types"
import { LAKES } from "@/model/geography/terrain/lakes"
import { ROCKS } from "@/model/geography/terrain/rocks"
import type { YoungKind } from "@/model/geography/terrain/rocks/types"
import { SEABED_HABITAT } from "@/model/geography/terrain/seabed/habitat"
import { SHORE } from "@/model/geography/terrain/shore"
import { TEXT } from "@/model/shared/text"
import { GOODS } from "@/model/society/economy/goods"
import { TIMEZONE } from "@/model/society/timezone"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { darkenVegetationAtElevation } from "@/ui/genesis/shared/color-helpers"
import {
	climateZoneColor,
	OCEAN_LIGHT_BLUE,
} from "@/ui/genesis/shared/colors/misc"
import {
	satelliteRegionColors,
	vegetationColor,
	vegetationMapColor,
} from "@/ui/genesis/shared/colors/vegetation"
import {
	getBaseMapMode,
	getDataVariant,
} from "@/ui/genesis/shared/data-variant"
import { DEPOSITS_VIEW } from "@/ui/genesis/shared/deposits-view"
import { CLIMATE_GROUPS } from "@/ui/genesis/shared/map-legend/climate-groups"
import { LEGEND_TALLY } from "@/ui/genesis/shared/map-legend/tally"
import type {
	LegendDraft,
	TerrainLegend,
} from "@/ui/genesis/shared/map-legend/terrain/types"
import type {
	LegendEntry,
	MapLegendInput,
} from "@/ui/genesis/shared/map-legend/types"
import {
	FRESH_LAKE_COLOR,
	FROZEN_COLOR,
	getTopographyColor,
	KARST_CLASS_COLORS,
	rockColor,
	SALT_PAN_COLOR,
	SHORE_LABEL_COLORS,
	SHORE_LEGEND,
	TERRAIN_FEATURE_COLORS,
	UNOWNED_GRAY,
	visibleTerrainFeature,
	WETLAND_KIND_COLORS,
	WETLAND_LEGEND,
} from "@/ui/genesis/shared/region-colors/palette"
import {
	SEABED_COLORS,
	SEABED_LEGEND,
	type SeabedLegendKind,
} from "@/ui/genesis/shared/region-colors/seabed"
import { TRADE_GOODS_VIEW } from "@/ui/genesis/shared/trade-goods-view"

const EXTREME_ZONE = 8
const COLDEST_ZONES = 2

const KARST_LABELS: Record<KarstClass, string> = {
	none: "No karst",
	absent: "Karst without caves",
	short: "Short caves",
	long: "Long caves",
	pseudo: "Lava caves",
}

const YOUNG_LABELS: Record<YoungKind, string> = {
	none: ROCKS.info.young.name,
	river: "River sediment",
	loess: "Loess",
	till: "Glacial till",
	erg: "Sand sea",
}

function seabedEntries({
	world,
	kinds,
}: {
	world: SerializedGenesisWorld
	kinds: readonly SeabedLegendKind[]
}): LegendEntry[] {
	const habitat = world.seabed?.habitat
	if (!habitat) return []
	return SEABED_LEGEND.filter(
		({ kind }) =>
			kinds.includes(kind) &&
			habitat.includes(SEABED_HABITAT.habitats.indexOf(kind)),
	).map(({ kind, name }) => ({ label: name, color: SEABED_COLORS[kind] }))
}

function topography(world: SerializedGenesisWorld): LegendEntry[] {
	const { topography: codes, rivers } = world
	const lakeKind = rivers?.lakeKind
	const isLake = (code: number) => code === CLASSIFICATION.topoLake
	const pan = (region: number) =>
		CLASSIFICATION.isSaltFlat({
			code: codes[region],
			lakeKind: lakeKind?.[region],
		})
	const land = LEGEND_TALLY.inOrder({
		regions: codes.length,
		keyAt: (region) =>
			codes[region] === CLASSIFICATION.topoOcean ||
			isLake(codes[region]) ||
			pan(region)
				? null
				: codes[region],
		entryOf: (code) => ({
			label: TEXT.capitalize(CLASSIFICATION.genesisTopographyLabels[code]),
			color: getTopographyColor(code) ?? UNOWNED_GRAY,
		}),
	})
	const has = (test: (region: number) => boolean) =>
		codes.some((_code, region) => test(region))
	const lake = (kind: "brackish" | "salt") => (region: number) =>
		isLake(codes[region]) && lakeKind?.[region] === LAKES.kindCode[kind]
	const fresh = (region: number) =>
		isLake(codes[region]) && !lake("brackish")(region) && !lake("salt")(region)
	return [
		...land,
		...(has(fresh)
			? [{ label: "Freshwater lake", color: FRESH_LAKE_COLOR }]
			: []),
		...(has(lake("brackish"))
			? [
					{
						label: "Brackish lake",
						color: darkenVegetationAtElevation(OCEAN_LIGHT_BLUE, 0),
					},
				]
			: []),
		...(has(lake("salt")) ? [{ label: "Salt lake", color: FROZEN_COLOR }] : []),
		...(has(pan) ? [{ label: "Salt pan", color: SALT_PAN_COLOR }] : []),
		...seabedEntries({ world, kinds: ["coral", "rockyReef"] }),
	]
}

function climateZones({
	world,
	colorMode,
}: MapLegendInput): LegendEntry[] | null {
	const observed = getDataVariant(colorMode) === "observed"
	const koppen = getBaseMapMode(colorMode) === "koppenClimate"
	const codes = koppen
		? observed
			? world.realKoppenClimate
			: world.koppenClimate
		: observed
			? world.realPastaClimate
			: world.pastaClimate
	if (!codes) return null
	const labels = koppen ? KOPPEN.koppenLabels : PASTA.pastaLabels
	const headings = codes.reduce((found, code) => {
		if (!found.has(code))
			found.set(
				code,
				CLIMATE_GROUPS.headingOf({ label: labels[code] ?? "", koppen }),
			)
		return found
	}, new Map<number, string | null>())
	return CLIMATE_GROUPS.groups(koppen).flatMap(({ heading }) =>
		LEGEND_TALLY.inOrder({
			regions: codes.length,
			keyAt: (region) =>
				headings.get(codes[region]) === heading ? codes[region] : null,
			entryOf: (code) => ({
				heading,
				...(koppen
					? {
							label: KOPPEN.koppenClimateName(code),
							color: KOPPEN.koppenClimateColor(code),
						}
					: {
							label: PASTA.pastaClimateName(code),
							color: PASTA.pastaClimateColor(code),
						}),
			}),
		}),
	)
}

function vegetation({
	world,
	colorMode,
}: MapLegendInput): LegendEntry[] | null {
	const codes =
		getDataVariant(colorMode) === "observed"
			? world.realVegetation
			: world.vegetation
	if (!codes) return null
	const maps = getBaseMapMode(colorMode) === "vegetationMaps"
	const { biomeLabels } = VEGETATION
	const cover = LEGEND_TALLY.inOrder({
		regions: codes.length,
		keyAt: (region) =>
			world.isLand[region] && codes[region] > 0 ? codes[region] : null,
		entryOf: (code) => ({
			label: TEXT.capitalize(biomeLabels[code]),
			color: maps
				? vegetationMapColor(code)
				: darkenVegetationAtElevation(vegetationColor(code), 0),
		}),
	})
	const cold = (codesInCold: readonly number[]) =>
		codes.findIndex((code, region) => {
			const zone = world.climateZones?.[region] ?? 0
			return (
				world.isLand[region] &&
				zone > 0 &&
				zone <= COLDEST_ZONES &&
				codesInCold.includes(code)
			)
		})
	const coldEntries = [
		{ label: "Cold open land", region: cold([2, 3]) },
		{ label: "Snow and ice", region: cold([1]) },
	].flatMap(({ label, region }) =>
		maps && region >= 0
			? [
					{
						label: label,
						color: vegetationMapColor(
							codes[region],
							world.climateZones?.[region],
						),
					},
				]
			: [],
	)
	return [
		...cover,
		...coldEntries,
		...seabedEntries({ world, kinds: ["kelp", "seagrass"] }),
	]
}

function satellite({ world, colorMode }: MapLegendInput): LegendEntry[] | null {
	const observed = getDataVariant(colorMode) === "observed"
	const codes = (observed ? world.realPastaClimate : null) ?? world.pastaClimate
	const colorOf = satelliteRegionColors({ world, observed })
	if (!codes || !colorOf) return null
	return LEGEND_TALLY.largestFirst({
		regions: codes.length,
		keyAt: (region) => (world.isLand[region] ? codes[region] : null),
		entryOf: (code) => ({
			label: PASTA.pastaClimateName(code),
			color: colorOf(codes.indexOf(code)),
		}),
	})
}

function rocks({ rock, youngKind, isLand }: SerializedGenesisWorld) {
	if (!rock || !youngKind) return null
	const young = ROCKS.kinds.indexOf("young")
	return LEGEND_TALLY.largestFirst({
		regions: rock.length,
		keyAt: (region) =>
			!isLand[region]
				? null
				: rock[region] === young
					? -1 - youngKind[region]
					: rock[region],
		entryOf: (key) => {
			const kind = key < 0 ? "young" : ROCKS.kinds[key]
			const tag = ROCKS.youngKinds[key < 0 ? -1 - key : 0]
			return {
				label: key < 0 ? YOUNG_LABELS[tag] : ROCKS.info[kind].name,
				color: rockColor({ rock: kind, young: tag }),
			}
		},
	})
}

function shores({ shore }: SerializedGenesisWorld): LegendEntry[] | null {
	if (!shore) return null
	return [
		...SHORE_LEGEND.filter(({ label }) =>
			shore.label.includes(SHORE.labels.indexOf(label)),
		).map(({ label, name }) => ({
			label: name,
			color: SHORE_LABEL_COLORS[label],
		})),
		{ label: "Inland", color: UNOWNED_GRAY },
	]
}

function wetlands({
	groundwater,
}: SerializedGenesisWorld): LegendEntry[] | null {
	if (!groundwater) return null
	return [
		...WETLAND_LEGEND.filter(({ kind }) =>
			groundwater.wetlandKind.includes(WETLANDS.code[kind]),
		).map(({ kind, label }) => ({
			label: label,
			color: WETLAND_KIND_COLORS[WETLANDS.code[kind]],
		})),
		{ label: "No wetland", color: WETLAND_KIND_COLORS[0] },
		{ label: "Ice sheet", color: FROZEN_COLOR },
	]
}

function timezones(world: SerializedGenesisWorld): LegendEntry[] {
	const bands = new Map<number, LegendEntry>()
	for (let region = 0; region < world.mesh.numRegions; region++) {
		if (world.provinces.regionProvince[region] < 0) continue
		const minutes = TIMEZONE.regionOffsetMinutes({ world, region })
		const known = bands.get(minutes)
		if (known && (known.stripe || minutes % 60 === 0)) continue
		const color = TIMEZONE.regionColor({ world, region })
		if (!known)
			bands.set(minutes, {
				label: TIMEZONE.regionTimezoneLabel({ world, region }),
				color: color,
			})
		else if (color.some((channel, c) => channel !== known.color[c]))
			known.stripe = color
	}
	return Array.from(bands)
		.sort(([a], [b]) => a - b)
		.map(([, entry]) => entry)
}

function deposits({ world, depositsView }: MapLegendInput) {
	const layers = world.deposits
	if (!layers) return null
	const numRegions = world.mesh.numRegions
	return LEGEND_TALLY.largestFirst({
		regions: numRegions,
		keyAt: (region) => {
			const { index } = DEPOSITS_VIEW.strongestOverview({
				rows: layers.rows,
				numRegions,
				region,
				view: depositsView,
				isLand: world.isLand[region] === 1,
				base: UNOWNED_GRAY,
			})
			return index < 0 ? null : index
		},
		entryOf: (index) => ({
			label: COMMODITIES.list[index].name,
			color: DEPOSITS_VIEW.swatch(index),
		}),
	})
}

function tradeGoods({ world, tradeGoodsView }: MapLegendInput) {
	const { locationGoods: goods, locations, isLand } = world
	if (!goods || !locations) return null
	const filter = TRADE_GOODS_VIEW.filterIndex(tradeGoodsView)
	return LEGEND_TALLY.largestFirst({
		regions: world.mesh.numRegions,
		keyAt: (region) => {
			const good = goods[locations.regionLocation[region]] ?? -1
			return !isLand[region] || good < 0 || (filter !== null && filter !== good)
				? null
				: good
		},
		entryOf: (good) => ({
			label: GOODS.all[good].name,
			color: GOODS.all[good].color,
		}),
	})
}

function build(input: MapLegendInput): TerrainLegend | null {
	const { world, colorMode } = input
	const legend = ({
		title,
		entries,
		note,
	}: LegendDraft): TerrainLegend | null =>
		entries ? { title, entries, note } : null
	switch (getBaseMapMode(colorMode)) {
		case "topography":
			return legend({
				title: "Topography",
				entries: world.topography ? topography(world) : null,
				note: null,
			})
		case "terrainFeatures": {
			const features = world.terrainFeatures
			return legend({
				title: "Terrain features",
				entries: features
					? LEGEND_TALLY.largestFirst({
							regions: world.mesh.numRegions,
							keyAt: (region) =>
								visibleTerrainFeature({ features, region }) || null,
							entryOf: (feature) => ({
								label: TEXT.capitalize(
									TERRAIN_FEATURES.genesisTerrainFeatureLabels[feature],
								),
								color: TERRAIN_FEATURE_COLORS[feature] ?? UNOWNED_GRAY,
							}),
						})
					: null,
				note: null,
			})
		}
		case "basins": {
			const basinId = world.rivers?.basinId
			if (!basinId) return null
			const count = new Set(basinId.filter((id) => id >= 0)).size
			return legend({
				title: "River basins",
				entries: [],
				note:
					count > 0
						? `Each colour is the land drained by one river system. This world has ${count.toLocaleString()}.`
						: "This map has no river basins.",
			})
		}
		case "wetlands":
			return legend({ title: "Wetlands", entries: wetlands(world), note: null })
		case "shore":
			return legend({ title: "Shores", entries: shores(world), note: null })
		case "karst": {
			const { karst, isLand } = world
			return legend({
				title: "Karst and caves",
				entries: karst
					? LEGEND_TALLY.inOrder({
							regions: karst.karstClass.length,
							keyAt: (region) =>
								isLand[region] ? karst.karstClass[region] : null,
							entryOf: (code) => {
								const kind = KARST_CAVES.classes[code]
								return {
									label: KARST_LABELS[kind],
									color: KARST_CLASS_COLORS[kind],
								}
							},
						})
					: null,
				note: null,
			})
		}
		case "rock":
			return legend({ title: "Rock", entries: rocks(world), note: null })
		case "deposits":
			return legend({
				title: "Richest deposit",
				entries: deposits(input),
				note: "Paler means poorer.",
			})
		case "vegetation":
		case "vegetationMaps":
			return legend({
				title: "Vegetation",
				entries: vegetation(input),
				note: null,
			})
		case "vegetationSatellite":
			return legend({
				title: "Ground colour by climate",
				entries: satellite(input),
				note: "Similar climates share a colour.",
			})
		case "pastaClimate":
		case "koppenClimate":
			return legend({
				title: "Climate zones",
				entries: climateZones(input),
				note: null,
			})
		case "climate":
			return legend({
				title: "Average temperature",
				entries: [
					{ label: "Extreme seasons", color: climateZoneColor(EXTREME_ZONE) },
				],
				note: null,
			})
		case "waterTable":
			return legend({
				title: "Depth to groundwater",
				entries: [{ label: "Ice sheet", color: FROZEN_COLOR }],
				note: null,
			})
		case "timezone":
			return legend({
				title: "Timezones",
				entries: world.provinces ? timezones(world) : null,
				note: null,
			})
		case "tradeGoods":
			return legend({
				title: "Trade goods",
				entries: tradeGoods(input),
				note: null,
			})
		default:
			return null
	}
}

export const LEGEND_TERRAIN = { build }
