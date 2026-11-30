import { useMemo } from "react"
import { KOPPEN } from "@/model/climate/classification/koppen"
import { PASTA } from "@/model/climate/classification/pasta"
import { VEGETATION } from "@/model/climate/classification/vegetation"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { OASES } from "@/model/geography/terrain/groundwater/oases"
import { SPRINGS } from "@/model/geography/terrain/groundwater/springs"
import { WETLANDS } from "@/model/geography/terrain/groundwater/wetlands"
import { ROCKS } from "@/model/geography/terrain/rocks"
import { GOVERNMENT } from "@/model/history/earth/government"
import { RELIGION } from "@/model/history/sim/religion"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { TRADE_GOODS } from "@/model/society/infrastructure/trade/trade-goods"
import { TRADE_GOODS_TABLE } from "@/model/society/infrastructure/trade/trade-goods-table"
import { TECH_LEVEL } from "@/model/society/tech-level"
import type { DistributionBucket } from "@/ui/genesis/details/shared"
import { GOVERNMENT_COLORS_CSS } from "@/ui/genesis/political/government-colors"
import { buildNationSizeDistribution } from "@/ui/genesis/political/nation-size-distribution"
import { techLevelColor } from "@/ui/genesis/shared/colors/tech-level"
import { vegetationColor } from "@/ui/genesis/shared/colors/vegetation"
import {
	getTopographyColor,
	ROCK_COLORS,
	SHORE_LABEL_COLORS,
	SHORE_LEGEND,
	WATER_DOT_COLORS,
	WATER_DOT_LABELS,
	WETLAND_KIND_COLORS,
	WETLAND_LEGEND,
} from "@/ui/genesis/shared/region-colors/palette"
import {
	SEABED_COLORS,
	SEABED_LEGEND,
} from "@/ui/genesis/shared/region-colors/seabed"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"
import type { WorldDistributionsInput } from "@/ui/genesis/view/types"
import { buildDistribution } from "@/ui/wiki/stats/nation/nation-distributions"

const UNKNOWN_GOVERNMENT_COLOR: [number, number, number] = [107, 114, 128]

function unknownGovernmentBucket(count: number): DistributionBucket[] {
	return count > 0
		? [
				{
					label: "Unknown",
					count,
					color: rgbToCss(UNKNOWN_GOVERNMENT_COLOR),
				},
			]
		: []
}

export function useWorldDistributions(input: WorldDistributionsInput) {
	const { world, worldForDisplay, history, dataVariant, climateSubMode } = input
	const techLevelDistribution = useMemo((): DistributionBucket[] => {
		const population = worldForDisplay?.population
		if (!population) return []
		const settled: number[] = []
		for (let p = 0; p < population.techLevel.length; p++)
			if (
				Number.isFinite(population.techLevel[p]) &&
				population.population[p] > 0
			)
				settled.push(p)
		settled.sort((a, b) => population.techLevel[a] - population.techLevel[b])
		const eras = new Map<string, { provinces: number; mass: number }>()
		for (const p of settled) {
			const label = TECH_LEVEL.describe({
				techLevel: population.techLevel[p],
			})
			const era = eras.get(label) ?? { provinces: 0, mass: 0 }
			era.provinces++
			era.mass += population.techLevel[p]
			eras.set(label, era)
		}
		return Array.from(eras, ([label, { provinces, mass }]) => ({
			label,
			count: provinces,
			color: rgbToCss(techLevelColor(mass / provinces)),
		}))
	}, [worldForDisplay])

	const earthGovernmentDistribution = useMemo(() => {
		if (!world?.isEarthImport || !history.query) return null
		const { nations } = history.query.frame
		const counts = new Map<
			(typeof GOVERNMENT.earthHistoryGovernmentFamilies)[number],
			number
		>()
		let unknownCount = 0
		for (const nation of nations.values()) {
			const family = GOVERNMENT.getEarthHistoryGovernmentFamily({
				governmentType: nation.government ?? null,
				governmentReform: nation.governmentReform,
			})
			if (!family) {
				unknownCount++
				continue
			}
			counts.set(family, (counts.get(family) ?? 0) + 1)
		}
		return [
			...GOVERNMENT.earthHistoryGovernmentFamilies.map((family) => ({
				label: GOVERNMENT.earthHistoryGovernmentFamilyLabels[family],
				count: counts.get(family) ?? 0,
				color: rgbToCss(GOVERNMENT.earthHistoryGovernmentFamilyColors[family]),
			})),
			...unknownGovernmentBucket(unknownCount),
		]
	}, [world?.isEarthImport, history.query])

	const nationSizeDistribution = useMemo(
		() =>
			history.query ? buildNationSizeDistribution(history.query.frame) : [],
		[history.query],
	)

	const governmentDistribution = useMemo(() => {
		if (earthGovernmentDistribution) return earthGovernmentDistribution
		const counts = new Map<number, number>()
		let unknownCount = 0
		if (history.query) {
			const { nations } = history.query.frame
			for (const nationId of nations.keys()) {
				const government = nations.get(nationId)?.government
				const index = GOVERNMENT_CATALOG.types.findIndex(
					(type) => type === government,
				)
				if (index < 0) {
					unknownCount++
					continue
				}
				counts.set(index, (counts.get(index) ?? 0) + 1)
			}
		}
		const buckets = GOVERNMENT_CATALOG.types.flatMap((type, index) => {
			const count = counts.get(index)
			return count
				? [
						{
							label: GOVERNMENT_CATALOG.entries[type].label,
							count,
							color: GOVERNMENT_COLORS_CSS[index] ?? "rgb(148, 163, 184)",
						},
					]
				: []
		})
		return [...buckets, ...unknownGovernmentBucket(unknownCount)]
	}, [earthGovernmentDistribution, history.query])

	const religionTypeDistribution = useMemo(() => {
		const relTypes = worldForDisplay?.religionTypes
		if (!relTypes || !history.query) return []
		const { provinceNation, provinceReligion } = history.query.frame

		// Per-nation accumulator: religion type → province count
		const nationBuckets = new Map<number, number[]>()
		for (let p = 0; p < provinceNation.length; p++) {
			const nationId = provinceNation[p]
			if (nationId < 0) continue
			const religionId = provinceReligion[p]
			if (religionId < 0) continue
			let buckets = nationBuckets.get(nationId)
			if (!buckets) {
				buckets = new Array<number>(RELIGION.religionTypeNames.length).fill(0)
				nationBuckets.set(nationId, buckets)
			}
			const type = relTypes[religionId] ?? 0
			if (type >= 0 && type < buckets.length) buckets[type]++
		}

		// Pick the dominant religion type per nation, then count nations by type
		const typeCounts = new Array<number>(
			RELIGION.religionTypeNames.length,
		).fill(0)
		for (const buckets of nationBuckets.values()) {
			let best = -1
			let bestCount = 0
			for (let t = 0; t < buckets.length; t++) {
				if (buckets[t] > bestCount) {
					bestCount = buckets[t]
					best = t
				}
			}
			if (best >= 0) typeCounts[best]++
		}

		return RELIGION.religionTypeNames
			.map((label, i) => {
				const [r, g, b] = RELIGION.religionTypeColors[i]!
				return {
					label,
					count: typeCounts[i] ?? 0,
					color: rgbToCss([r, g, b]),
				}
			})
			.filter((bucket) => bucket.count > 0)
	}, [worldForDisplay?.religionTypes, history.query])

	// Wars and diplomatic relations were procedural-sim products; Earth import
	// surfaces its own conflict data through history.
	const conflictDistribution = useMemo<DistributionBucket[]>(() => [], [])
	const relationDistribution = useMemo<DistributionBucket[]>(() => [], [])

	const showObservedDistributions =
		dataVariant === "observed" && !!world?.isEarthImport

	const climateDistribution = useMemo(() => {
		if (!world) return []
		const koppen = climateSubMode === "koppen"
		const values = koppen
			? showObservedDistributions
				? world.realKoppenClimate
				: world.koppenClimate
			: showObservedDistributions
				? world.realPastaClimate
				: world.pastaClimate
		if (!values) return []
		const landValues: number[] = []
		for (let i = 0; i < values.length; i++) {
			if (world.isLand[i]) landValues.push(values[i])
		}
		const labels = koppen
			? KOPPEN.koppenLabels.map((label) =>
					KOPPEN.koppenClimateName(KOPPEN.koppenLabels.indexOf(label)),
				)
			: PASTA.pastaLabels.map((label) =>
					PASTA.pastaClimateName(PASTA.pastaLabels.indexOf(label)),
				)
		return buildDistribution(
			labels,
			landValues,
			(index) =>
				rgbToCss(
					koppen
						? KOPPEN.koppenClimateColor(index)
						: PASTA.pastaClimateColor(index),
				),
			new Set([0]),
		)
	}, [world, climateSubMode, showObservedDistributions])

	const vegetationDistribution = useMemo(
		() =>
			buildDistribution(
				VEGETATION.biomeLabels,
				showObservedDistributions ? world?.realVegetation : world?.vegetation,
				(index) => rgbToCss(vegetationColor(index)),
				new Set([0]),
			),
		[showObservedDistributions, world?.realVegetation, world?.vegetation],
	)

	const topographyDistribution = useMemo(
		() =>
			buildDistribution(
				CLASSIFICATION.genesisTopographyLabels,
				world?.topography,
				(index) => {
					const color = getTopographyColor(index)
					return color ? rgbToCss(color) : "rgb(148, 163, 184)"
				},
				new Set([CLASSIFICATION.topoLake, CLASSIFICATION.topoOcean]),
			),
		[world?.topography],
	)

	const wetlandDistribution = useMemo(() => {
		const areas = world?.groundwaterStats?.wetlandAreaKm2
		if (!areas) return []
		return WETLAND_LEGEND.flatMap(({ kind, label }) => {
			const count = areas[kind]
			if (count <= 0) return []
			return [
				{
					label,
					count,
					color: rgbToCss(WETLAND_KIND_COLORS[WETLANDS.code[kind]]),
				},
			]
		})
	}, [world?.groundwaterStats])

	const shoreDistribution = useMemo(() => {
		const counts = world?.shoreStats?.label
		if (!counts) return []
		return SHORE_LEGEND.flatMap(({ label, name }) => {
			if (counts[label] <= 0) return []
			return [
				{
					label: name,
					count: counts[label],
					color: rgbToCss(SHORE_LABEL_COLORS[label]),
				},
			]
		})
	}, [world?.shoreStats])

	const seabedDistribution = useMemo(() => {
		const stats = world?.seabedStats
		if (!stats) return []
		return SEABED_LEGEND.flatMap(({ kind, name }) => {
			const count = stats.habitat[kind]
			if (count <= 0) return []
			return [{ label: name, count, color: rgbToCss(SEABED_COLORS[kind]) }]
		})
	}, [world?.seabedStats])

	const springDistribution = useMemo(() => {
		const counts = world?.groundwaterStats?.springCount
		if (!counts) return []
		return SPRINGS.kinds.flatMap((kind) => {
			if (kind === "none" || counts[kind] <= 0) return []
			return [
				{
					label: WATER_DOT_LABELS[kind],
					count: counts[kind],
					color: rgbToCss(WATER_DOT_COLORS[kind]),
				},
			]
		})
	}, [world?.groundwaterStats])

	const oasisDistribution = useMemo(() => {
		const counts = world?.groundwaterStats?.oasisCount
		if (!counts) return []
		return OASES.kinds.flatMap((kind) => {
			if (kind === "none" || counts[kind] <= 0) return []
			return [
				{
					label: WATER_DOT_LABELS[kind],
					count: counts[kind],
					color: rgbToCss(WATER_DOT_COLORS[kind]),
				},
			]
		})
	}, [world?.groundwaterStats])

	const rockDistribution = useMemo(() => {
		if (!world?.rock) return []
		if (!world?.rock) return []
		const landRocks: number[] = []
		for (let r = 0; r < world.rock.length; r++) {
			if (world.isLand[r]) landRocks.push(world.rock[r])
		}
		return buildDistribution(
			ROCKS.kinds.map((kind) => ROCKS.info[kind].name),
			landRocks,
			(index) => rgbToCss(ROCK_COLORS[ROCKS.kinds[index]]),
			new Set([ROCKS.kinds.indexOf("sea")]),
		)
	}, [world])

	const tradeGoodsDistribution = useMemo(() => {
		const material = world?.tradeGoods
		if (!material) return []
		const counts = new Array<number>(
			TRADE_GOODS_TABLE.tradeGoodLabels.length,
		).fill(0)
		for (let i = 0; i < material.length; i++) {
			const idx = material[i]!
			if (idx > 0 && idx < counts.length) counts[idx]++
		}
		return TRADE_GOODS_TABLE.tradeGoodLabels
			.flatMap((label, index) => {
				if (index === 0 || counts[index] === 0) return []
				const [r, g, b] = TRADE_GOODS.tradeGoodColor(index)
				return [
					{
						label: TRADE_GOODS.tradeGoodDisplayName(label),
						count: counts[index]!,
						color: rgbToCss([r!, g!, b!]),
					},
				]
			})
			.sort((a, b) => a.label.localeCompare(b.label))
	}, [world?.tradeGoods])

	return {
		techLevelDistribution,
		climateDistribution,
		conflictDistribution,
		governmentDistribution,
		nationSizeDistribution,
		relationDistribution,
		religionTypeDistribution,
		showObservedDistributions,
		topographyDistribution,
		tradeGoodsDistribution,
		vegetationDistribution,
		wetlandDistribution,
		shoreDistribution,
		seabedDistribution,
		springDistribution,
		oasisDistribution,
		rockDistribution,
	}
}
